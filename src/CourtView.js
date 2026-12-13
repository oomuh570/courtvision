import "./animations.css";
import PlayerHeadshot from "./PlayerHeadshot";
import TeamLogo from "./TeamLogo";

// Court-style view: one card per player, laid out on a court background
const POSITION_STYLES = {
  PG: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
  SG: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200",
  SF: "bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200",
  PF: "bg-violet-100 text-violet-800 dark:bg-violet-900 dark:text-violet-200",
  C: "bg-rose-100 text-rose-800 dark:bg-rose-900 dark:text-rose-200",
};

function CourtView({ players, notes = {} }) {
  return (
    <div className="relative rounded-xl overflow-hidden border-4 border-amber-700/60 bg-gradient-to-b from-amber-200 to-amber-300 p-6 dark:from-amber-900 dark:to-amber-950">
      {/* Court lines */}
      <div className="pointer-events-none absolute inset-4 border-2 border-white/70 rounded-lg" />
      <div className="pointer-events-none absolute left-1/2 top-4 bottom-4 border-l-2 border-white/70" />
      <div className="pointer-events-none absolute left-1/2 top-1/2 h-24 w-24 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white/70" />

      {/* Player cards, fading in one after another */}
      <div className="relative grid grid-cols-2 sm:grid-cols-4 gap-4">
        {players.map((player, idx) => {
          const points = player.predicted_pts ?? player.projectedPoints;
          return (
            <div
              key={player.id}
              className="cv-card bg-white/95 dark:bg-slate-900/95 rounded-lg shadow p-3 text-center"
              style={{ animationDelay: `${idx * 120}ms` }}
            >
              <PlayerHeadshot
                playerId={player.id}
                name={player.name}
                className="mx-auto h-16 w-16 mb-2"
              />
              <span
                className={`inline-block px-2 py-0.5 rounded text-xs font-bold ${POSITION_STYLES[player.position] || "bg-slate-100 text-slate-700"}`}
              >
                {player.position}
              </span>
              <p className="mt-2 font-semibold text-sm text-slate-900 dark:text-slate-100 truncate">
                {player.name}
              </p>
              <div className="flex items-center justify-center gap-1 text-xs text-slate-500 dark:text-slate-400">
                <TeamLogo team={player.team} />
                <span>· ${player.salary.toLocaleString()}</span>
              </div>
              <p className="mt-2 text-2xl font-bold text-violet-600 dark:text-violet-400">
                {points != null ? points.toFixed(1) : "–"}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                proj. pts
              </p>
              {notes[player.name] && (
                <p className="mt-2 text-xs text-left text-slate-600 dark:text-slate-300">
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
