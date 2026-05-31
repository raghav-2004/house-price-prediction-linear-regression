# EstimateIQ – House Price Predictor

A full-stack ML web application that predicts house prices using Linear Regression.

**Stack:** Python · FastAPI · Scikit-learn · Vanilla JS · Chart.js · SQLite

---

## Folder Structure

```
house-price-predictor/
├── backend/
│   ├── main.py           ← FastAPI server
│   ├── train_model.py    ← Dataset generation + model training
│   ├── model.pkl         ← Saved trained model  (auto-generated)
│   ├── dataset.csv       ← Generated dataset    (auto-generated)
│   ├── metrics.json      ← Model metrics        (auto-generated)
│   ├── predictions.db    ← SQLite history       (auto-generated)
│   └── requirements.txt
└── frontend/
    ├── index.html
    ├── style.css
    └── script.js
```

---

## Quick Start

### 1 · Install Python dependencies

```bash
cd backend
pip install -r requirements.txt
```

### 2 · Train the model

```bash
# Still inside backend/
python train_model.py
```

Expected output:
```
Dataset saved: 1000 rows
Model Metrics
  MAE  : ₹222,110
  RMSE : ₹282,087
  R²   : 0.9906
Model saved → model.pkl
Metrics saved → metrics.json
```

### 3 · Start the FastAPI server

```bash
uvicorn main:app --reload --port 8000
```

The API will be live at **http://127.0.0.1:8000**

> Interactive API docs: http://127.0.0.1:8000/docs

### 4 · Open the frontend

Just open the file directly in your browser:

```
frontend/index.html   ← double-click, or:
```

```bash
# macOS
open ../frontend/index.html

# Linux
xdg-open ../frontend/index.html

# Windows
start ../frontend/index.html
```

---

## API Reference

### `POST /predict`

**Request**
```json
{ "area": 1500, "bedrooms": 3, "bathrooms": 2, "parking": 1, "age": 5 }
```

**Response**
```json
{ "predicted_price": 4623850, "formatted_price": "₹4,623,850" }
```

### `GET /analytics`

Returns model metrics, chart data, dataset summary, and total predictions made.

### `GET /health`

Returns `{"status": "ok"}` – useful to verify the server is running.

---

## Model Details

| Metric | Value |
|--------|-------|
| Algorithm | Linear Regression |
| Training set | 800 samples |
| Test set | 200 samples |
| R² Score | ~99% |
| Features | area, bedrooms, bathrooms, parking, age |

---

## Notes

- No authentication required.
- Prediction history is stored locally in `predictions.db` (SQLite).
- The dataset is synthetically generated with realistic price coefficients.
- To retrain with new data, edit `train_model.py` and re-run it.
