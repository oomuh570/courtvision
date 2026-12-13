const Sentry = require("@sentry/node");
const express = require("express");
const cors = require("cors");
const { rateLimit } = require("express-rate-limit");
const { spawn } = require("child_process");
require("dotenv").config();

// Sends errors to Sentry. If SENTRY_DSN isn't set, this does nothing.
Sentry.init({
  dsn: process.env.SENTRY_DSN,
  environment: process.env.NODE_ENV || "production",
  tracesSampleRate: 0.1,
});

const app = express();

// Render sits behind a proxy, so trust it to pass along the visitor's real IP.
// Without this, every visitor would share one rate limit.
app.set("trust proxy", 1);

app.use(cors());
app.use(express.json());

// One structured log line per request: time, route, status, and duration
app.use((req, res, next) => {
  const startedAt = Date.now();
  res.on("finish", () => {
    console.log(
      JSON.stringify({
        time: new Date().toISOString(),
        event: "request",
        method: req.method,
        path: req.originalUrl,
        status: res.statusCode,
        ms: Date.now() - startedAt,
      }),
    );
  });
  next();
});

const ROSTER_SIZE = 8;
const ALLOWED_POSITIONS = ["PG", "SG", "SF", "PF", "C"];
const ALLOWED_RISK_MODES = ["balanced", "safe", "upside"];
const BUDGET_MIN = 30000;
const BUDGET_MAX = 70000;

// Allows 10 lineup requests per minute per visitor
const optimizeLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    status: "error",
    message: "Too many lineup requests. Wait a minute and try again.",
  },
});

// Checks the request body before anything runs. Returns an error message, or null if the input is fine.
function validateOptimizeInput(body) {
  const { budget, requirements, maxPerTeam, riskMode, threshold } = body;

  if (typeof budget !== "number" || !Number.isFinite(budget)) {
    return "Budget is required and must be a number";
  }
  if (budget < BUDGET_MIN || budget > BUDGET_MAX) {
    return `Budget must be between ${BUDGET_MIN} and ${BUDGET_MAX}`;
  }

  const reqs = requirements ?? {};
  if (typeof reqs !== "object" || Array.isArray(reqs)) {
    return "Requirements must be an object";
  }
  let minimumTotal = 0;
  for (const [position, minimum] of Object.entries(reqs)) {
    if (!ALLOWED_POSITIONS.includes(position)) {
      return `Unknown position: ${position}`;
    }
    if (!Number.isInteger(minimum) || minimum < 0 || minimum > 3) {
      return `Minimum for ${position} must be a whole number from 0 to 3`;
    }
    minimumTotal += minimum;
  }
  if (minimumTotal > ROSTER_SIZE) {
    return `Position minimums add up to ${minimumTotal}, but the roster holds ${ROSTER_SIZE} players`;
  }

  // 0 or empty means no team limit
  if (maxPerTeam != null && maxPerTeam !== 0) {
    if (
      !Number.isInteger(maxPerTeam) ||
      maxPerTeam < 1 ||
      maxPerTeam > ROSTER_SIZE
    ) {
      return `Max players per team must be a whole number from 1 to ${ROSTER_SIZE}`;
    }
  }

  if (riskMode != null && !ALLOWED_RISK_MODES.includes(riskMode)) {
    return "Risk mode must be balanced, safe, or upside";
  }

  // Empty means no target score
  if (threshold != null) {
    if (
      typeof threshold !== "number" ||
      !Number.isFinite(threshold) ||
      threshold < 0 ||
      threshold > 1000
    ) {
      return "Target score must be a number from 0 to 1000";
    }
  }

  return null;
}

// Fetch current NBA players using the Python script (NBA.com via nba_api)
async function fetchNBAPlayers() {
  try {
    console.log("🏀 Fetching NBA players from nba_api...");
    const startTime = Date.now();

    const python = spawn("python3", ["fetch_nba_data.py"]);

    let output = "";

    python.stdout.on("data", (data) => {
      output += data.toString();
    });

    python.stderr.on("data", (data) => {
      console.log("Python stderr:", data.toString());
    });

    return new Promise((resolve) => {
      python.on("close", (code) => {
        const loadTime = Date.now() - startTime;

        if (code !== 0) {
          console.error("❌ Python exited with code", code);
          resolve([]);
          return;
        }

        try {
          const jsonLine = output
            .split("\n")
            .find((line) => line.startsWith("["));
          if (!jsonLine) {
            console.error("❌ Could not find player data in Python output");
            resolve([]);
            return;
          }
          const players = JSON.parse(jsonLine);
          console.log(`✅ Fetched ${players.length} players in ${loadTime}ms`);
          resolve(players);
        } catch (e) {
          console.error("❌ Parse error:", e.message);
          Sentry.captureException(e);
          resolve([]);
        }
      });
    });
  } catch (error) {
    console.error("❌ Error fetching players:", error.message);
    Sentry.captureException(error);
    return [];
  }
}

// Runs a Python helper, optionally sending it text on stdin, and returns its output
function runPython(args, input) {
  return new Promise((resolve, reject) => {
    const python = spawn("python3", args);
    let output = "";
    let errorOutput = "";

    python.stdout.on("data", (data) => {
      output += data.toString();
    });
    python.stderr.on("data", (data) => {
      errorOutput += data.toString();
    });
    python.on("close", (code) => {
      if (code === 0) {
        resolve(output);
      } else {
        reject(new Error(errorOutput || `exited with code ${code}`));
      }
    });

    if (input) python.stdin.write(input);
    python.stdin.end();
  });
}

// Players held in memory
let nbaPlayers = [];

// Load players on startup: database first, then NBA.com, then sample data
async function startup() {
  console.log("Starting up...");

  // 1. Use the players saved in the database
  try {
    const saved = JSON.parse(await runPython(["players_db.py", "load"]));
    if (saved.length > 0) {
      nbaPlayers = saved;
      console.log(`✅ Loaded ${saved.length} players from the database`);
      return;
    }
  } catch (error) {
    console.log(`⚠️ Database load failed: ${error.message}`);
    Sentry.captureException(error);
  }

  // 2. Otherwise fetch from NBA.com and save the result to the database
  nbaPlayers = await fetchNBAPlayers();
  if (nbaPlayers.length > 0) {
    try {
      await runPython(["players_db.py", "save"], JSON.stringify(nbaPlayers));
      console.log(`✅ Saved ${nbaPlayers.length} players to the database`);
    } catch (error) {
      console.log(`⚠️ Database save failed: ${error.message}`);
      Sentry.captureException(error);
    }
  }

  // 3. Fall back to sample data if everything above failed
  if (nbaPlayers.length === 0) {
    console.log("⚠️ nba_api failed. Using sample data...");
    nbaPlayers = [
      {
        id: 1,
        name: "LeBron James",
        position: "SF",
        salary: 11000,
        team: "LAL",
        projectedPoints: 48.5,
      },
      {
        id: 2,
        name: "Luka Doncic",
        position: "PG",
        salary: 11500,
        team: "DAL",
        projectedPoints: 51.2,
      },
      {
        id: 3,
        name: "Giannis Antetokounmpo",
        position: "PF",
        salary: 11200,
        team: "MIL",
        projectedPoints: 49.8,
      },
      {
        id: 4,
        name: "Jalen Brunson",
        position: "PG",
        salary: 8500,
        team: "NYK",
        projectedPoints: 42.3,
      },
      {
        id: 5,
        name: "Stephen Curry",
        position: "PG",
        salary: 10500,
        team: "GSW",
        projectedPoints: 46.1,
      },
      {
        id: 6,
        name: "Kevin Durant",
        position: "SF",
        salary: 9000,
        team: "PHX",
        projectedPoints: 45.0,
      },
      {
        id: 7,
        name: "Nikola Jokic",
        position: "C",
        salary: 11000,
        team: "DEN",
        projectedPoints: 51.8,
      },
      {
        id: 8,
        name: "Jayson Tatum",
        position: "SF",
        salary: 10800,
        team: "BOS",
        projectedPoints: 47.5,
      },
      {
        id: 9,
        name: "Shai Gilgeous-Alexander",
        position: "PG",
        salary: 9800,
        team: "OKC",
        projectedPoints: 44.2,
      },
      {
        id: 10,
        name: "Donovan Mitchell",
        position: "SG",
        salary: 8000,
        team: "CLE",
        projectedPoints: 43.0,
      },
      {
        id: 11,
        name: "Anthony Davis",
        position: "C",
        salary: 10500,
        team: "LAL",
        projectedPoints: 48.5,
      },
      {
        id: 12,
        name: "Tyrese Haliburton",
        position: "PG",
        salary: 7800,
        team: "IND",
        projectedPoints: 40.2,
      },
      {
        id: 13,
        name: "Devin Booker",
        position: "SG",
        salary: 9200,
        team: "PHX",
        projectedPoints: 46.1,
      },
      {
        id: 14,
        name: "Jimmy Butler",
        position: "SF",
        salary: 8500,
        team: "MIA",
        projectedPoints: 41.5,
      },
      {
        id: 15,
        name: "Damian Lillard",
        position: "PG",
        salary: 9500,
        team: "MIL",
        projectedPoints: 45.8,
      },
      {
        id: 16,
        name: "Kawhi Leonard",
        position: "SF",
        salary: 9000,
        team: "LAC",
        projectedPoints: 44.2,
      },
      {
        id: 17,
        name: "Paul George",
        position: "SF",
        salary: 8200,
        team: "LAC",
        projectedPoints: 42.5,
      },
      {
        id: 18,
        name: "Kyrie Irving",
        position: "PG",
        salary: 8800,
        team: "DAL",
        projectedPoints: 41.8,
      },
      {
        id: 19,
        name: "Bam Adebayo",
        position: "C",
        salary: 7500,
        team: "MIA",
        projectedPoints: 38.5,
      },
      {
        id: 20,
        name: "Scottie Barnes",
        position: "PF",
        salary: 7200,
        team: "TOR",
        projectedPoints: 37.2,
      },
    ];
    console.log(`✅ Using ${nbaPlayers.length} sample players`);
  }
}

// Routes

app.get("/api/test", (req, res) => {
  res.json({ message: "🏀 CourtVision Backend is running!" });
});

app.get("/api/players", (req, res) => {
  res.json({
    count: nbaPlayers.length,
    players: nbaPlayers,
  });
});

app.get("/api/players/position/:position", (req, res) => {
  const position = req.params.position.toUpperCase();
  const filtered = nbaPlayers.filter((p) => p.position === position);
  res.json({
    count: filtered.length,
    position: position,
    players: filtered,
  });
});

// Optimize: runs the ML service with the budget and position requirements
app.post("/api/optimize", optimizeLimiter, (req, res) => {
  const body = req.body ?? {};

  const problem = validateOptimizeInput(body);
  if (problem) {
    return res.json({ status: "error", message: problem });
  }

  const { budget, requirements, maxPerTeam, riskMode, threshold } = body;
  const startedAt = Date.now();

  console.log(
    `⏳ Optimizing with budget: $${budget.toLocaleString()}`,
    requirements || {},
  );

  let responseSent = false;

  const python = spawn("python3", [
    "ml_service.py",
    JSON.stringify({
      players: nbaPlayers,
      budget: budget,
      requirements: requirements || {},
      maxPerTeam: maxPerTeam || null,
      riskMode: riskMode || "balanced",
      threshold: threshold ?? null,
    }),
  ]);

  let output = "";
  let error = "";

  python.stdout.on("data", (data) => {
    output += data.toString();
  });

  python.stderr.on("data", (data) => {
    error += data.toString();
  });

  const sendOnce = (payload) => {
    if (responseSent) return;
    responseSent = true;
    res.json(payload);
  };

  // Training on the full game log can take several seconds
  const timeoutId = setTimeout(() => {
    python.kill();
    console.log(
      JSON.stringify({
        event: "optimize",
        status: "timeout",
        ms: Date.now() - startedAt,
      }),
    );
    sendOnce({
      lineup: [],
      totalSalary: 0,
      projectedPoints: 0,
      message: "❌ Optimization timeout",
      status: "timeout",
    });
  }, 60000);

  python.on("close", (code) => {
    clearTimeout(timeoutId);
    const ms = Date.now() - startedAt;

    if (code !== 0) {
      console.error("❌ Python error:", error);
      // Python's error output goes to Sentry so the failure is visible there
      Sentry.captureMessage(`ml_service.py exited with code ${code}`, {
        level: "error",
        extra: { stderr: error.slice(0, 2000), budget, riskMode },
      });
      console.log(JSON.stringify({ event: "optimize", status: "error", ms }));
      sendOnce({
        lineup: [],
        totalSalary: 0,
        projectedPoints: 0,
        message: "❌ Optimization failed",
        status: "error",
        error: error,
      });
      return;
    }

    try {
      const result = JSON.parse(output);
      console.log(JSON.stringify({ event: "optimize", status: "success", ms }));
      sendOnce(result);
    } catch (e) {
      console.error("Parse error:", e);
      Sentry.captureException(e);
      console.log(
        JSON.stringify({ event: "optimize", status: "parse_error", ms }),
      );
      sendOnce({
        lineup: [],
        totalSalary: 0,
        projectedPoints: 0,
        message: "❌ Failed to parse results",
        status: "error",
      });
    }
  });
});

// Player notes for the lineup cards. Built from the injury report and game logs.
app.get("/api/notes", async (req, res) => {
  const raw = typeof req.query.names === "string" ? req.query.names : "";
  const names = raw
    .split(",")
    .map((n) => n.trim())
    .filter((n) => n.length > 0 && n.length <= 60)
    .slice(0, 8);

  if (names.length === 0) {
    return res.json({ notes: {} });
  }

  try {
    const output = await runPython(["notes.py", ...names]);
    res.json({ notes: JSON.parse(output) });
  } catch (error) {
    console.error("❌ Notes failed:", error.message);
    Sentry.captureException(error);
    res.json({ notes: {} });
  }
});

// Sends any unhandled route errors to Sentry. Must come after all routes.
Sentry.setupExpressErrorHandler(app);

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`🏀 CourtVision Backend running on http://localhost:${PORT}`);
  startup();
});
