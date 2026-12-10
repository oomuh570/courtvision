import { useState } from "react";
import Footer from "./Footer";
import "./App.css";

const POSITIONS = ["PG", "SG", "SF", "PF", "C"];
const ROSTER_SIZE = 8;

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
      const response = await fetch("http://localhost:5000/api/players");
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

    try {
      const response = await fetch("http://localhost:5000/api/optimize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ budget, players, requirements }),
      });
      if (!response.ok) {
        throw new Error(`backend returned status ${response.status}`);
      }
      const data = await response.json();
      setLineup(data);
    } catch (err) {
      console.error("Error optimizing lineup:", err);
      setError(describeError(err));
    }
    setLoading(false);
  };

  return (
    <div className="flex flex-col min-h-screen bg-gradient-to-br from-blue-600 to-blue-800">
      <div className="flex-1 p-8">
        <div className="max-w-6xl mx-auto">
          {/* Header */}
          <div className="text-center mb-12">
            <h1 className="text-5xl font-bold text-white mb-2">
              🏀 CourtVision
            </h1>
            <p className="text-blue-100 text-lg">
              AI-Powered NBA Fantasy Optimizer
            </p>
          </div>

          {/* Player Count Alert */}
          {players.length > 0 && (
            <div className="bg-blue-100 text-blue-800 p-4 rounded-lg mb-6 text-center font-semibold">
              ✅ {players.length} NBA Players Loaded
            </div>
          )}

          {/* Main Form Card */}
          <div className="bg-white p-8 rounded-lg shadow-lg mb-8">
            {/* Salary cap */}
            <div className="mb-8">
              <label className="block text-lg font-semibold text-gray-800 mb-3">
                Salary Cap Budget:{" "}
                <span className="text-blue-600 text-2xl">
                  ${budget.toLocaleString()}
                </span>
              </label>
              <input
                type="range"
                min="30000"
                max="70000"
                step="1000"
                value={budget}
                onChange={(e) => setBudget(Number(e.target.value))}
                className="w-full h-3 bg-gray-200 rounded-lg cursor-pointer accent-blue-600"
              />
              <div className="flex justify-between text-sm text-gray-500 mt-2">
                <span className="font-semibold">$30k</span>
                <span className="font-semibold">$70k</span>
              </div>
            </div>

            {/* Position requirements */}
            <div className="mb-8">
              <p className="text-lg font-semibold text-gray-800 mb-1">
                Position Requirements
              </p>
              <p className="text-sm text-gray-500 mb-4">
                Minimum players at each position ({totalRequired} of{" "}
                {ROSTER_SIZE} roster spots)
              </p>
              <div className="grid grid-cols-5 gap-3">
                {POSITIONS.map((pos) => (
                  <label
                    key={pos}
                    className="flex flex-col items-center text-sm font-semibold text-gray-700"
                  >
                    {pos}
                    <select
                      value={requirements[pos]}
                      onChange={(e) => updateRequirement(pos, e.target.value)}
                      className="mt-2 w-full border border-gray-300 rounded-lg p-2 bg-white"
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

            <div className="space-y-3">
              <button
                onClick={fetchPlayers}
                disabled={playersLoading}
                className="w-full bg-green-600 text-white py-3 px-4 rounded-lg font-semibold text-lg hover:bg-green-700 disabled:bg-gray-400 transition"
              >
                {playersLoading
                  ? "⏳ Loading Players..."
                  : "📊 Load NBA Players"}
              </button>

              <button
                onClick={handleOptimize}
                disabled={
                  loading || players.length === 0 || totalRequired > ROSTER_SIZE
                }
                className="w-full bg-blue-600 text-white py-3 px-4 rounded-lg font-bold text-lg hover:bg-blue-700 disabled:bg-gray-400 transition"
              >
                {loading ? "⏳ Optimizing Lineup..." : "🎯 Get Optimal Lineup"}
              </button>

              {/* Hints under the buttons */}
              {loading && (
                <p className="text-center text-sm text-gray-600">
                  This can take up to a minute the first time, while the model
                  trains.
                </p>
              )}
              {!loading && players.length === 0 && (
                <p className="text-center text-sm text-gray-500">
                  Load players first, then get your lineup.
                </p>
              )}
            </div>
          </div>

          {/* Error Message */}
          {error && (
            <div className="bg-red-100 border-l-4 border-red-500 text-red-700 p-4 mb-8 rounded">
              <p className="font-bold text-lg">⚠️ Error</p>
              <p className="mt-1">{error}</p>
            </div>
          )}

          {/* Results Card */}
          {lineup && (
            <div className="bg-white p-8 rounded-lg shadow-lg">
              <h2 className="text-3xl font-bold text-gray-800 mb-4">
                📋 Recommended Lineup
              </h2>

              {lineup.status === "error" ? (
                <div className="bg-red-100 p-4 rounded text-red-700">
                  <p className="font-bold">{lineup.message}</p>
                </div>
              ) : lineup.lineup && lineup.lineup.length > 0 ? (
                <div>
                  {/* Lineup Table */}
                  <div className="overflow-x-auto mb-6">
                    <table className="w-full text-sm">
                      <thead className="bg-gray-100">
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
                            Proj. Pts
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {lineup.lineup.map((player, idx) => (
                          <tr key={idx} className="border-b hover:bg-gray-50">
                            <td className="px-4 py-3 font-medium">
                              {player.name}
                            </td>
                            <td className="px-4 py-3">
                              <span className="bg-blue-100 text-blue-800 px-2 py-1 rounded text-xs font-bold">
                                {player.position}
                              </span>
                            </td>
                            <td className="px-4 py-3">{player.team}</td>
                            <td className="px-4 py-3 text-right">
                              ${player.salary.toLocaleString()}
                            </td>
                            <td className="px-4 py-3 text-right font-bold">
                              {player.predicted_pts
                                ? player.predicted_pts.toFixed(1)
                                : player.projectedPoints.toFixed(1)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Summary Stats */}
                  <div className="bg-blue-50 p-6 rounded-lg">
                    <div className="grid grid-cols-3 gap-4">
                      <div>
                        <p className="text-gray-600 text-sm">Total Salary</p>
                        <p className="text-2xl font-bold text-blue-600">
                          ${lineup.totalSalary.toLocaleString()}
                        </p>
                      </div>
                      <div>
                        <p className="text-gray-600 text-sm">
                          Remaining Budget
                        </p>
                        <p className="text-2xl font-bold text-green-600">
                          ${lineup.remainingBudget.toLocaleString()}
                        </p>
                      </div>
                      <div>
                        <p className="text-gray-600 text-sm">
                          Projected Points
                        </p>
                        <p className="text-2xl font-bold text-purple-600">
                          {lineup.projectedPoints}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Accuracy Note */}
                  <p className="text-gray-600 text-sm mt-4 text-center italic">
                    {lineup.message}
                  </p>
                </div>
              ) : (
                <p className="text-gray-600 text-center italic">
                  {lineup.message || "Initializing optimizer..."}
                </p>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Footer */}
      <Footer />
    </div>
  );
}

export default App;
