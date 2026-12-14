"""
CourtVision ML service.

Input (sys.argv[1], JSON): {"players": [...], "budget": int, "requirements": {"PG": 1, ...}}
Output (stdout, JSON only): lineup, totals, and a message.

Training data: backend/data/game_logs.csv (real NBA game logs from download_game_logs.py).
If that file is missing, the placeholder projectedPoints from the player list are used.
Scoring: NBA's own NBA_FANTASY_PTS column, which uses NBA's official fantasy formula.
Injuries: players listed as Out or Doubtful in the latest NBA injury report are excluded.
"""
import json
import os
import sys

import numpy as np
import joblib
import pandas as pd
from scipy.optimize import Bounds, LinearConstraint, milp
from sklearn.ensemble import RandomForestRegressor
from sklearn.metrics import mean_absolute_error
from storage import ensure_game_logs

try:
    from fetch_latest_report import fetch_latest_report, load_injuries
except ImportError as import_error:
    # If the PDF reader isn't installed, the optimizer still works without injury data
    fetch_latest_report = None
    load_injuries = None
    INJURY_IMPORT_ERROR = str(import_error)
else:
    INJURY_IMPORT_ERROR = None

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
GAME_LOG_FILE = os.path.join(BASE_DIR, "data", "game_logs.csv")
MODEL_FILE = os.path.join(BASE_DIR, "data", "model.joblib")
MODEL_INFO_FILE = os.path.join(BASE_DIR, "data", "model_info.json")
ROSTER_SIZE = 8
RANGE_GAMES = 20  # how many recent games feed the floor, ceiling, and simulation
RANGE_Z = 1.45    # floor and ceiling are the average plus or minus this many std devs
RISK_WEIGHT = 0.5  # how much the spread shifts a score in safe or upside mode
FEATURES = ["form5", "season_avg", "min_avg", "home"]
EXCLUDED_STATUSES = ("Out", "Doubtful")


def log(msg):
    # stderr only, so stdout stays pure JSON for Node
    print(msg, file=sys.stderr)


def normalize_name(name):
    """Makes names comparable: lowercase, no periods, single spaces."""
    return " ".join(name.replace(".", "").lower().split())


def apply_injuries(players):
    """Removes Out and Doubtful players. Returns (remaining players, excluded names)."""
    if load_injuries is None:
        log(f"Injury data unavailable: {INJURY_IMPORT_ERROR}")
        return players, []

    try:
        fetch_latest_report()
    except Exception as error:  # a failed download should not stop the lineup
        log(f"Could not refresh injury report: {error}")

    injuries = load_injuries()
    out_names = {
        normalize_name(name)
        for name, status in injuries.items()
        if status in EXCLUDED_STATUSES
    }
    remaining, excluded = [], []
    for p in players:
        if normalize_name(p["name"]) in out_names:
            excluded.append(p["name"])
        else:
            remaining.append(p)
    return remaining, excluded


def build_features(logs):
    """Add pre-game features. Each row only uses games played BEFORE it (no leakage)."""
    logs = logs.sort_values(["PLAYER_ID", "GAME_DATE"]).copy()
    logs["home"] = logs["MATCHUP"].str.contains(" vs. ", regex=False).astype(int)

    prev_pts = logs.groupby("PLAYER_ID")["NBA_FANTASY_PTS"].shift(1)
    prev_min = logs.groupby("PLAYER_ID")["MIN"].shift(1)
    ids = logs["PLAYER_ID"]

    logs["form5"] = prev_pts.groupby(ids).transform(lambda s: s.rolling(5, min_periods=1).mean())
    logs["season_avg"] = prev_pts.groupby(ids).transform(lambda s: s.expanding().mean())
    logs["min_avg"] = prev_min.groupby(ids).transform(lambda s: s.rolling(5, min_periods=1).mean())
    return logs.dropna(subset=FEATURES + ["NBA_FANTASY_PTS"])


def train_model(logs):
    """Train on the first 80% of games by date, test on the last 20%, then refit on everything."""
    data = build_features(logs)
    dates = data["GAME_DATE"].sort_values().reset_index(drop=True)
    cutoff = dates.iloc[int(len(dates) * 0.8)]
    train = data[data["GAME_DATE"] <= cutoff]
    test = data[data["GAME_DATE"] > cutoff]

    def new_model():
        return RandomForestRegressor(n_estimators=100, min_samples_leaf=5, random_state=42, n_jobs=-1)

    mae = None
    if len(test) > 0:
        evaluator = new_model()
        evaluator.fit(train[FEATURES], train["NBA_FANTASY_PTS"])
        mae = mean_absolute_error(test["NBA_FANTASY_PTS"], evaluator.predict(test[FEATURES]))

    model = new_model()
    model.fit(data[FEATURES], data["NBA_FANTASY_PTS"])
    return model, mae, len(data)


def player_features(player_logs):
    """Features for a player's NEXT game, built from their most recent games."""
    games = player_logs.sort_values("GAME_DATE")
    return {
        "form5": games["NBA_FANTASY_PTS"].tail(5).mean(),
        "season_avg": games["NBA_FANTASY_PTS"].mean(),
        "min_avg": games["MIN"].tail(5).mean(),
        "home": 0.5,  # next game's location is unknown, so use a neutral value
    }


def recent_range(player_logs):
    """Floor and ceiling: average plus or minus RANGE_Z std devs of the recent games."""
    games = player_logs.sort_values("GAME_DATE")["NBA_FANTASY_PTS"].tail(RANGE_GAMES).dropna()
    if len(games) < 5:
        return None, None
    mean, std = games.mean(), games.std()
    return safe_round(mean - RANGE_Z * std), safe_round(mean + RANGE_Z * std)


def recent_spread(player_logs):
    """How much a player's scoring has swung: standard deviation of their last 10 games."""
    games = player_logs.sort_values("GAME_DATE")["NBA_FANTASY_PTS"].tail(10)
    if len(games) < 2:
        return None
    return float(games.std())


def predict_points(players, logs, model=None):
    """Projection: average of the last 5 games and the season average. Beats the random forest on test games."""
    by_player = {pid: group for pid, group in logs.groupby("PLAYER_ID")}
    predictions = {}
    for p in players:
        games = by_player.get(p["id"])
        if games is not None and len(games) > 0:
            f = player_features(games)
            value = (f["form5"] + f["season_avg"]) / 2
            if pd.isna(value):
                value = float(p.get("projectedPoints", 0))
            predictions[p["id"]] = float(value)
        else:
            # No game history (rookie or no logs): fall back to the placeholder
            predictions[p["id"]] = float(p.get("projectedPoints", 0))
    return predictions


def player_spreads(players, logs):
    """Spread for each player, or None when there isn't enough game history."""
    by_player = {pid: group for pid, group in logs.groupby("PLAYER_ID")}
    spreads = {}
    for p in players:
        games = by_player.get(p["id"])
        spreads[p["id"]] = recent_spread(games) if games is not None else None
    return spreads


def player_ranges(players, logs):
    """(floor, ceiling) for each player, or (None, None) when there aren't enough games."""
    by_player = {pid: group for pid, group in logs.groupby("PLAYER_ID")}
    ranges = {}
    for p in players:
        games = by_player.get(p["id"])
        ranges[p["id"]] = recent_range(games) if games is not None else (None, None)
    return ranges


def optimize_lineup(players, budget, predictions, requirements=None, max_per_team=None):
    """
    Pick ROSTER_SIZE players that maximize predicted points, within budget,
    with at least the required number of players at each position.
    Returns the chosen players, or None if no lineup satisfies the rules.
    """
    n = len(players)
    # milp minimizes, so negate points to maximize them
    c = -np.array([predictions[p["id"]] for p in players], dtype=float)

    rows, lower, upper = [], [], []
    # Salary cap
    rows.append([p["salary"] for p in players])
    lower.append(0)
    upper.append(budget)
    # Exactly ROSTER_SIZE players
    rows.append([1] * n)
    lower.append(ROSTER_SIZE)
    upper.append(ROSTER_SIZE)
    # Minimum players per position
    for pos, minimum in (requirements or {}).items():
        if minimum > 0:
            rows.append([1 if p["position"] == pos else 0 for p in players])
            lower.append(minimum)
            upper.append(np.inf)

    # At most max_per_team players from any one team (team stacking limit)
    if max_per_team:
        for team in sorted({p["team"] for p in players}):
            rows.append([1 if p["team"] == team else 0 for p in players])
            lower.append(0)
            upper.append(max_per_team)

    result = milp(
        c=c,
        integrality=np.ones(n),
        bounds=Bounds(0, 1),
        constraints=LinearConstraint(np.array(rows, dtype=float), lower, upper),
    )
    if not result.success:
        return None
    return [players[i] for i in range(n) if result.x[i] > 0.5]


def safe_round(value):
    """Rounds a number for display; returns None for missing values so the JSON stays valid."""
    return None if pd.isna(value) else round(float(value), 1)


def player_feature_values(players, logs):
    """The inputs the model used for each player's next game, for display."""
    by_player = {pid: group for pid, group in logs.groupby("PLAYER_ID")}
    values = {}
    for p in players:
        games = by_player.get(p["id"])
        if games is not None and len(games) > 0:
            f = player_features(games)
            values[p["id"]] = {
                "form": safe_round(f["form5"]),
                "seasonAvg": safe_round(f["season_avg"]),
                "minutes": safe_round(f["min_avg"]),
            }
    return values


def load_or_train(logs):
    """Loads the saved model from save_model.py. Trains a new one if it's missing or unreadable."""
    if os.path.exists(MODEL_FILE) and os.path.exists(MODEL_INFO_FILE):
        try:
            model = joblib.load(MODEL_FILE)
            with open(MODEL_INFO_FILE) as f:
                info = json.load(f)
            log("Loaded saved model")
            return model, info["mae"], info["n_rows"]
        except Exception as error:
            log(f"Could not load saved model, training instead: {error}")
    return train_model(logs)


def simulate_lineup(chosen, samples, predictions, spreads, projected_total, threshold=None, n=5000):
    """
    Simulates n possible nights for a lineup. Each player's score is drawn from their
    last 10 games (or a normal curve if they have too few games). Players are treated as
    independent, which ignores any link between teammates' scores.
    """
    rng = np.random.default_rng(42)
    totals = np.zeros(n)
    for p in chosen:
        pid = p["id"]
        pool = samples.get(pid)
        if pool is not None and len(pool) >= 5:
            # Same spread as the floor and ceiling. 1.28 std devs is the 10th to 90th percentile
            # of a normal curve, so scale the std dev to match RANGE_Z
            draws = rng.normal(pool.mean(), pool.std() * (RANGE_Z / 1.28), size=n)
        else:
            draws = rng.normal(predictions[pid], spreads.get(pid) or 5.0, size=n)
        totals += draws

    if threshold is None:
        threshold = projected_total  # default: chance of beating the projection
    floor_, ceiling_ = np.percentile(totals, [10, 90])
    return {
        "mean": round(float(totals.mean()), 1),
        "floor": round(float(floor_), 1),
        "ceiling": round(float(ceiling_), 1),
        "threshold": round(float(threshold), 1),
        "probAbove": round(float((totals >= threshold).mean()), 3),
    }


def run(players, budget, requirements, max_per_team=None, risk_mode="balanced", threshold=None):
    players, excluded = apply_injuries(players)
    spreads = {}
    features_by_player = {}
    importance = {}
    ranges = {}
    samples = {}
    game_log_path = ensure_game_logs()
    if os.path.exists(game_log_path):
        logs = pd.read_csv(game_log_path)
        logs["GAME_DATE"] = pd.to_datetime(logs["GAME_DATE"])
        model, mae, n_rows = load_or_train(logs)
        predictions = predict_points(players, logs, model)
        spreads = player_spreads(players, logs)
        features_by_player = player_feature_values(players, logs)
        ranges = player_ranges(players, logs)
        samples = {
            pid: group.sort_values("GAME_DATE")["NBA_FANTASY_PTS"].tail(RANGE_GAMES).dropna().values
            for pid, group in logs.groupby("PLAYER_ID")
        }
        importance = {f: round(float(v), 3) for f, v in zip(FEATURES, model.feature_importances_)}
        note = "Projections use the average of each player's last 5 games and season average"
    else:
        log("⚠️ No game logs found, using placeholder projections")
        predictions = {p["id"]: float(p.get("projectedPoints", 0)) for p in players}
        note = "Using placeholder projections (no game logs found)"

    if excluded:
        note += f". Excluded {len(excluded)} players listed as Out or Doubtful"

    # Risk mode changes what the optimizer maximizes, not the projections shown:
    # "safe" lowers the score of volatile players, "upside" raises it.
    sign = {"safe": -1, "upside": 1}.get(risk_mode, 0)
    scores = {
        pid: predictions[pid] + sign * RISK_WEIGHT * (spreads.get(pid) or 0)
        for pid in predictions
    }
    chosen = optimize_lineup(players, budget, scores, requirements, max_per_team)
    if chosen is None:
        return {
            "lineup": [],
            "totalSalary": 0,
            "projectedPoints": 0,
            "remainingBudget": budget,
            "status": "error",
            "message": "No lineup fits the budget and position requirements. Try a higher budget or lower minimums.",
            "excluded": excluded,
        }

    lineup = []
    for p in chosen:
        spread = spreads.get(p["id"])
        lineup.append({
            "id": p["id"],
            "name": p["name"],
            "position": p["position"],
            "team": p["team"],
            "salary": p["salary"],
            "predicted_pts": round(predictions[p["id"]], 1),
            "spread": round(spread, 1) if spread is not None else None,
            "features": features_by_player.get(p["id"]),
            "floor": ranges.get(p["id"], (None, None))[0],
            "ceiling": ranges.get(p["id"], (None, None))[1],
        })

    total_salary = sum(p["salary"] for p in chosen)
    total_points = round(sum(predictions[p["id"]] for p in chosen), 1)
    simulation = simulate_lineup(chosen, samples, predictions, spreads, total_points, threshold)

    return {
        "lineup": lineup,
        "totalSalary": total_salary,
        "projectedPoints": total_points,
        "remainingBudget": budget - total_salary,
        "status": "success",
        "featureImportance": importance,
        "simulation": simulation,
        "message": f"{note}",
        "excluded": excluded,
    }


if __name__ == "__main__":
    args = json.loads(sys.argv[1])
    result = run(
        args["players"], args["budget"], args.get("requirements") or {},
        args.get("maxPerTeam"), args.get("riskMode", "balanced"), args.get("threshold"),
    )
    print(json.dumps(result))