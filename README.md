# 🏀 CourtVision

**An NBA Fantasy lineup optimizer that combines a machine learning model with linear programming.**

CourtVision predicts how many fantasy points each NBA player will score, then picks the 8-player lineup that gets the most points within a salary cap and position rules.

**🔗 Live site:** [courtvision-alpha.vercel.app](https://courtvision-alpha.vercel.app)
**⚙️ Backend API:** https://courtvision-ly4r.onrender.com/api/players

> The backend runs on Render's free tier, so it sleeps after 15 minutes without traffic. The first visit can take about a minute to wake up.

[![GitHub](https://img.shields.io/badge/GitHub-oomuh570/courtvision-blue?logo=github)](https://github.com/oomuh570/courtvision)

---

## 🎯 What It Does

1. **Loads real 2025-26 NBA game logs** from NBA.com (about 30,800 player-games) using the `nba_api` library.
2. **Trains a Random Forest model** to predict each player's fantasy points from their recent form, season average, and minutes.
3. **Predicts each active player's next game** and attaches a spread that shows how consistent they have been.
4. **Builds the optimal lineup** with integer linear programming (`scipy.optimize.milp`). It maximizes predicted points while keeping the lineup under the salary cap, picking exactly 8 players, and meeting your minimum number of players at each position.

---

## 📊 How Accurate Is It?

I tested the model against a simple baseline on the same kind of split: the last 20% of games by date.

| Method | Average error (fantasy points) |
|---|---|
| Season-average baseline (guess each player's average so far) | 8.56 |
| Random Forest model | 8.5 |

**The model only barely beats the baseline.** Single-game fantasy scores swing a lot, so predicting one game is hard. This is a real limitation, and the app shows it: each player's projection includes a ± spread so you can see how much their scoring varies. The accuracy check is in `backend/accuracy_check.py`, so you can rerun it yourself.

---

## 🧮 Scoring

Fantasy points use NBA's official formula, the same one NBA.com reports in its `NBA_FANTASY_PTS` column:

| Stat | Points per |
|---|---|
| Points | 1.0 |
| Rebounds | 1.2 |
| Assists | 1.5 |
| Steals | 3.0 |
| Blocks | 3.0 |
| Turnovers | -1.0 |

**Example:** 28 points, 8 rebounds, 7 assists, 2 steals, 0 blocks, 3 turnovers
= 28 + 9.6 + 10.5 + 6 + 0 − 3 = **51.1 fantasy points**

---

## ⚠️ Known Limitations

- **Salaries are placeholders.** Real DraftKings or FanDuel salaries are not loaded yet, so the cost of each player is generated for testing. Lineups show what the optimizer does, but they are not usable for real contests yet.
- **No opponent strength yet.** The model doesn't know who a player is facing.
- **Home or away is partly unknown.** The model uses a neutral value for the next game's location.
- **No injury data.** Players who are out are not filtered out.
- **Players without game history** (such as rookies with no logs) use a placeholder projection and show no spread.
- **Free hosting.** The backend sleeps when idle, so the first request can be slow.

---

## 🛠️ Tech Stack

**Frontend**
- React (Create React App)
- Tailwind CSS 3
- Fetch API for backend calls
- Deployed on Vercel

**Backend**
- Node.js and Express: REST API, starts the Python ML service
- Python: ML pipeline
- Dockerized (`backend/Dockerfile`) and deployed on Render

**Machine learning and data**
- `nba_api`: downloads NBA.com game logs
- scikit-learn: Random Forest regressor
- scipy: integer linear programming (`milp`)
- pandas and numpy: data handling

---

## 🚀 Run It Locally

### Prerequisites
- Node.js 18 or newer
- Python 3.9 or newer

### 1. Clone the repo
```bash
git clone https://github.com/oomuh570/courtvision.git
cd courtvision
```

### 2. Install the frontend
From the project root:
```bash
npm install
```

### 3. Install the backend and Python packages
```bash
cd backend
npm install
pip3 install -r requirements.txt
```

### 4. Download the game logs (one time)
From the `backend` folder:
```bash
python3 download_game_logs.py
```
This creates `backend/data/game_logs.csv`. The app still runs without it, but it falls back to placeholder projections.

### 5. Start the backend (Terminal 1)
From the `backend` folder:
```bash
node index.js
```
Runs on `http://localhost:5000`. On startup it loads the current NBA player list.

### 6. Start the frontend (Terminal 2)
From the project root:
```bash
npm start
```
Runs on `http://localhost:3000`.

To use the live Render backend instead of your local one, create a `.env.local` file in the project root with:
```
REACT_APP_API_URL=https://courtvision-ly4r.onrender.com
```

### 7. Use the app
1. Open `http://localhost:3000`.
2. Click **Load NBA players**.
3. Set the salary cap and the minimum number of players at each position.
4. Click **Get optimal lineup**. The first run trains the model, which can take up to a minute.

---

## 🧪 Tests

From the `backend` folder:
```bash
python3 test_optimizer.py      # checks the optimizer's rules and that it finds the best lineup
python3 accuracy_check.py      # compares the model with the season-average baseline
```

---

## 📁 Project Structure

```
courtvision/
├── src/
│   ├── App.js              # Main React component
│   ├── App.css             # Component styles
│   ├── Footer.js           # Site footer
│   ├── Footer.css          # Footer styles
│   ├── index.js            # React entry point
│   └── index.css           # Global styles + Tailwind
├── backend/
│   ├── Dockerfile          # Container for the backend (Node + Python)
│   ├── .dockerignore
│   ├── index.js            # Express server
│   ├── fetch_nba_data.py   # Loads current NBA players
│   ├── download_game_logs.py   # Downloads 2025-26 game logs
│   ├── ml_service.py       # ML model, predictions, and optimizer
│   ├── test_optimizer.py   # Optimizer tests
│   ├── accuracy_check.py   # Model vs baseline check
│   ├── data/game_logs.csv  # Game logs (created by download step)
│   └── requirements.txt    # Python dependencies
├── tailwind.config.js
└── package.json
```

---

## 🔗 API

### `GET /api/players`
Returns the loaded NBA players, each with `id`, `name`, `position`, `team`, `salary`, and `projectedPoints`.

### `POST /api/optimize`
Builds the best lineup.

**Request**
```json
{
  "budget": 50000,
  "requirements": { "PG": 1, "SG": 1, "SF": 1, "PF": 1, "C": 1 }
}
```

**Response (abridged)**
```json
{
  "lineup": [
    {
      "id": 7,
      "name": "Example Player",
      "position": "C",
      "team": "DEN",
      "salary": 11000,
      "predicted_pts": 41.3,
      "spread": 6.2
    }
  ],
  "totalSalary": 49500,
  "projectedPoints": 415.0,
  "remainingBudget": 500,
  "status": "success",
  "message": "✅ Trained on 30118 real 2025-26 games. Test MAE: 8.5 fantasy pts"
}
```

If no lineup fits, `status` is `"error"` and `message` explains why.

---

## 🗺️ Roadmap

- [x] Deploy the backend to Render and the frontend to Vercel
- [ ] Add opponent strength and a real home/away feature to the model
- [ ] Load real salaries from DraftKings or FanDuel
- [ ] Filter out injured players
- [ ] Fix the npm audit warnings
- [ ] Add dark mode, a court view, and team logos

---

## 📈 What I Learned

- Building a full-stack app across React, Node.js, and Python
- Turning a prediction into a decision with integer linear programming
- Checking a model against a simple baseline before trusting it
- Writing tests that compare the optimizer with brute-force answers
- Containerizing the backend and deploying it to Render, and the frontend to Vercel
- Being honest about what a model can and can't predict

---

## 👤 Author

**Ochihai Omuha**
- GitHub: [@oomuh570](https://github.com/oomuh570)
- LinkedIn: [ochihaiomuha](https://linkedin.com/in/ochihaiomuha)
- Email: ochihai.omuha@gmail.com

---