import { useEffect, useState } from "react";
import Footer from "./Footer";
import CourtView from "./CourtView";
import SalaryChart from "./SalaryChart";
import RangeChart from "./RangeChart";
import CountUp from "./CountUp";
import "./App.css";

const POSITIONS = ["PG", "SG", "SF", "PF", "C"];
const ROSTER_SIZE = 8;
const API_URL = process.env.REACT_APP_API_URL || "http://localhost:5000";
const THEME_KEY = "courtvision-theme";

// Plain-English names for the model's inputs
const FEATURE_LABELS = {
  form5: "Recent form (last 5 games)",
  season_avg: "Season average",
  min_avg: "Minutes played",
  home: "Home or away",
};

// One color per position so the lineup is easy to scan
const POSITION_STYLES = {
  PG: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
  SG: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200",
  SF: "bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200",
  PF: "bg-violet-100 text-violet-800 dark:bg-violet-900 dark:text-violet-200",
  C: "bg-rose-100 text-rose-800 dark:bg-rose-900 dark:text-rose-200",
};

function App() {
  const [budget, setBudget] = useState(50000);
  const [loading, setLoading] = useState(false);
  const [lineup, setLineup] = useState(null);
  const [error, setError] = useState("");
  const [players, setPlayers] = useState([]);
  const [playersLoading, setPlayersLoading] = useState(false);
  // Minimum number of players required at each position
  const [requirements, setRequirements] = useState({
    PG: 1,
    SG: 1,
    SF: 1,
    PF: 1,
    C: 1,
  });

  // Maximum players allowed from one team (0 = no limit)
  const [maxPerTeam, setMaxPerTeam] = useState(0);
  // "balanced", "safe" (consistent players), or "upside" (boom-or-bust players)
  const [riskMode, setRiskMode] = useState("balanced");
  // Target score for the simulation (blank = the lineup's projected total)
  const [threshold, setThreshold] = useState("");
  // Short notes for each lineup player, keyed by name
  const [notes, setNotes] = useState({});

  // "light" or "dark", remembered in the browser
  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem(THEME_KEY) || "light";
    } catch {
      return "light";
    }
  });

  // Keeps the "dark" class on the page in sync with the chosen theme
  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      // Storage can be blocked; the theme still works for this visit
    }
  }, [theme]);

  const totalRequired = Object.values(requirements).reduce((a, b) => a + b, 0);

  const updateRequirement = (pos, value) => {
    setRequirements((prev) => ({ ...prev, [pos]: Number(value) }));
  };

  // Turns a failed request into a message the user can act on
  const describeError = (err) => {
    if (err instanceof TypeError) {
      return "Could not reach the backend. Make sure it is running on port 5000.";
    }
    return `Something went wrong: ${err.message}. Check the backend terminal for details.`;
  };

  const fetchPlayers = async () => {
    setPlayersLoading(true);
    setError("");
    try {
      const response = await fetch(`${API_URL}/api/players`);
      if (!response.ok) {
        throw new Error(`backend returned status ${response.status}`);
      }
      const data = await response.json();
      if (!data.players || data.players.length === 0) {
        throw new Error("no players were returned");
      }
      setPlayers(data.players);
    } catch (err) {
      console.error("Error fetching players:", err);
      setError(`Could not load players. ${describeError(err)}`);
    }
    setPlayersLoading(false);
  };

  // Gets a short note for each lineup player. Notes are optional, so a failure is ignored.
  const fetchNotes = async (lineupPlayers) => {
    const names = lineupPlayers.map((p) => p.name).join(",");
    if (!names) return;
    try {
      const response = await fetch(
        `${API_URL}/api/notes?names=${encodeURIComponent(names)}`,
      );
      if (!response.ok) return;
      const data = await response.json();
      setNotes(data.notes || {});
    } catch (err) {
      console.error("Error fetching notes:", err);
    }
  };

  const handleOptimize = async () => {
    if (players.length === 0) {
      setError("Please load players first!");
      return;
    }
    if (totalRequired > ROSTER_SIZE) {
      setError(
        `Position minimums add up to ${totalRequired}, but the roster has ${ROSTER_SIZE} spots. Lower some of them.`,
      );
      return;
    }

    setLoading(true);
    setError("");
    setLineup(null);
    setNotes({});

    try {
      const response = await fetch(`${API_URL}/api/optimize`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          budget,
          players,
          requirements,
          maxPerTeam,
          riskMode,
          threshold: threshold === "" ? null : Number(threshold),
        }),
      });
      if (!response.ok) {
        throw new Error(`backend returned status ${response.status}`);
      }
      const data = await response.json();
      setLineup(data);
      fetchNotes(data.lineup || []);
    } catch (err) {
      console.error("Error optimizing lineup:", err);
      setError(describeError(err));
    }
    setLoading(false);
  };

  return (
    <div className="flex flex-col min-h-screen bg-slate-100 text-slate-800 dark:bg-slate-950 dark:text-slate-100">
      {/* Header */}
      <header className="bg-slate-900 text-white">
        <div className="max-w-5xl mx-auto px-6 py-8 flex items-start justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">
              🏀 CourtVision
            </h1>
            <p className="text-slate-300 mt-1">
              AI-powered NBA fantasy lineup optimizer
            </p>
          </div>
          <button
            onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
            aria-label="Switch color theme"
            className="shrink-0 border border-slate-600 text-slate-200 px-3 py-2 rounded-lg text-sm font-semibold hover:bg-slate-800"
          >
            {theme === "dark" ? "☀️ Light mode" : "🌙 Dark mode"}
          </button>
        </div>
      </header>

      <main className="flex-1 w-full">
        <div className="max-w-5xl mx-auto px-6 py-8 space-y-6">
          {/* Player Count Alert */}
          {players.length > 0 && (
            <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-3 rounded-lg font-medium dark:bg-emerald-950 dark:border-emerald-800 dark:text-emerald-300">
              ✅ {players.length} NBA players loaded
            </div>
          )}

          {/* Main Form Card */}
          <section className="bg-white p-6 sm:p-8 rounded-xl shadow-sm border border-slate-200 dark:bg-slate-900 dark:border-slate-800">
            {/* Salary cap */}
            <div className="mb-8">
              <label className="block text-sm font-semibold uppercase tracking-wide text-slate-500 mb-2 dark:text-slate-400">
                Salary cap
              </label>
              <p className="text-3xl font-bold text-slate-900 mb-3 dark:text-slate-100">
                ${budget.toLocaleString()}
              </p>
              <input
                type="range"
                min="30000"
                max="70000"
                step="1000"
                value={budget}
                onChange={(e) => setBudget(Number(e.target.value))}
                className="w-full h-2 bg-slate-200 rounded-lg cursor-pointer accent-blue-600 dark:bg-slate-700"
              />
              <div className="flex justify-between text-xs text-slate-400 mt-2 dark:text-slate-500">
                <span>$30k</span>
                <span>$70k</span>
              </div>
            </div>

            {/* Position requirements */}
            <div className="mb-8">
              <p className="text-sm font-semibold uppercase tracking-wide text-slate-500 mb-1 dark:text-slate-400">
                Position minimums
              </p>
              <p className="text-sm text-slate-500 mb-4 dark:text-slate-400">
                {totalRequired} of {ROSTER_SIZE} roster spots set
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                {POSITIONS.map((pos) => (
                  <label
                    key={pos}
                    className="flex flex-col text-sm font-semibold text-slate-700 dark:text-slate-300"
                  >
                    {pos}
                    <select
                      value={requirements[pos]}
                      onChange={(e) => updateRequirement(pos, e.target.value)}
                      className="mt-2 w-full border border-slate-300 rounded-lg p-2 bg-white font-normal dark:bg-slate-800 dark:border-slate-600 dark:text-slate-100"
                    >
                      {[0, 1, 2, 3].map((n) => (
                        <option key={n} value={n}>
                          {n}
                        </option>
                      ))}
                    </select>
                  </label>
                ))}
              </div>
            </div>

            {/* Risk mode */}
            <div className="mb-8">
              <label className="block text-sm font-semibold uppercase tracking-wide text-slate-500 mb-2 dark:text-slate-400">
                Risk style
              </label>
              <select
                value={riskMode}
                onChange={(e) => setRiskMode(e.target.value)}
                className="w-full border border-slate-300 rounded-lg p-2 bg-white font-normal dark:bg-slate-800 dark:border-slate-600 dark:text-slate-100"
              >
                <option value="balanced">
                  Balanced: highest projected points
                </option>
                <option value="safe">Safe: favor consistent players</option>
                <option value="upside">
                  Upside: favor boom-or-bust players
                </option>
              </select>
            </div>

            {/* Team limit */}
            <div className="mb-8">
              <label className="block text-sm font-semibold uppercase tracking-wide text-slate-500 mb-2 dark:text-slate-400">
                Max players per team
              </label>
              <select
                value={maxPerTeam}
                onChange={(e) => setMaxPerTeam(Number(e.target.value))}
                className="w-full border border-slate-300 rounded-lg p-2 bg-white font-normal dark:bg-slate-800 dark:border-slate-600 dark:text-slate-100"
              >
                <option value={0}>No limit</option>
                {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-3">
              <button
                onClick={fetchPlayers}
                disabled={playersLoading}
                className="w-full bg-slate-800 text-white py-3 px-4 rounded-lg font-semibold hover:bg-slate-900 disabled:bg-slate-400 transition dark:bg-slate-700 dark:hover:bg-slate-600 dark:disabled:bg-slate-600"
              >
                {playersLoading ? "Loading players..." : "Load NBA players"}
              </button>

              <button
                onClick={handleOptimize}
                disabled={
                  loading || players.length === 0 || totalRequired > ROSTER_SIZE
                }
                className="w-full bg-blue-600 text-white py-3 px-4 rounded-lg font-bold hover:bg-blue-700 disabled:bg-slate-300 disabled:text-slate-500 transition dark:disabled:bg-slate-700 dark:disabled:text-slate-400"
              >
                {loading ? "Optimizing lineup..." : "Get optimal lineup"}
              </button>

              {/* Hints under the buttons */}
              {loading && (
                <p className="text-center text-sm text-slate-500 dark:text-slate-400">
                  This can take up to a minute the first time, while the model
                  trains.
                </p>
              )}
              {!loading && players.length === 0 && (
                <p className="text-center text-sm text-slate-500 dark:text-slate-400">
                  Load players first, then get your lineup.
                </p>
              )}
            </div>
          </section>

          {/* Error Message */}
          {error && (
            <div className="bg-red-50 border-l-4 border-red-500 text-red-700 p-4 rounded-r-lg dark:bg-red-950 dark:text-red-300">
              <p className="font-bold">Something needs attention</p>
              <p className="mt-1">{error}</p>
            </div>
          )}

          {/* Results Card */}
          {lineup && (
            <section className="bg-white p-6 sm:p-8 rounded-xl shadow-sm border border-slate-200 dark:bg-slate-900 dark:border-slate-800">
              <h2 className="text-2xl font-bold text-slate-900 mb-6 dark:text-slate-100">
                Recommended lineup
              </h2>

              {lineup.status === "error" ? (
                <div className="bg-red-50 p-4 rounded-lg text-red-700 dark:bg-red-950 dark:text-red-300">
                  <p className="font-bold">{lineup.message}</p>
                </div>
              ) : lineup.lineup && lineup.lineup.length > 0 ? (
                <div>
                  {/* Court view */}
                  <div className="mb-6">
                    <CourtView players={lineup.lineup} notes={notes} />
                  </div>

                  {/* Lineup Table */}
                  <div className="overflow-x-auto rounded-lg border border-slate-200 mb-6 dark:border-slate-800">
                    <table className="w-full text-sm">
                      <thead className="bg-slate-50 text-slate-500 uppercase text-xs tracking-wide dark:bg-slate-800 dark:text-slate-400">
                        <tr>
                          <th className="px-4 py-3 text-left font-semibold">
                            Player
                          </th>
                          <th className="px-4 py-3 text-left font-semibold">
                            Pos
                          </th>
                          <th className="px-4 py-3 text-left font-semibold">
                            Team
                          </th>
                          <th className="px-4 py-3 text-right font-semibold">
                            Salary
                          </th>
                          <th className="px-4 py-3 text-right font-semibold">
                            Proj. pts
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {lineup.lineup.map((player, idx) => (
                          <tr
                            key={idx}
                            className="border-t border-slate-100 odd:bg-white even:bg-slate-50 dark:border-slate-800 dark:odd:bg-slate-900 dark:even:bg-slate-800/50"
                          >
                            <td className="px-4 py-3 font-medium text-slate-900 dark:text-slate-100">
                              {player.name}
                              {player.features && (
                                <span className="block text-xs font-normal text-slate-400 dark:text-slate-500">
                                  Form {player.features.form} · Season{" "}
                                  {player.features.seasonAvg} ·{" "}
                                  {player.features.minutes} min
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-3">
                              <span
                                className={`px-2 py-1 rounded text-xs font-bold ${POSITION_STYLES[player.position] || "bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-200"}`}
                              >
                                {player.position}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                              {player.team}
                            </td>
                            <td className="px-4 py-3 text-right">
                              ${player.salary.toLocaleString()}
                            </td>
                            <td className="px-4 py-3 text-right">
                              <span className="font-bold text-slate-900 dark:text-slate-100">
                                {player.predicted_pts
                                  ? player.predicted_pts.toFixed(1)
                                  : player.projectedPoints.toFixed(1)}
                              </span>
                              {player.floor != null &&
                                player.ceiling != null && (
                                  <span className="block text-xs text-slate-400 dark:text-slate-500">
                                    Range {player.floor.toFixed(1)}–
                                    {player.ceiling.toFixed(1)}
                                  </span>
                                )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <p className="text-xs text-slate-500 mb-6 dark:text-slate-400">
                    Range shows the low and high end of each player's last 20
                    games (average plus or minus 1.45 standard deviations). A
                    bigger number means a less consistent player.
                  </p>

                  {lineup.featureImportance &&
                    Object.keys(lineup.featureImportance).length > 0 && (
                      <div className="bg-slate-50 rounded-lg p-4 mb-6 dark:bg-slate-800">
                        <p className="text-xs uppercase tracking-wide text-slate-500 mb-3 dark:text-slate-400">
                          What the model relies on most
                        </p>
                        {Object.entries(lineup.featureImportance)
                          .sort((a, b) => b[1] - a[1])
                          .map(([name, value]) => (
                            <div
                              key={name}
                              className="flex items-center gap-3 text-sm mb-2"
                            >
                              <span className="w-52 text-slate-600 dark:text-slate-300">
                                {FEATURE_LABELS[name] || name}
                              </span>
                              <div className="flex-1 bg-slate-200 rounded h-2 dark:bg-slate-700">
                                <div
                                  className="bg-blue-600 h-2 rounded"
                                  style={{
                                    width: `${Math.round(value * 100)}%`,
                                  }}
                                />
                              </div>
                              <span className="w-12 text-right text-slate-600 dark:text-slate-300">
                                {Math.round(value * 100)}%
                              </span>
                            </div>
                          ))}
                        <p className="text-xs text-slate-500 mt-2 dark:text-slate-400">
                          These are overall weights across all players, not a
                          breakdown for each pick.
                        </p>
                      </div>
                    )}

                  {lineup.simulation && (
                    <div className="bg-slate-50 rounded-lg p-4 mb-6 dark:bg-slate-800">
                      <p className="text-xs uppercase tracking-wide text-slate-500 mb-3 dark:text-slate-400">
                        Lineup simulation (5,000 imagined nights)
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 mb-4">
                        <div>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            Average
                          </p>
                          <p className="text-xl font-bold text-slate-900 dark:text-slate-100">
                            {lineup.simulation.mean}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            Floor (10% of nights)
                          </p>
                          <p className="text-xl font-bold text-slate-900 dark:text-slate-100">
                            {lineup.simulation.floor}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            Ceiling (10% of nights)
                          </p>
                          <p className="text-xl font-bold text-slate-900 dark:text-slate-100">
                            {lineup.simulation.ceiling}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            Chance to reach {lineup.simulation.threshold}
                          </p>
                          <p className="text-xl font-bold text-violet-600 dark:text-violet-400">
                            {Math.round(lineup.simulation.probAbove * 100)}%
                          </p>
                        </div>
                      </div>
                      <label className="flex items-center gap-3 text-sm text-slate-600 dark:text-slate-300">
                        Target score
                        <input
                          type="number"
                          value={threshold}
                          onChange={(e) => setThreshold(e.target.value)}
                          placeholder="Projected total"
                          className="border border-slate-300 rounded-lg p-2 w-40 bg-white dark:bg-slate-800 dark:border-slate-600 dark:text-slate-100"
                        />
                      </label>
                      <p className="text-xs text-slate-500 mt-2 dark:text-slate-400">
                        Leave blank to use the projected total. After changing
                        it, click Get optimal lineup to update the chance.
                      </p>
                    </div>
                  )}

                  {/* Summary Stats */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="bg-slate-50 rounded-lg p-4 dark:bg-slate-800">
                      <p className="text-xs uppercase tracking-wide text-slate-500 dark:text-slate-400">
                        Total salary
                      </p>
                      <p className="text-2xl font-bold text-slate-900 mt-1 dark:text-slate-100">
                        ${lineup.totalSalary.toLocaleString()}
                      </p>
                    </div>
                    <div className="bg-slate-50 rounded-lg p-4 dark:bg-slate-800">
                      <p className="text-xs uppercase tracking-wide text-slate-500 dark:text-slate-400">
                        Remaining budget
                      </p>
                      <p className="text-2xl font-bold text-emerald-600 mt-1 dark:text-emerald-400">
                        ${lineup.remainingBudget.toLocaleString()}
                      </p>
                    </div>
                    <div className="bg-slate-50 rounded-lg p-4 dark:bg-slate-800">
                      <p className="text-xs uppercase tracking-wide text-slate-500 dark:text-slate-400">
                        Projected points
                      </p>
                      <p className="text-2xl font-bold text-violet-600 mt-1 dark:text-violet-400">
                        <CountUp value={lineup.projectedPoints} />
                      </p>
                    </div>
                  </div>

                  {/* Projection range chart */}
                  <div className="mt-6">
                    <RangeChart players={lineup.lineup} />
                  </div>

                  {/* Salary chart */}
                  <div className="mt-6">
                    <SalaryChart players={lineup.lineup} budget={budget} />
                  </div>

                  {/* Accuracy Note */}
                  <p className="text-slate-500 text-sm mt-6 text-center italic dark:text-slate-400">
                    {lineup.message}
                  </p>
                </div>
              ) : (
                <p className="text-slate-500 text-center italic dark:text-slate-400">
                  {lineup.message || "Initializing optimizer..."}
                </p>
              )}
            </section>
          )}
        </div>
      </main>

      {/* Footer */}
      <Footer />
    </div>
  );
}

export default App;
