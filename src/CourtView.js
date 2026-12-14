import "./animations.css";
import PlayerHeadshot from "./PlayerHeadshot";
import TeamLogo from "./TeamLogo";

// Theme-independent chips so positions stay readable in both palettes
const POSITION_STYLES = {
  PG: "bg-cyan-400 text-slate-900",
  SG: "bg-amber-400 text-slate-900",
  SF: "bg-lime-400 text-slate-900",
  PF: "bg-pink-400 text-slate-900",
  C: "bg-red-400 text-slate-900",
};

// Painted court markings. Each line is a positioned box, so the court scales with the page.
function CourtLines() {
  const line = "pointer-events-none absolute border-cream/70";
  return (
    <>
      {/* Sidelines and baselines */}
      <div className={`${line} inset-3 border-2 rounded-sm`} />
      {/* Half-court line */}
      <div className={`${line} left-1/2 top-3 bottom-3 border-l-2`} />
      {/* Center circle */}
      <div
        className={`${line} left-1/2 top-1/2 h-24 w-24 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 sm:h-32 sm:w-32`}
      />
      {/* Paint (key) at each end */}
      <div
        className={`${line} left-3 top-1/2 h-[46%] w-[16%] -translate-y-1/2 border-2`}
      />
      <div
        className={`${line} right-3 top-1/2 h-[46%] w-[16%] -translate-y-1/2 border-2`}
      />
      {/* Three-point arcs at each end */}
      <div
        className={`${line} left-3 top-1/2 h-[80%] w-[30%] -translate-y-1/2 rounded-r-full border-2 border-l-0`}
      />
      <div
        className={`${line} right-3 top-1/2 h-[80%] w-[30%] -translate-y-1/2 rounded-l-full border-2 border-r-0`}
      />
    </>
  );
}

// Basketball court: hardwood floor, painted lines, and one card per player
function CourtView({ players, notes = {} }) {
  return (
    <div
      className="relative overflow-hidden rounded-sm border-2 border-line p-4 sm:p-10"
      style={{
        background:
          "linear-gradient(180deg, rgb(var(--court) / 0.85), rgb(var(--court) / 0.55)), repeating-linear-gradient(90deg, rgb(0 0 0 / 0.06) 0 2px, transparent 2px 64px)",
      }}
    >
      <CourtLines />

      {/* Player cards sit on the floor, fading in one after another */}
      <div className="relative grid grid-cols-2 gap-4 sm:grid-cols-4">
        {players.map((player, idx) => {
          const points = player.predicted_pts ?? player.projectedPoints;
          return (
            <div
              key={player.id}
              className="cv-card group border border-line bg-panel/95 p-4 text-center shadow-[0_12px_30px_rgb(0_0_0/0.35)] transition duration-300 hover:-translate-y-1 hover:-rotate-1 hover:border-ember"
              style={{ animationDelay: `${idx * 120}ms` }}
            >
              <PlayerHeadshot
                playerId={player.id}
                name={player.name}
                className="mx-auto h-16 w-16 mb-3"
              />
              <span
                className={`inline-block px-2 py-0.5 font-display text-sm font-bold uppercase tracking-wider ${POSITION_STYLES[player.position] || "bg-line text-chalk"}`}
              >
                {player.position}
              </span>
              <p className="mt-2 text-base font-semibold text-chalk truncate">
                {player.name}
              </p>
              <div className="flex items-center justify-center gap-1 text-xs text-muted">
                <TeamLogo team={player.team} />
                <span>· ${player.salary.toLocaleString()}</span>
              </div>
              <p className="mt-3 font-display text-5xl font-black leading-none text-ember">
                {points != null ? points.toFixed(1) : "–"}
              </p>
              <p className="mt-1 text-xs uppercase tracking-[0.2em] text-muted">
                proj. pts
              </p>
              {notes[player.name] && (
                <p className="mt-3 text-left text-sm text-muted">
                  {notes[player.name]}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default CourtView;
