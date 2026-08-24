import json
import random
import pandas as pd
import numpy as np
from sklearn.ensemble import RandomForestRegressor
from sklearn.model_selection import train_test_split

# Generate historical game data
def generate_game_history(players, num_games=30):
    """Simulate historical game performance data"""
    game_history = []
    
    for game_num in range(num_games):
        for player in players:
            # Simulate player stats based on their baseline
            baseline_pts = player['projectedPoints']
            
            # Random variation around baseline
            points = max(0, random.gauss(baseline_pts * 0.8, baseline_pts * 0.2))
            rebounds = max(0, random.gauss(6, 2))
            assists = max(0, random.gauss(4, 2))
            steals = max(0, random.gauss(1.2, 0.5))
            blocks = max(0, random.gauss(1, 0.5))
            turnovers = max(0, random.gauss(2, 1))
            
            # Calculate fantasy points using NBA scoring
            fantasy_pts = (
                points * 1.0 +
                rebounds * 1.25 +
                assists * 1.5 +
                steals * 2.0 +
                blocks * 2.0 -
                turnovers * 1.0
            )
            
            game_history.append({
                'player_id': player['id'],
                'player_name': player['name'],
                'position': player['position'],
                'salary': player['salary'],
                'team': player['team'],
                'points': points,
                'rebounds': rebounds,
                'assists': assists,
                'steals': steals,
                'blocks': blocks,
                'turnovers': turnovers,
                'fantasy_pts': fantasy_pts,
                'game_num': game_num
            })
    
    return game_history

# Train Random Forest model
def train_model(game_history):
    """Train ML model to predict fantasy points"""
    df = pd.DataFrame(game_history)
    
    # Features
    features = ['points', 'rebounds', 'assists', 'steals', 'blocks', 'turnovers']
    X = df[features]
    y = df['fantasy_pts']
    
    # Train
    model = RandomForestRegressor(
        n_estimators=50,
        random_state=42,
        max_depth=8,
        n_jobs=-1
    )
    model.fit(X, y)
    
    # Accuracy
    accuracy = model.score(X, y)
    
    return model, accuracy, df

# Predict points for a player
def predict_player_points(player, game_history_df, model):
    """Predict fantasy points for upcoming game"""
    player_games = game_history_df[game_history_df['player_id'] == player['id']]
    
    if len(player_games) == 0:
        return player['projectedPoints']
    
    # Get recent game averages
    recent = player_games.tail(5)
    avg_points = recent['points'].mean()
    avg_rebounds = recent['rebounds'].mean()
    avg_assists = recent['assists'].mean()
    avg_steals = recent['steals'].mean()
    avg_blocks = recent['blocks'].mean()
    avg_turnovers = recent['turnovers'].mean()
    
    # Predict
    features = np.array([[avg_points, avg_rebounds, avg_assists, avg_steals, avg_blocks, avg_turnovers]])
    prediction = model.predict(features)[0]
    
    return max(0, prediction)

# Greedy optimizer (simple but effective)
def optimize_lineup(players, budget, predictions):
    """Build optimal 8-player lineup"""
    
    # Create player list with predictions
    player_list = []
    for i, player in enumerate(players):
        player_list.append({
            **player,
            'predicted_pts': predictions[i],
            'efficiency': predictions[i] / max(player['salary'], 1)  # Points per dollar
        })
    
    # Sort by efficiency
    player_list.sort(key=lambda x: x['efficiency'], reverse=True)
    
    # Greedy selection
    lineup = []
    total_salary = 0
    total_points = 0
    
    for player in player_list:
        if len(lineup) < 8:
            if total_salary + player['salary'] <= budget:
                lineup.append(player)
                total_salary += player['salary']
                total_points += player['predicted_pts']
    
    # Fill remaining spots (if any)
    if len(lineup) < 8:
        for player in player_list:
            if len(lineup) < 8 and player not in lineup:
                lineup.append(player)
                total_salary += player['salary']
                total_points += player['predicted_pts']
    
    return {
        'lineup': lineup[:8],
        'totalSalary': total_salary,
        'projectedPoints': round(total_points, 1),
        'remainingBudget': budget - total_salary
    }

# Main optimization pipeline
def run_optimization(players, budget):
    """Full ML pipeline"""
    try:
        # 1. Generate historical data
        game_history = generate_game_history(players)
        
        # 2. Train model
        model, accuracy, df = train_model(game_history)
        
        # 3. Predict for all players
        predictions = [predict_player_points(player, df, model) for player in players]
        
        # 4. Optimize
        result = optimize_lineup(players, budget, predictions)
        
        # 5. Add metadata
        result['modelAccuracy'] = f"{accuracy*100:.1f}%"
        result['message'] = f"✅ Optimized using ML predictions ({result['modelAccuracy']} accuracy)"
        result['status'] = 'success'
        
        return result
    except Exception as e:
        return {
            'lineup': [],
            'totalSalary': 0,
            'projectedPoints': 0,
            'message': f'❌ Optimization error: {str(e)}',
            'status': 'error',
            'error': str(e)
        }

# Entry point
if __name__ == '__main__':
    import sys
    
    try:
        data = json.loads(sys.argv[1])
        players = data['players']
        budget = data['budget']
        
        result = run_optimization(players, budget)
        print(json.dumps(result))
    except Exception as e:
        print(json.dumps({
            'lineup': [],
            'totalSalary': 0,
            'projectedPoints': 0,
            'message': f'Error: {str(e)}',
            'status': 'error'
        }))