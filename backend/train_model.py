"""
train_model.py
Generates a realistic house price dataset, trains a Linear Regression model,
evaluates it, and saves the model + metadata to disk.
"""

import numpy as np
import pandas as pd
import pickle
import json
import os
from sklearn.linear_model import LinearRegression
from sklearn.model_selection import train_test_split
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score

# ── 1. Generate a realistic dataset ──────────────────────────────────────────
np.random.seed(42)
N = 1000

area       = np.random.randint(500,  5000, N)          # sq ft
bedrooms   = np.random.randint(1,    6,    N)
bathrooms  = np.random.randint(1,    5,    N)
parking    = np.random.randint(0,    4,    N)
age        = np.random.randint(0,    50,   N)           # years

# Price formula: weighted combination + noise
price = (
    area       * 2200
    + bedrooms * 300_000
    + bathrooms* 250_000
    + parking  * 150_000
    - age      * 40_000
    + np.random.normal(0, 300_000, N)   # realistic noise
)
price = np.clip(price, 500_000, 50_000_000).astype(int)

df = pd.DataFrame({
    "area":      area,
    "bedrooms":  bedrooms,
    "bathrooms": bathrooms,
    "parking":   parking,
    "age":       age,
    "price":     price,
})

# ── 2. Preprocessing ──────────────────────────────────────────────────────────
df.drop_duplicates(inplace=True)
df.dropna(inplace=True)

# Save dataset so the frontend analytics can reference it
df.to_csv("dataset.csv", index=False)
print(f"Dataset saved: {len(df)} rows")

# ── 3. Train / test split ─────────────────────────────────────────────────────
FEATURES = ["area", "bedrooms", "bathrooms", "parking", "age"]
X = df[FEATURES]
y = df["price"]

X_train, X_test, y_train, y_test = train_test_split(
    X, y, test_size=0.2, random_state=42
)

# ── 4. Train Linear Regression ────────────────────────────────────────────────
model = LinearRegression()
model.fit(X_train, y_train)

# ── 5. Evaluate ───────────────────────────────────────────────────────────────
y_pred = model.predict(X_test)

mae  = mean_absolute_error(y_test, y_pred)
mse  = mean_squared_error(y_test, y_pred)
rmse = np.sqrt(mse)
r2   = r2_score(y_test, y_pred)

print(f"\nModel Metrics")
print(f"  MAE  : ₹{mae:,.0f}")
print(f"  MSE  : ₹{mse:,.0f}")
print(f"  RMSE : ₹{rmse:,.0f}")
print(f"  R²   : {r2:.4f}")

# ── 6. Save model ─────────────────────────────────────────────────────────────
with open("model.pkl", "wb") as f:
    pickle.dump(model, f)
print("\nModel saved → model.pkl")

# Save metrics so the API can serve them to the frontend
metrics = {
    "mae":          round(mae, 2),
    "mse":          round(mse, 2),
    "rmse":         round(rmse, 2),
    "r2":           round(r2, 4),
    "r2_pct":       round(r2 * 100, 2),
    "train_size":   len(X_train),
    "test_size":    len(X_test),
    "total_rows":   len(df),
}
with open("metrics.json", "w") as f:
    json.dump(metrics, f, indent=2)
print("Metrics saved → metrics.json")
