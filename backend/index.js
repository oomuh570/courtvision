const express = require("express");
const cors = require("cors");
const { spawn } = require("child_process");
require("dotenv").config();

const app = express();
app.use(cors());
app.use(express.json());

// Fetch NBA players from NBA.com Stats API (OPTIMIZED)
async function fetchNBAPlayers() {
  try {
    console.log("🏀 Fetching NBA players from NBA.com...");
    const startTime = Date.now();

    // Set a timeout for the fetch
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000); // 10 second timeout

    const response = await fetch(
      "https://stats.nba.com/stats/commonallplayers?LeagueID=00&Season=2024&IsOnlyCurrentSeason=1",
      {
        signal: controller.signal,
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
        },
      },
    );

    clearTimeout(timeout);
    const data = await response.json();
    const players = [];

    if (data.resultSets && data.resultSets.length > 0) {
      const playerData = data.resultSets[0];
      const headers = playerData.headers;
      const rows = playerData.rowSet;

      // Only process first 500 players (active roster players)
      rows.slice(0, 500).forEach((row) => {
        const playerObj = {};
        headers.forEach((header, idx) => {
          playerObj[header] = row[idx];
        });

        // Only include active players
        if (playerObj.ROSTERSTATUS === 1) {
          players.push({
            id: playerObj.PERSON_ID,
            name: `${playerObj.PLAYER_FIRST_NAME} ${playerObj.PLAYER_LAST_NAME}`,
            position: playerObj.POSITION || "UTIL",
            team: playerObj.TEAM_ABBREVIATION || "TBD",
            salary: Math.floor(Math.random() * 10000) + 3000,
            projectedPoints: Math.floor(Math.random() * 50) + 20,
          });
        }
      });
    }

    const loadTime = Date.now() - startTime;
    console.log(`✅ Fetched ${players.length} players in ${loadTime}ms`);
    return players;
  } catch (error) {
    console.error("❌ Error fetching from NBA.com:", error.message);
    return [];
  }
}

// Store players in memory
let nbaPlayers = [];

// Load players on startup
async function startup() {
  console.log("Starting up...");

  nbaPlayers = await fetchNBAPlayers();

  // Fallback to sample data if API fails
  if (nbaPlayers.length === 0) {
    console.log("⚠️ NBA.com API failed. Using sample data...");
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
        name: "Tyreese Haliburton",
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

// Test endpoint
app.get("/api/test", (req, res) => {
  res.json({ message: "🏀 CourtVision Backend is running!" });
});

// Get all players
app.get("/api/players", (req, res) => {
  res.json({
    count: nbaPlayers.length,
    players: nbaPlayers,
  });
});

// Get players by position
app.get("/api/players/position/:position", (req, res) => {
  const position = req.params.position.toUpperCase();
  const filtered = nbaPlayers.filter((p) => p.position === position);
  res.json({
    count: filtered.length,
    position: position,
    players: filtered,
  });
});

// Optimize endpoint with ML (FIXED)
app.post("/api/optimize", (req, res) => {
  const { budget } = req.body;

  console.log(`⏳ Optimizing with budget: $${budget.toLocaleString()}`);

  let responseSent = false; // Track if response was sent

  // Call Python ML service
  const python = spawn("python3", [
    "ml_service.py",
    JSON.stringify({
      players: nbaPlayers,
      budget: budget,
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

  python.on("close", (code) => {
    if (responseSent) return; // Don't send response twice
    responseSent = true;

    if (code !== 0) {
      console.error("❌ Python error:", error);
      res.json({
        lineup: [],
        totalSalary: 0,
        projectedPoints: 0,
        message: "❌ Optimization failed",
        status: "error",
        error: error,
      });
    } else {
      try {
        const result = JSON.parse(output);
        console.log("✅ Optimization successful");
        res.json(result);
      } catch (e) {
        console.error("Parse error:", e);
        res.json({
          lineup: [],
          totalSalary: 0,
          projectedPoints: 0,
          message: "❌ Failed to parse results",
          status: "error",
        });
      }
    }
  });

  // Timeout after 30 seconds
  const timeoutId = setTimeout(() => {
    if (responseSent) return; // Don't send response twice
    responseSent = true;

    python.kill();
    res.json({
      lineup: [],
      totalSalary: 0,
      projectedPoints: 0,
      message: "❌ Optimization timeout",
      status: "timeout",
    });
  }, 30000);

  // Clear timeout if process finishes before timeout
  python.on("close", () => {
    clearTimeout(timeoutId);
  });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`🏀 CourtVision Backend running on http://localhost:${PORT}`);
  startup(); // Call startup to load players
});
