"""
Tests for the projection, optimizer, and injury filter in ml_service.py.
Run from the backend folder: python3 -m pytest -q test_projections.py
"""
import pandas as pd
import pytest

import ml_service
from ml_service import apply_injuries, normalize_name, optimize_lineup, predict_points


def make_logs():
    return pd.DataFrame({
        "PLAYER_ID": [1] * 6,
        "GAME_DATE": pd.date_range("2026-01-01", periods=6),
        "NBA_FANTASY_PTS": [10, 10, 10, 10, 10, 40],
        "MIN": [30] * 6,
    })


def test_projection_is_average_of_last_5_and_season():
    # Last 5 games: 10, 10, 10, 10, 40 -> average 16
    # Season (all 6 games): 90 / 6 -> average 15
    # Projection is the average of the two: 15.5
    players = [{"id": 1, "projectedPoints": 0}]
    predictions = predict_points(players, make_logs(), model=None)
    assert predictions[1] == pytest.approx(15.5)


def test_player_without_history_uses_placeholder():
    players = [{"id": 99, "projectedPoints": 12.5}]
    predictions = predict_points(players, make_logs(), model=None)
    assert predictions[99] == pytest.approx(12.5)


def test_optimizer_respects_budget_roster_and_positions():
    positions = ["PG", "SG", "SF", "PF", "C"]
    players = [
        {"id": i, "name": f"Player {i}", "position": positions[i % 5],
         "team": "AAA", "salary": 5000}
        for i in range(12)
    ]
    predictions = {p["id"]: float(p["id"]) for p in players}
    budget = 40000

    lineup = optimize_lineup(players, budget, predictions, {"PG": 1, "C": 1})

    assert lineup is not None
    assert len(lineup) == 8
    assert sum(p["salary"] for p in lineup) <= budget
    lineup_positions = [p["position"] for p in lineup]
    assert "PG" in lineup_positions
    assert "C" in lineup_positions


def test_out_and_doubtful_players_are_removed(monkeypatch):
    monkeypatch.setattr(ml_service, "fetch_latest_report", lambda: None)
    monkeypatch.setattr(ml_service, "load_injuries", lambda: {
        "Paolo Banchero": "Out",
        "Jalen Green": "Doubtful",
        "Josh Giddey": "Probable",
    })
    players = [
        {"id": i, "name": name}
        for i, name in enumerate(["Paolo Banchero", "Jalen Green", "Josh Giddey", "Luka Doncic"])
    ]
    remaining, excluded = apply_injuries(players)
    assert [p["name"] for p in remaining] == ["Josh Giddey", "Luka Doncic"]
    assert sorted(excluded) == ["Jalen Green", "Paolo Banchero"]


def test_names_match_despite_periods_and_case():
    assert normalize_name("P.J.  Washington") == normalize_name("pj washington")