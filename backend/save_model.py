"""
Trains the model once and saves it to data/model.joblib.
Run this again whenever game_logs.csv changes or the features in ml_service.py change.
"""
import json
import os

import joblib
import pandas as pd

from ml_service import GAME_LOG_FILE, MODEL_FILE, MODEL_INFO_FILE, train_model


def main():
    if not os.path.exists(GAME_LOG_FILE):
        raise SystemExit(f"Missing {GAME_LOG_FILE}. Run download_game_logs.py first.")

    logs = pd.read_csv(GAME_LOG_FILE)
    logs["GAME_DATE"] = pd.to_datetime(logs["GAME_DATE"])

    print("Training (this can take a minute)...")
    model, mae, n_rows = train_model(logs)

    os.makedirs(os.path.dirname(MODEL_FILE), exist_ok=True)
    joblib.dump(model, MODEL_FILE)
    with open(MODEL_INFO_FILE, "w") as f:
        json.dump({"mae": float(mae) if mae is not None else None, "n_rows": int(n_rows)}, f, indent=2)

    print(f"Saved {MODEL_FILE}")
    print(f"Rows: {n_rows}, test MAE: {mae}")


if __name__ == "__main__":
    main()