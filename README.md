<p align="center">
  <img src="public/favicon.svg" width="70" alt="CourtVision logo" />
</p>

# CourtVision

A fantasy NBA lineup optimizer. Set a salary cap and position minimums, and CourtVision builds the lineup with the highest projected fantasy points.

CourtVision pulls real NBA game logs, projects each player's fantasy points, removes players who are injured, and then solves for the best eight-player lineup that fits the rules.

- **Live site:** https://courtvision-alpha.vercel.app/

## Features

- **Lineup optimizer** that respects the salary cap, roster size, position minimums, and an optional limit on players from one team. It uses integer linear programming (`scipy.optimize.milp`).
- **Risk modes:** Balanced, Safe, and Upside. Safe lowers the score of volatile players, and Upside raises it.
- **Projections** from each player's average over their last 5 games and their season average, using NBA's official fantasy points.
- **Floor and ceiling** from each player's last 20 games.
- **Simulation** of 5,000 possible nights for a lineup, with the chance of beating the projection.
- **Injury filter** that removes players listed as Out or Doubtful in the NBA's injury report. The report refreshes each time a lineup is built.
- **Player notes** that summarize injury status and recent scoring, built from templates.
- **Charts** for salary against the cap and each player's projection range.
- **Dark and light themes.**

## How projections work

Each projection is the average of a player's last 5 games and their season average.

I tested this against a random forest model on the most recent 20% of games. The simple average had a mean error of 8.14 fantasy points, and the random forest had 8.46. The simpler method was more accurate, so the app uses it. The comparison scripts are in `backend/evaluate_model.py`, `backend/evaluate_features.py`, and `backend/evaluate_serving.py`.

Game-to-game scores vary a lot, so even the better method is off by about 8 fantasy points on average.

## How a lineup gets built

1. The backend loads the player list, from the database if it's available.
2. It removes players listed as Out or Doubtful in the latest injury report.
3. It calculates each remaining player's projection, floor, ceiling, and spread.
4. It applies the risk mode to each player's score.
5. The optimizer picks eight players that maximize total projected points within the budget and position rules.
6. It runs the simulation and returns the lineup, totals, and a message to the frontend.

## API

| Method | Path | Description |
|---|---|---|
| GET | `/api/players` | Returns the loaded players, with `id`, `name`, `position`, `team`, `salary`, and `projectedPoints` |
| GET | `/api/players/position/:position` | Returns the players at one position |
| POST | `/api/optimize` | Builds the best lineup. Limited to 10 requests per minute |
| GET | `/api/notes?names=...` | Returns template notes for up to eight players, given as a comma-separated list |

Example request body for `/api/optimize`:

```json
{
  "budget": 50000,
  "requirements": { "PG": 1, "SG": 1, "SF": 1, "PF": 1, "C": 1 }
}
```

If no lineup fits the budget and position rules, the response has `status` set to `"error"` and a message that explains why.

## Tech stack

- **Frontend:** React (Create React App), Tailwind CSS, Recharts, Sentry
- **Backend:** Node.js with Express, Python (pandas, scikit-learn, scipy, nba_api, pypdf, psycopg2, boto3), Sentry
- **Hosting:** Vercel (frontend), Render (backend, Docker), AWS RDS PostgreSQL (player data), AWS S3 (game logs)

## Project structure

```
src/                       React frontend (App, CourtView, charts, footer, theme)
public/                    Static files, favicon, and HTML template
backend/
  index.js                 Express API (players, optimize, notes)
  ml_service.py            Projections, optimizer, floor and ceiling, simulation
  notes.py                 Template-based player notes
  injuries.py              Reads the injury report PDF
  fetch_latest_report.py   Downloads the latest injury report
  players_db.py            Saves and loads players in PostgreSQL
  storage.py               Gets game logs from S3
  download_game_logs.py    Downloads game logs from the NBA API
  save_model.py            Trains and saves the model
  evaluate_*.py            Compares projection methods
  data/                    Game logs, model files, and injury data
```

## Running locally

**Prerequisites:** Node.js and Python 3.

1. Install the frontend:
   ```bash
   npm install
   npm start
   ```
   The site runs on http://localhost:3000.
2. Install the backend:
   ```bash
   cd backend
   npm install
   pip3 install -r requirements.txt
   ```
3. Create `backend/.env` with your database and AWS settings. This file holds credentials, so it stays out of Git.
4. Start the backend:
   ```bash
   node index.js
   ```
5. To use the live Render backend instead of your local one, create `.env.local` in the project root with `REACT_APP_API_URL=https://courtvision-ly4r.onrender.com`.

## Updating the data

```bash
cd backend
python3 download_game_logs.py   # refresh the game logs
python3 save_model.py           # retrain the saved model
```

## Deployment

Pushing to the `main` branch on GitHub redeploys the frontend on Vercel and the backend on Render. Injury data updates on its own on the server, so it doesn't need a push.

## Testing

The tests cover the projection math, the lineup optimizer, the injury filter, and name matching. They run from the `backend` folder:

```bash
pip3 install pytest
python3 -m pytest -q test_projections.py
```

The projection comparison scripts in `backend/` measure the projection method against past games.

## Limitations

- Projections are estimates, and individual game scores are noisy.
- The projections don't use opponent strength, and the home or away value is a neutral placeholder for the next game.
- Injury data depends on the format of the NBA's injury report PDF. If the format changes, the parser needs an update.
- The database accepts connections from any IP address, protected by a password and SSL. Restricting access is a planned improvement.

