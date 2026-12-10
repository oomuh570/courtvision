const express = require("express");
const cors = require("cors");
const { spawn } = require("child_process");
require("dotenv").config();

const app = express();
app.use(cors());
app.use(express.json());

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
          resolve([]);
        }
      });
    });
  } catch (error) {
    console.error("❌ Error fetching players:", error.message);
    return [];
  }
}

// Players held in memory
let nbaPlayers = [];

// Load players on startup
async function startup() {
  console.log("Starting up...");

  nbaPlayers = await fetchNBAPlayers();

  // Fallback to sample data if the NBA fetch fails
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
app.post("/api/optimize", (req, res) => {
  const { budget, requirements, maxPerTeam, riskMode, threshold } = req.body;

  if (!budget) {
    return res.json({ status: "error", message: "Budget is required" });
  }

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

    if (code !== 0) {
      console.error("❌ Python error:", error);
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
      console.log("✅ Optimization successful");
      sendOnce(result);
    } catch (e) {
      console.error("Parse error:", e);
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

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`🏀 CourtVision Backend running on http://localhost:${PORT}`);
  startup();
});