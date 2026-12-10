"""
Tests for the lineup optimizer (T020).

Run from the backend folder:
    python3 test_optimizer.py
"""
import itertools
import random
import unittest

from ml_service import ROSTER_SIZE, optimize_lineup

POSITIONS = ["PG", "SG", "SF", "PF", "C"]


def make_pool(seed, n=12):
    """Small, repeatable pool of fake players so results can be checked by brute force."""
    rng = random.Random(seed)
    players, predictions = [], {}
    for i in range(n):
        players.append({
            "id": i,
            "name": f"Player {i}",
            "position": POSITIONS[i % 5],
            "team": "TST",
            "salary": rng.randint(30, 120) * 100,
        })
        predictions[i] = round(rng.uniform(20, 55), 1)
    return players, predictions


def violations(lineup, budget, requirements):
    """Return a list of rule violations. An empty list means the lineup is valid."""
    problems = []
    if len(lineup) != ROSTER_SIZE:
        problems.append(f"roster has {len(lineup)} players, expected {ROSTER_SIZE}")

    ids = [p["id"] for p in lineup]
    if len(set(ids)) != len(ids):
        problems.append("a player appears more than once")

    total_salary = sum(p["salary"] for p in lineup)
    if total_salary > budget:
        problems.append(f"salary {total_salary} is over budget {budget}")

    for pos, minimum in requirements.items():
        count = sum(1 for p in lineup if p["position"] == pos)
        if count < minimum:
            problems.append(f"only {count} {pos}, need at least {minimum}")

    return problems


def brute_force_best(players, budget, predictions, requirements):
    """Check every possible 8-player combination and return the best valid total points."""
    best = None
    for combo in itertools.combinations(players, ROSTER_SIZE):
        if violations(list(combo), budget, requirements):
            continue
        points = sum(predictions[p["id"]] for p in combo)
        if best is None or points > best:
            best = points
    return best


class OptimizerTests(unittest.TestCase):

    def test_lineup_follows_all_rules(self):
        players, predictions = make_pool(seed=1)
        budget = 40000
        requirements = {"PG": 2, "C": 1}

        lineup = optimize_lineup(players, budget, predictions, requirements)

        self.assertIsNotNone(lineup, "expected a valid lineup")
        self.assertEqual(violations(lineup, budget, requirements), [])

    def test_no_requirements_still_valid(self):
        players, predictions = make_pool(seed=2)
        # Budget is set from the pool so a valid 8-player lineup always exists
        cheapest_eight = sum(sorted(p["salary"] for p in players)[:ROSTER_SIZE])
        budget = cheapest_eight + 1500

        lineup = optimize_lineup(players, budget, predictions, {})

        self.assertIsNotNone(lineup)
        self.assertEqual(violations(lineup, budget, {}), [])

    def test_finds_the_best_possible_lineup(self):
        # Compare against brute force across several pools and budgets.
        for seed in range(1, 6):
            players, predictions = make_pool(seed=seed)
            cheapest_eight = sum(sorted(p["salary"] for p in players)[:ROSTER_SIZE])
            # Budget just above the cheapest possible roster, so the cap actually matters
            budget = cheapest_eight + 1500
            requirements = {"PG": 2, "C": 1, "SF": 1}

            best_possible = brute_force_best(players, budget, predictions, requirements)
            lineup = optimize_lineup(players, budget, predictions, requirements)

            with self.subTest(seed=seed):
                self.assertIsNotNone(best_possible)
                self.assertIsNotNone(lineup)
                got = sum(predictions[p["id"]] for p in lineup)
                self.assertAlmostEqual(got, best_possible, places=6)

    def test_impossible_position_requirement_returns_none(self):
        players, predictions = make_pool(seed=3)  # only 2 Cs in this pool
        lineup = optimize_lineup(players, 40000, predictions, {"C": 3})
        self.assertIsNone(lineup)

    def test_budget_too_small_returns_none(self):
        players, predictions = make_pool(seed=4)
        lineup = optimize_lineup(players, 1000, predictions, {})
        self.assertIsNone(lineup)


if __name__ == "__main__":
    unittest.main(verbosity=2)
