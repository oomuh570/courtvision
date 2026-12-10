"""
Checks whether the floor-to-ceiling ranges are honest (T055).

For each game in the test period (the last 20% of games by date), the range is built
only from that player's previous games. If the ranges are right, about 80% of actual
scores should land inside them (the middle 80%).

Compares:
  - percentile ranges from the last 10 games
  - percentile ranges from the last 20 games
  - average plus or minus 1.45 standard deviations from the last 20 games
    (a wider cutoff than the 1.28 bell-curve value, to match the real spread)

Run from the backend folder:
    python3 check_range_calibration.py
"""
from pathlib import Path

import pandas as pd

LOG_PATH = Path(__file__).parent / "data" / "game_logs.csv"
TRAIN_SHARE = 0.8
TARGET = 0.80
Z_80 = 1.45

logs = pd.read_csv(LOG_PATH)
logs["GAME_DATE"] = pd.to_datetime(logs["GAME_DATE"])
logs = logs.sort_values(["PLAYER_ID", "GAME_DATE"]).reset_index(drop=True)
pts = logs.groupby("PLAYER_ID")["NBA_FANTASY_PTS"]


def report(label, data, floor_col, ceiling_col, avg_col):
    dates = data["GAME_DATE"].sort_values().reset_index(drop=True)
    cutoff = dates.iloc[int(len(dates) * TRAIN_SHARE)]
    test = data[data["GAME_DATE"] > cutoff]

    actual = test["NBA_FANTASY_PTS"]
    inside = (actual >= test[floor_col]) & (actual <= test[ceiling_col])
    coverage = inside.mean()
    average_error = (actual - test[avg_col]).abs().mean()

    print(f"--- {label} ---")
    print(f"Test games: {len(test)}")
    print(f"Share of actual scores inside the range: {coverage:.1%} (target {TARGET:.0%})")
    print(f"Average error of the recent average: {average_error:.2f} fantasy pts")
    if coverage < TARGET - 0.05:
        print("Ranges are too narrow.")
    elif coverage > TARGET + 0.05:
        print("Ranges are too wide.")
    else:
        print("Ranges are about right.")
    print()


for window in (10, 20):
    data = logs.copy()
    data["floor"] = pts.transform(
        lambda s: s.shift(1).rolling(window, min_periods=window // 2).quantile(0.10))
    data["ceiling"] = pts.transform(
        lambda s: s.shift(1).rolling(window, min_periods=window // 2).quantile(0.90))
    data["recent_avg"] = pts.transform(
        lambda s: s.shift(1).rolling(window, min_periods=window // 2).mean())
    data = data.dropna(subset=["floor", "ceiling", "recent_avg"])
    report(f"Percentiles, last {window} games", data, "floor", "ceiling", "recent_avg")

# Average plus or minus 1.28 standard deviations, last 20 games
data = logs.copy()
data["recent_avg"] = pts.transform(lambda s: s.shift(1).rolling(20, min_periods=10).mean())
data["recent_std"] = pts.transform(lambda s: s.shift(1).rolling(20, min_periods=10).std())
data["floor"] = data["recent_avg"] - Z_80 * data["recent_std"]
data["ceiling"] = data["recent_avg"] + Z_80 * data["recent_std"]
data = data.dropna(subset=["floor", "ceiling", "recent_avg"])
report("Average plus or minus 1.45 std dev, last 20 games", data, "floor", "ceiling", "recent_avg")