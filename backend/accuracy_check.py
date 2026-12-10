"""
Accuracy check (T015).

Compares a simple baseline (each player's season average so far) against the
model's error on the same kind of test split: the last 20% of games by date.

Run from the backend folder:
    python3 accuracy_check.py
"""
from pathlib import Path

import pandas as pd

LOG_PATH = Path(__file__).parent / "data" / "game_logs.csv"
TRAIN_SHARE = 0.8  # same 80/20 split by date that the model uses

df = pd.read_csv(LOG_PATH)
df["GAME_DATE"] = pd.to_datetime(df["GAME_DATE"])
df = df.sort_values(["GAME_DATE", "PLAYER_ID"]).reset_index(drop=True)

# Season average of PRIOR games only. shift(1) stops the model from
# "seeing" the game it is predicting.
df["season_avg"] = (
    df.groupby("PLAYER_ID")["NBA_FANTASY_PTS"]
    .transform(lambda s: s.shift(1).expanding().mean())
)
df = df.dropna(subset=["season_avg"])

cutoff = int(len(df) * TRAIN_SHARE)
test = df.iloc[cutoff:]

baseline_mae = (test["NBA_FANTASY_PTS"] - test["season_avg"]).abs().mean()

print(f"Test games: {len(test)}")
print(f"Season-average baseline MAE: {baseline_mae:.2f} fantasy pts")
print("Model Test MAE: see the message in the app (8.5 on the last run).")
print("The model only helps if its MAE is lower than the baseline.")
