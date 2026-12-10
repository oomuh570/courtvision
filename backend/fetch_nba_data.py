"""
Fetch current NBA players (name, team, position) from NBA.com via nba_api.

NOTE: salary and projectedPoints are PLACEHOLDERS. nba_api does not provide
fantasy salaries, so they are generated from a seeded random generator
(stable per player). Replace them when a real salary source is added.
Logs go to stderr so the JSON line on stdout stays easy for Node to parse.
"""
import json
import random
import sys
from datetime import date

from nba_api.stats.endpoints import commonallplayers, playerindex

# NBA.com position labels -> the five positions the optimizer uses
POSITION_MAP = {
    # Short codes NBA.com actually returns
    "G": "PG",
    "G-F": "SG",
    "F-G": "SG",
    "F": "SF",
    "F-C": "PF",
    "C-F": "PF",
    "C": "C",
    # Long-form labels, in case the endpoint changes
    "Guard": "PG",
    "Guard-Forward": "SG",
    "Forward-Guard": "SG",
    "Forward": "SF",
    "Forward-Center": "PF",
    "Center-Forward": "PF",
    "Center": "C",
}
DEFAULT_POSITION = "SF"


def log(msg):
    print(msg, file=sys.stderr)


def current_season():
    """NBA season string, e.g. '2026-27' for dates from October 2026 onward."""
    today = date.today()
    start = today.year if today.month >= 10 else today.year - 1
    return f"{start}-{str(start + 1)[-2:]}"


def load_positions():
    """Map player ID -> position. Returns {} if the endpoint fails."""
    try:
        result = playerindex.PlayerIndex(season=current_season(), timeout=30).get_dict()["resultSets"][0]
        h = {name: i for i, name in enumerate(result["headers"])}
        # NBA.com uses PERSON_ID here (not PLAYER_ID)
        id_col = "PERSON_ID" if "PERSON_ID" in h else "PLAYER_ID"
        positions = {}
        for row in result["rowSet"]:
            raw = row[h["POSITION"]] or ""
            positions[row[h[id_col]]] = POSITION_MAP.get(raw, DEFAULT_POSITION)
        log(f"Position labels seen: {sorted({row[h['POSITION']] or '' for row in result['rowSet']})}")
        return positions
    except Exception as e:
        log(f"⚠️ Could not load positions, using {DEFAULT_POSITION} for everyone: {e}")
        return {}


def get_nba_players():
    try:
        log("🏀 Fetching current NBA players from NBA.com...")
        roster = commonallplayers.CommonAllPlayers(is_only_current_season=1, timeout=30).get_dict()["resultSets"][0]
        h = {name: i for i, name in enumerate(roster["headers"])}
        positions = load_positions()

        players = []
        for row in roster["rowSet"]:
            # Keep active players who have a current team
            if row[h["ROSTERSTATUS"]] != 1 or not row[h["TEAM_ABBREVIATION"]]:
                continue

            pid = row[h["PERSON_ID"]]
            rng = random.Random(pid)  # stable placeholder values per player
            players.append({
                "id": pid,
                "name": row[h["DISPLAY_FIRST_LAST"]],
                "position": positions.get(pid, DEFAULT_POSITION),
                "team": row[h["TEAM_ABBREVIATION"]],
                "salary": rng.randint(30, 120) * 100,              # placeholder $3,000-$12,000
                "projectedPoints": round(rng.uniform(20, 55), 1),  # placeholder
            })

        players.sort(key=lambda p: p["name"])
        counts = {pos: sum(1 for p in players if p["position"] == pos) for pos in POSITION_MAP.values()}
        log(f"✅ Fetched {len(players)} active players. Position counts: {counts}")
        return players

    except Exception as e:
        log(f"❌ Error fetching players from NBA.com: {e}")
        return []


if __name__ == "__main__":
    print(json.dumps(get_nba_players()))