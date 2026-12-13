"""
Stores the player list in an AWS RDS Postgres database.
Usage:
  python3 players_db.py load   -> prints saved players as JSON
  python3 players_db.py save   -> reads a JSON player list from stdin and saves it
Connection settings come from environment variables:
DB_HOST, DB_PORT, DB_NAME, DB_USER, DB_PASSWORD
"""
import json
import os
import sys

import psycopg2


def connect():
    return psycopg2.connect(
        host=os.environ["DB_HOST"],
        port=os.environ.get("DB_PORT", "5432"),
        dbname=os.environ["DB_NAME"],
        user=os.environ["DB_USER"],
        password=os.environ["DB_PASSWORD"],
        sslmode="require",
        connect_timeout=5,
    )


def ensure_table(cur):
    cur.execute("""
        CREATE TABLE IF NOT EXISTS players (
            id BIGINT PRIMARY KEY,
            name TEXT NOT NULL,
            position TEXT,
            team TEXT,
            salary INTEGER,
            projected_points REAL,
            updated_at TIMESTAMPTZ DEFAULT now()
        )
    """)


def save_players(players):
    with connect() as conn, conn.cursor() as cur:
        ensure_table(cur)
        cur.execute("DELETE FROM players")
        for p in players:
            cur.execute(
                """INSERT INTO players (id, name, position, team, salary, projected_points)
                   VALUES (%s, %s, %s, %s, %s, %s)""",
                (
                    p["id"],
                    p["name"],
                    p.get("position"),
                    p.get("team"),
                    p.get("salary"),
                    p.get("projectedPoints"),
                ),
            )
    return len(players)


def load_players():
    with connect() as conn, conn.cursor() as cur:
        ensure_table(cur)
        cur.execute(
            "SELECT id, name, position, team, salary, projected_points "
            "FROM players ORDER BY name"
        )
        rows = cur.fetchall()
    return [
        {
            "id": r[0],
            "name": r[1],
            "position": r[2],
            "team": r[3],
            "salary": r[4],
            "projectedPoints": r[5],
        }
        for r in rows
    ]


if __name__ == "__main__":
    command = sys.argv[1] if len(sys.argv) > 1 else ""
    if command == "load":
        print(json.dumps(load_players()))
    elif command == "save":
        players = json.load(sys.stdin)
        print(json.dumps({"saved": save_players(players)}))
    else:
        sys.exit("Usage: players_db.py load | save")