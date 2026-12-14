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

// Removes emoji from messages the backend sends, so the site stays emoji-free
const stripEmoji = (text) =>
  String(text ?? "")
    .replace(/\p{Extended_Pictographic}\uFE0F?|\u200D/gu, "")
    .trim();

// Plain-English names for the model's inputs
const FEATURE_LABELS = {
  form5: "Recent form (last 5 games)",
  season_avg: "Season average",
  min_avg: "Minutes played",
  home: "Home or away",
};

// Solid position chips, readable in both themes
const POSITION_STYLES = {
  PG: "bg-cyan-400 text-slate-900",
  SG: "bg-amber-400 text-slate-900",
  SF: "bg-lime-400 text-slate-900",
  PF: "bg-pink-400 text-slate-900",
  C: "bg-red-400 text-slate-900",
};

// Shared class strings so every control and panel matches
const PANEL = "border border-line bg-panel p-6 sm:p-8";
const STEP = "font-display text-sm uppercase tracking-[0.3em] text-ember";
const LABEL =
  "mb-3 block font-display text-base uppercase tracking-[0.25em] text-muted";
const CONTROL =
  "w-full border border-line bg-ink p-3 text-chalk focus:border-ember focus:outline-none";
const STAT_BOX = "border border-line bg-ink/60 p-5";
const STAT_LABEL = "font-display text-sm uppercase tracking-[0.2em] text-muted";
const STAT_VALUE = "mt-1 font-display text-4xl font-black leading-none";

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

  // "dark" (the default) or "light", remembered in the browser
  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem(THEME_KEY) || "dark";
    } catch {
      return "dark";
    }
  });

  // The "light" class on the page switches the palette in index.css
  useEffect(() => {
    document.documentElement.classList.toggle("light", theme === "light");
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      // Storage can be blocked; the theme still works for this visit
    }
  }, [theme]);

  const totalRequired = Object.values(requirements).reduce((a, b) => a + b, 0);

  const updateRequirement = (pos, value) => {
    // Keeps each position between 0 and 3
    const clamped = Math.min(3, Math.max(0, Number(value)));
    setRequirements((prev) => ({ ...prev, [pos]: clamped }));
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
      setError("Load the players first.");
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
    <div className="flex min-h-screen flex-col">
      {/* Header: a ticker bar above an oversized scoreboard title */}
      <header className="border-b border-line">
        <div className="border-b border-ember bg-panel">
          <p className="mx-auto max-w-6xl px-6 py-2 font-display text-sm font-bold uppercase tracking-[0.35em] text-ember">
            Fantasy basketball lineup optimizer
          </p>
        </div>
        <div className="mx-auto flex max-w-6xl items-end justify-between gap-6 px-6 pb-8 pt-10">
          <div className="rise">
            <h1 className="font-display text-7xl font-black leading-[0.85] sm:text-9xl">
              Court<span className="text-ember">Vision</span>
            </h1>
            <p className="mt-4 font-body text-lg italic text-muted">
              Build the best eight-player lineup for your salary cap.
            </p>
          </div>
          <button
            onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
            aria-label="Switch color theme"
            className="shrink-0 border border-chalk/40 px-4 py-2 font-display text-sm uppercase tracking-widest transition hover:bg-chalk hover:text-ink"
          >
            {theme === "dark" ? "Light mode" : "Dark mode"}
          </button>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 space-y-8 px-6 py-10">
        {/* Controls: four numbered steps across the top */}
        <section className={`rise ${PANEL}`} style={{ "--delay": "80ms" }}>
          <div className="grid gap-8 md:grid-cols-2 xl:grid-cols-4">
            {/* Step 01: salary cap */}
            <div className="border-t-2 border-ember pt-5">
              <p className={STEP}>Step 01</p>
              <h3 className="mt-1 font-display text-2xl font-black uppercase">
                Salary cap
              </h3>
              <p className="mt-4 font-display text-5xl font-black leading-none">
                ${budget.toLocaleString()}
              </p>
              <input
                type="range"
                min="30000"
                max="70000"
                step="1000"
                value={budget}
                onChange={(e) => setBudget(Number(e.target.value))}
                className="mt-5 h-2 w-full cursor-pointer accent-ember"
              />
              <div className="mt-2 flex justify-between font-display text-xs uppercase tracking-widest text-muted">
                <span>$30k</span>
                <span>$70k</span>
              </div>
            </div>

            {/* Step 02: position minimums with plus and minus buttons */}
            <div className="border-t-2 border-ember pt-5">
              <p className={STEP}>Step 02</p>
              <h3 className="mt-1 font-display text-2xl font-black uppercase">
                Position minimums
              </h3>
              <div className="mt-4 flex items-center gap-3 text-sm text-muted">
                <div className="h-1.5 flex-1 bg-line">
                  <div
                    className="h-1.5 bg-ember"
                    style={{
                      width: `${Math.min(100, (totalRequired / ROSTER_SIZE) * 100)}%`,
                    }}
                  />
                </div>
                <span>
                  {totalRequired} of {ROSTER_SIZE}
                </span>
              </div>
              <ul className="mt-4 space-y-2">
                {POSITIONS.map((pos) => (
                  <li
                    key={pos}
                    className="flex items-center justify-between border border-line bg-ink px-3 py-2"
                  >
                    <span
                      className={`px-2 py-0.5 font-display text-sm font-bold uppercase tracking-wider ${POSITION_STYLES[pos]}`}
                    >
                      {pos}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        aria-label={`Fewer ${pos}`}
                        onClick={() =>
                          updateRequirement(pos, requirements[pos] - 1)
                        }
                        disabled={requirements[pos] === 0}
                        className="h-8 w-8 border border-line font-display text-lg text-chalk transition hover:border-ember disabled:opacity-30"
                      >
                        -
                      </button>
                      <span className="w-6 text-center font-display text-2xl font-black text-chalk">
                        {requirements[pos]}
                      </span>
                      <button
                        type="button"
                        aria-label={`More ${pos}`}
                        onClick={() =>
                          updateRequirement(pos, requirements[pos] + 1)
                        }
                        disabled={requirements[pos] === 3}
                        className="h-8 w-8 border border-line font-display text-lg text-chalk transition hover:border-ember disabled:opacity-30"
                      >
                        +
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </div>

            {/* Step 03: strategy */}
            <div className="border-t-2 border-ember pt-5">
              <p className={STEP}>Step 03</p>
              <h3 className="mt-1 font-display text-2xl font-black uppercase">
                Strategy
              </h3>
              <div className="mt-4">
                <label className={LABEL}>Risk style</label>
                <select
                  value={riskMode}
                  onChange={(e) => setRiskMode(e.target.value)}
                  className={CONTROL}
                >
                  <option value="balanced">Balanced</option>
                  <option value="safe">Safe</option>
                  <option value="upside">Upside</option>
                </select>
                <p className="mt-2 text-sm text-muted">
                  {
                    {
                      balanced: "Highest projected points.",
                      safe: "Favors consistent players.",
                      upside: "Favors boom-or-bust players.",
                    }[riskMode]
                  }
                </p>
              </div>
              <div className="mt-6">
                <label className={LABEL}>Max players per team</label>
                <select
                  value={maxPerTeam}
                  onChange={(e) => setMaxPerTeam(Number(e.target.value))}
                  className={CONTROL}
                >
                  <option value={0}>No limit</option>
                  {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Step 04: load and build */}
            <div className="flex flex-col border-t-2 border-ember pt-5">
              <p className={STEP}>Step 04</p>
              <h3 className="mt-1 font-display text-2xl font-black uppercase">
                Build
              </h3>
              <div className="mt-4 flex-1 space-y-3">
                <button
                  onClick={fetchPlayers}
                  disabled={playersLoading}
                  className="w-full border border-chalk py-3 font-display text-lg uppercase tracking-widest transition hover:bg-chalk hover:text-ink disabled:opacity-40"
                >
                  {playersLoading ? "Loading players..." : "Load NBA players"}
                </button>
                <button
                  onClick={handleOptimize}
                  disabled={
                    loading ||
                    players.length === 0 ||
                    totalRequired > ROSTER_SIZE
                  }
                  className="w-full bg-ember py-5 font-display text-2xl font-black uppercase tracking-wider text-ink transition hover:-translate-y-0.5 hover:shadow-[0_10px_30px_rgb(255_122_46/0.35)] disabled:bg-line disabled:text-muted disabled:shadow-none"
                >
                  {loading ? "Building lineup..." : "Build lineup"}
                </button>
              </div>
              <p className="mt-4 text-sm text-muted">
                {loading
                  ? "This can take up to a minute the first time, while the model trains."
                  : players.length === 0
                    ? "Load the players first, then build your lineup."
                    : "Set your rules, then build your lineup."}
              </p>
            </div>
          </div>
        </section>

        {players.length > 0 && (
          <div
            className="rise border-l-4 border-l-ember bg-panel px-5 py-3 font-body text-lg"
            style={{ "--delay": "0ms" }}
          >
            {players.length} NBA players loaded
          </div>
        )}

        {error && (
          <div className="border-l-4 border-red-500 bg-red-500/10 p-5">
            <p className="font-display text-lg uppercase tracking-wider text-red-400">
              Something needs attention
            </p>
            <p className="mt-1">{error}</p>
          </div>
        )}

        {!lineup && !error && (
          <div className="flex min-h-[320px] items-center justify-center border border-dashed border-line p-8 text-center">
            <div>
              <p className="font-display text-4xl font-black uppercase">
                Ready when you are
              </p>
              <p className="mt-3 text-muted">
                Load the players, set your rules, then build a lineup.
              </p>
            </div>
          </div>
        )}

        {lineup && (
          <section
            className={`rise border-l-8 border-l-ember ${PANEL}`}
            style={{ "--delay": "120ms" }}
          >
            <p className={STEP}>Result</p>
            <h2 className="mb-8 font-display text-5xl font-black uppercase">
              Your lineup
            </h2>

            {lineup.status === "error" ? (
              <div className="border-l-4 border-red-500 bg-red-500/10 p-5">
                <p className="font-bold">{stripEmoji(lineup.message)}</p>
              </div>
            ) : lineup.lineup && lineup.lineup.length > 0 ? (
              <div className="space-y-10">
                {/* Court view */}
                <CourtView players={lineup.lineup} notes={notes} />

                {/* Lineup table */}
                <div className="overflow-x-auto border border-line">
                  <table className="w-full text-sm">
                    <thead
                      className="font-display text-sm uppercase tracking-widest"
                      style={{
                        backgroundColor: "rgb(var(--ink))",
                        color: "rgb(var(--muted))",
                      }}
                    >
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
                          className="border-t border-line transition hover:bg-ink/60"
                        >
                          <td className="px-4 py-3 text-lg text-chalk">
                            {player.name}
                            {player.features && (
                              <span className="block text-xs text-muted">
                                Form {player.features.form} · Season{" "}
                                {player.features.seasonAvg} ·{" "}
                                {player.features.minutes} min
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`px-2 py-1 font-display text-sm font-bold uppercase tracking-wider ${POSITION_STYLES[player.position] || "bg-line text-chalk"}`}
                            >
                              {player.position}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-muted">
                            {player.team}
                          </td>
                          <td className="px-4 py-3 text-right">
                            ${player.salary.toLocaleString()}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <span className="font-display text-2xl font-black text-chalk">
                              {player.predicted_pts
                                ? player.predicted_pts.toFixed(1)
                                : player.projectedPoints.toFixed(1)}
                            </span>
                            {player.floor != null && player.ceiling != null && (
                              <span className="block text-xs text-muted">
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

                <p className="-mt-6 text-sm text-muted">
                  Range shows the low and high end of each player's last 20
                  games (average plus or minus 1.45 standard deviations). A
                  bigger number means a less consistent player.
                </p>

                {/* Summary stats: scoreboard tiles */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div className={STAT_BOX}>
                    <p className={STAT_LABEL}>Total salary</p>
                    <p className={`${STAT_VALUE} text-chalk`}>
                      ${lineup.totalSalary.toLocaleString()}
                    </p>
                  </div>
                  <div className={STAT_BOX}>
                    <p className={STAT_LABEL}>Remaining budget</p>
                    <p className={`${STAT_VALUE} text-chalk`}>
                      ${lineup.remainingBudget.toLocaleString()}
                    </p>
                  </div>
                  <div className={STAT_BOX}>
                    <p className={STAT_LABEL}>Projected points</p>
                    <p className={`${STAT_VALUE} text-ember`}>
                      <CountUp value={lineup.projectedPoints} />
                    </p>
                  </div>
                </div>

                {lineup.featureImportance &&
                  Object.keys(lineup.featureImportance).length > 0 && (
                    <div className={STAT_BOX}>
                      <p className={STAT_LABEL}>
                        What the model relies on most
                      </p>
                      <div className="mt-4 space-y-3">
                        {Object.entries(lineup.featureImportance)
                          .sort((a, b) => b[1] - a[1])
                          .map(([name, value]) => (
                            <div
                              key={name}
                              className="flex items-center gap-3 text-sm"
                            >
                              <span className="w-52 text-chalk">
                                {FEATURE_LABELS[name] || name}
                              </span>
                              <div className="h-2 flex-1 bg-line">
                                <div
                                  className="h-2 bg-ember"
                                  style={{
                                    width: `${Math.round(value * 100)}%`,
                                  }}
                                />
                              </div>
                              <span className="w-12 text-right font-display text-lg text-muted">
                                {Math.round(value * 100)}%
                              </span>
                            </div>
                          ))}
                      </div>
                      <p className="mt-4 text-sm text-muted">
                        These are overall weights across all players, not a
                        breakdown for each pick.
                      </p>
                    </div>
                  )}

                {lineup.simulation && (
                  <div className={STAT_BOX}>
                    <p className={STAT_LABEL}>
                      Lineup simulation (5,000 imagined nights)
                    </p>
                    <div className="mb-6 mt-4 grid grid-cols-1 gap-6 sm:grid-cols-4">
                      <div>
                        <p className={STAT_LABEL}>Average</p>
                        <p className={`${STAT_VALUE} text-chalk`}>
                          {lineup.simulation.mean}
                        </p>
                      </div>
                      <div>
                        <p className={STAT_LABEL}>Floor (10% of nights)</p>
                        <p className={`${STAT_VALUE} text-chalk`}>
                          {lineup.simulation.floor}
                        </p>
                      </div>
                      <div>
                        <p className={STAT_LABEL}>Ceiling (10% of nights)</p>
                        <p className={`${STAT_VALUE} text-chalk`}>
                          {lineup.simulation.ceiling}
                        </p>
                      </div>
                      <div>
                        <p className={STAT_LABEL}>
                          Chance to reach {lineup.simulation.threshold}
                        </p>
                        <p className={`${STAT_VALUE} text-ember`}>
                          {Math.round(lineup.simulation.probAbove * 100)}%
                        </p>
                      </div>
                    </div>
                    <label className="flex items-center gap-3 text-muted">
                      Target score
                      <input
                        type="number"
                        value={threshold}
                        onChange={(e) => setThreshold(e.target.value)}
                        placeholder="Projected total"
                        className={`w-40 ${CONTROL}`}
                      />
                    </label>
                    <p className="mt-2 text-sm text-muted">
                      Leave blank to use the projected total. After changing it,
                      click Build lineup to update the chance.
                    </p>
                  </div>
                )}

                {/* Charts */}
                <RangeChart players={lineup.lineup} />
                <SalaryChart players={lineup.lineup} budget={budget} />

                <p className="text-center text-sm italic text-muted">
                  {stripEmoji(lineup.message)}
                </p>
              </div>
            ) : (
              <p className="text-center italic text-muted">
                {lineup.message || "Initializing optimizer..."}
              </p>
            )}
          </section>
        )}
      </main>

      <Footer />
    </div>
  );
}

export default App;
