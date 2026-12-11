import { useState } from "react";

// Player photo from NBA.com, with initials shown if the photo can't load
function PlayerHeadshot({ playerId, name, className = "" }) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    const initials = name
      .split(" ")
      .filter(Boolean)
      .map((word) => word[0])
      .slice(0, 2)
      .join("")
      .toUpperCase();
    return (
      <div
        className={`flex items-center justify-center rounded-full bg-slate-200 text-slate-600 font-bold dark:bg-slate-700 dark:text-slate-200 ${className}`}
      >
        {initials}
      </div>
    );
  }

  return (
    <img
      src={`https://cdn.nba.com/headshots/nba/latest/1040x760/${playerId}.png`}
      alt={name}
      loading="lazy"
      onError={() => setFailed(true)}
      className={`rounded-full object-cover bg-slate-200 dark:bg-slate-700 ${className}`}
    />
  );
}

export default PlayerHeadshot;
