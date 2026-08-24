import { useState } from "react";
import "./App.css";

function App() {
  const [budget, setBudget] = useState(50000);
  const [loading, setLoading] = useState(false);
  const [lineup, setLineup] = useState(null);
  const [error, setError] = useState("");
  const [players, setPlayers] = useState([]);

  const fetchPlayers = async () => {
    try {
      const response = await fetch("http://localhost:5000/api/players");
      const data = await response.json();
      setPlayers(data.players || []);
    } catch (error) {
      console.error("Error fetching players:", error);
    }
  };

  const handleOptimize = async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("http://localhost:5000/api/optimize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ budget }),
      });
      const data = await response.json();
      setLineup(data);
    } catch (error) {
      setError(
        "Error connecting to backend. Make sure backend is running on port 5000.",
      );
      console.error("Error:", error);
    }
    setLoading(false);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-600 to-blue-800 p-8">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="text-center mb-12">
          <h1 className="text-5xl font-bold text-white mb-2">🏀 CourtVision</h1>
          <p className="text-blue-100 text-lg">
            AI-Powered NBA Fantasy Optimizer
          </p>
        </div>

        {/* Player Count */}
        {players.length > 0 && (
          <div className="bg-blue-100 text-blue-800 p-4 rounded-lg mb-6 text-center">
            <p className="font-semibold">{players.length} NBA Players Loaded</p>
          </div>
        )}

        {/* Form Card */}
        <div className="bg-white p-8 rounded-lg shadow-lg mb-8">
          <div className="mb-6">
            <label className="block text-lg font-semibold text-gray-800 mb-2">
              Salary Cap Budget:{" "}
              <span className="text-blue-600">${budget.toLocaleString()}</span>
            </label>
            <input
              type="range"
              min="30000"
              max="70000"
              step="1000"
              value={budget}
              onChange={(e) => setBudget(Number(e.target.value))}
              className="w-full h-2 bg-gray-200 rounded cursor-pointer"
            />
            <div className="flex justify-between text-sm text-gray-500 mt-2">
              <span>$30k</span>
              <span>$70k</span>
            </div>
          </div>

          <button
            onClick={fetchPlayers}
            className="w-full bg-green-600 text-white py-2 px-4 rounded-lg font-semibold hover:bg-green-700 mb-4 transition"
          >
            📊 Load Players
          </button>

          <button
            onClick={handleOptimize}
            disabled={loading}
            className="w-full bg-blue-600 text-white py-3 px-6 rounded-lg font-bold text-lg hover:bg-blue-700 disabled:bg-gray-400 transition"
          >
            {loading ? "⏳ Optimizing Lineup..." : "🎯 Get Optimal Lineup"}
          </button>
        </div>

        {/* Error Message */}
        {error && (
          <div className="bg-red-100 border-l-4 border-red-500 text-red-700 p-4 mb-8">
            <p className="font-bold">Error</p>
            <p>{error}</p>
          </div>
        )}

        {/* Results */}
        {lineup && (
          <div className="bg-white p-8 rounded-lg shadow-lg">
            <h2 className="text-2xl font-bold text-gray-800 mb-4">
              Recommended Lineup
            </h2>
            <p className="text-gray-600 text-center italic">
              {lineup.message || "Optimizer initializing..."}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

export default App;
