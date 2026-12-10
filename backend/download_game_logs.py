"""
Download real NBA game logs for one season from NBA.com via nba_api.
Saves to backend/data/game_logs.csv. Run once per season.

Usage (from the backend folder):
    python3 download_game_logs.py
"""
import os
import sys

from nba_api.stats.endpoints import playergamelogs

SEASON = "2025-26"
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
OUT_DIR = os.path.join(BASE_DIR, "data")
OUT_FILE = os.path.join(OUT_DIR, "game_logs.csv")

# Only the columns the model needs
KEEP_COLUMNS = [
    "SEASON_YEAR", "PLAYER_ID", "PLAYER_NAME", "TEAM_ABBREVIATION",
    "GAME_ID", "GAME_DATE", "MATCHUP", "WL", "MIN",
    "FGM", "FGA", "FG3M", "FG3A", "FTM", "FTA",
    "OREB", "DREB", "REB", "AST", "TOV", "STL", "BLK", "PF",
    "PTS", "PLUS_MINUS", "NBA_FANTASY_PTS",
]


def log(msg):
    print(msg, file=sys.stderr)


def main():
    log(f"Downloading {SEASON} regular season game logs from NBA.com (may take 30 seconds)...")
    try:
        df = playergamelogs.PlayerGameLogs(
            season_nullable=SEASON, timeout=90
        ).get_data_frames()[0]
    except Exception as e:
        log(f"❌ Download failed: {e}")
        sys.exit(1)

    missing = [c for c in KEEP_COLUMNS if c not in df.columns]
    if missing:
        log(f"❌ NBA.com response is missing columns: {missing}")
        sys.exit(1)

    df = df[KEEP_COLUMNS]
    os.makedirs(OUT_DIR, exist_ok=True)
    df.to_csv(OUT_FILE, index=False)

    log(f"✅ Saved {len(df)} game rows for {df['PLAYER_ID'].nunique()} players to {OUT_FILE}")


if __name__ == "__main__":
    main()