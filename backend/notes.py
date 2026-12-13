"""Player notes built from our own data: the injury report and game logs.
Every sentence uses real numbers from those files. Nothing is guessed."""

import json
import os
import sys

import pandas as pd

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
GAME_LOG_FILE = os.path.join(BASE_DIR, "data", "game_logs.csv")
INJURY_FILE = os.path.join(BASE_DIR, "data", "injuries.json")

_logs = None


def load_logs():
    global _logs
    if _logs is None:
        df = pd.read_csv(GAME_LOG_FILE)
        df["GAME_DATE"] = pd.to_datetime(df["GAME_DATE"], errors="coerce")
        _logs = df.dropna(subset=["GAME_DATE"]).sort_values("GAME_DATE")
    return _logs


def load_injuries():
    if not os.path.exists(INJURY_FILE):
        return {}
    with open(INJURY_FILE) as f:
        return json.load(f).get("players", {})


def build_facts(name):
    """Collects only the facts we have. Missing values stay None."""
    rows = load_logs()
    rows = rows[rows["PLAYER_NAME"] == name]

    recent_avg = None
    season_avg = None
    if not rows.empty:
        recent_avg = round(float(rows["PTS"].tail(10).mean()), 1)
        latest_season = rows["SEASON_YEAR"].iloc[-1]
        season_rows = rows[rows["SEASON_YEAR"] == latest_season]
        season_avg = round(float(season_rows["PTS"].mean()), 1)

    return {
        "name": name,
        "injury_status": load_injuries().get(name),
        "recent_games": min(10, len(rows)),
        "recent_avg": recent_avg,
        "season_avg": season_avg,
    }


def get_note(name):
    facts = build_facts(name)
    status = facts["injury_status"]
    recent = facts["recent_avg"]
    season = facts["season_avg"]

    if status:
        text = f"{name} is listed as {status}."
    else:
        text = f"{name} has no injury listing."

    if recent is None or season is None:
        return text + " Not enough recent games to compare."

    diff = recent - season
    if diff >= 3:
        trend = f"running {diff:.1f} points above their season average"
    elif diff <= -3:
        trend = f"running {abs(diff):.1f} points below their season average"
    else:
        trend = "playing close to their season average"

    return text + (
        f" Over their last {facts['recent_games']} games they average "
        f"{recent:.1f} points, {trend}."
    )


if __name__ == "__main__":
    names = sys.argv[1:]
    print(json.dumps({name: get_note(name) for name in names}))