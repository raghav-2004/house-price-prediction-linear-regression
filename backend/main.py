"""
main.py  –  FastAPI backend for House Price Predictor
Run:  uvicorn main:app --reload --port 8000
"""

import json
import pickle
import sqlite3
from pathlib import Path

import numpy as np
import pandas as pd
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

# ── App setup ─────────────────────────────────────────────────────────────────
app = FastAPI(title="House Price Predictor API")

# Allow the HTML frontend (file://) to call this API
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── Load model & metadata at startup ─────────────────────────────────────────
BASE = Path(__file__).parent

with open(BASE / "model.pkl", "rb") as f:
    model = pickle.load(f)

with open(BASE / "metrics.json") as f:
    model_metrics = json.load(f)

dataset = pd.read_csv(BASE / "dataset.csv")

# ── SQLite – prediction history (optional) ────────────────────────────────────
DB_PATH = BASE / "predictions.db"

def init_db():
    con = sqlite3.connect(DB_PATH)
    con.execute("""
        CREATE TABLE IF NOT EXISTS predictions (
            id        INTEGER PRIMARY KEY AUTOINCREMENT,
            area      INTEGER,
            bedrooms  INTEGER,
            bathrooms INTEGER,
            parking   INTEGER,
            age       INTEGER,
            predicted INTEGER,
            ts        DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    """)
    con.commit()
    con.close()

init_db()


def save_prediction(area, bedrooms, bathrooms, parking, age, predicted):
    con = sqlite3.connect(DB_PATH)
    con.execute(
        "INSERT INTO predictions(area,bedrooms,bathrooms,parking,age,predicted) "
        "VALUES (?,?,?,?,?,?)",
        (area, bedrooms, bathrooms, parking, age, int(predicted)),
    )
    con.commit()
    con.close()


def count_predictions() -> int:
    con = sqlite3.connect(DB_PATH)
    row = con.execute("SELECT COUNT(*) FROM predictions").fetchone()
    con.close()
    return row[0]


# ── Request / Response schemas ────────────────────────────────────────────────
class HouseInput(BaseModel):
    area:      int = Field(..., ge=100,  le=20000, description="Area in sq ft")
    bedrooms:  int = Field(..., ge=1,    le=10)
    bathrooms: int = Field(..., ge=1,    le=10)
    parking:   int = Field(..., ge=0,    le=10)
    age:       int = Field(..., ge=0,    le=100,   description="Age in years")


class PredictionResponse(BaseModel):
    predicted_price: int
    formatted_price: str


# ── Endpoints ─────────────────────────────────────────────────────────────────
@app.post("/predict", response_model=PredictionResponse)
def predict(data: HouseInput):
    features = np.array([[data.area, data.bedrooms, data.bathrooms, data.parking, data.age]])
    raw = model.predict(features)[0]
    price = max(int(raw), 0)

    save_prediction(data.area, data.bedrooms, data.bathrooms, data.parking, data.age, price)

    # Format as Indian Rupee style  e.g. ₹42,50,000
    formatted = f"₹{price:,}"
    return PredictionResponse(predicted_price=price, formatted_price=formatted)


@app.get("/analytics")
def analytics():
    # Sample data for charts (area→price & bedrooms→price)
    sample = dataset.sample(min(200, len(dataset)), random_state=1)

    area_data = sample[["area", "price"]].sort_values("area").to_dict(orient="list")
    bed_agg = (
        dataset.groupby("bedrooms")["price"]
        .mean()
        .reset_index()
        .rename(columns={"price": "avg_price"})
    )

    return {
        "metrics":          model_metrics,
        "total_predictions": count_predictions(),
        "area_chart":       area_data,
        "bedroom_chart":    bed_agg.to_dict(orient="list"),
        "dataset_summary": {
            "rows":      len(dataset),
            "min_price": int(dataset["price"].min()),
            "max_price": int(dataset["price"].max()),
            "avg_price": int(dataset["price"].mean()),
        },
    }


@app.get("/health")
def health():
    return {"status": "ok"}
