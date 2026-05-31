// script.js – House Price Predictor frontend logic
// Change this if your FastAPI runs on a different port
const API_BASE = "http://127.0.0.1:8000";

// ── Stepper controls ──────────────────────────────────────────────────────
const STEPPER_CONFIG = {
  bedrooms:  { min: 1, max: 10, default: 3 },
  bathrooms: { min: 1, max: 10, default: 2 },
  parking:   { min: 0, max: 10, default: 1 },
};

function updateStepper(name, delta) {
  const cfg  = STEPPER_CONFIG[name];
  const hid  = document.getElementById(name);
  const disp = document.getElementById(`${name}-val`);
  let val = parseInt(hid.value) + delta;
  val = Math.max(cfg.min, Math.min(cfg.max, val));
  hid.value   = val;
  disp.textContent = val;
}

document.querySelectorAll(".step-btn").forEach(btn => {
  btn.addEventListener("click", () => {
    const action = btn.dataset.action;
    const target = btn.dataset.target;
    updateStepper(target, action === "inc" ? 1 : -1);
  });
});

// ── Age range slider ──────────────────────────────────────────────────────
const ageRange   = document.getElementById("age-range");
const ageDisplay = document.getElementById("age-display");
const ageHidden  = document.getElementById("age");

ageRange.addEventListener("input", () => {
  const v = ageRange.value;
  ageHidden.value   = v;
  ageDisplay.textContent = `${v} yr${v == 1 ? "" : "s"}`;
});

// ── Prediction ────────────────────────────────────────────────────────────
const predictBtn   = document.getElementById("predict-btn");
const btnText      = document.querySelector(".btn-text");
const btnLoader    = document.getElementById("btn-loader");
const errorBox     = document.getElementById("error-box");
const errorMsg     = document.getElementById("error-msg");

const resultCard        = document.getElementById("result-card");
const resultPlaceholder = document.getElementById("result-placeholder");
const resultContent     = document.getElementById("result-content");
const priceDisplay      = document.getElementById("price-display");
const summaryGrid       = document.getElementById("summary-grid");

function setLoading(on) {
  btnText.hidden   =  on;
  btnLoader.hidden = !on;
  predictBtn.disabled = on;
}

function showError(msg) {
  errorBox.hidden = false;
  errorMsg.textContent = msg;
}

function hideError() {
  errorBox.hidden = true;
}

function getInputs() {
  return {
    area:      parseInt(document.getElementById("area").value),
    bedrooms:  parseInt(document.getElementById("bedrooms").value),
    bathrooms: parseInt(document.getElementById("bathrooms").value),
    parking:   parseInt(document.getElementById("parking").value),
    age:       parseInt(document.getElementById("age").value),
  };
}

function validate(inputs) {
  if (!inputs.area || isNaN(inputs.area)) return "Please enter a valid area.";
  if (inputs.area < 100 || inputs.area > 20000) return "Area must be between 100 and 20,000 sq ft.";
  return null;
}

function renderSummary(inputs) {
  const labels = {
    area:      ["Area", `${inputs.area.toLocaleString()} sq ft`],
    bedrooms:  ["Bedrooms", inputs.bedrooms],
    bathrooms: ["Bathrooms", inputs.bathrooms],
    parking:   ["Parking", inputs.parking],
    age:       ["House Age", `${inputs.age} yr${inputs.age == 1 ? "" : "s"}`],
  };
  summaryGrid.innerHTML = Object.entries(labels).map(([, [label, val]]) => `
    <div class="summary-item">
      <div class="s-label">${label}</div>
      <div class="s-val">${val}</div>
    </div>
  `).join("");
}

predictBtn.addEventListener("click", async () => {
  hideError();
  const inputs = getInputs();
  const err = validate(inputs);
  if (err) { showError(err); return; }

  setLoading(true);

  try {
    const res = await fetch(`${API_BASE}/predict`, {
      method:  "POST",
      headers: { "Content-Type": "application/json" },
      body:    JSON.stringify(inputs),
    });

    if (!res.ok) {
      const detail = await res.json().catch(() => ({}));
      throw new Error(detail.detail || `Server error ${res.status}`);
    }

    const data = await res.json();

    // Show result
    priceDisplay.textContent = data.formatted_price;
    renderSummary(inputs);
    resultPlaceholder.hidden = true;
    resultContent.hidden     = false;

    // Refresh analytics counter
    loadAnalytics();

  } catch (e) {
    showError(e.message || "Could not connect to the API. Is the server running?");
  } finally {
    setLoading(false);
  }
});

// ── Analytics ─────────────────────────────────────────────────────────────
let areaChartInst   = null;
let bedroomChartInst = null;

function formatRupee(n) {
  if (n >= 10_000_000) return `₹${(n / 10_000_000).toFixed(1)}Cr`;
  if (n >= 100_000)    return `₹${(n / 100_000).toFixed(1)}L`;
  return `₹${n.toLocaleString("en-IN")}`;
}

async function loadAnalytics() {
  try {
    const res = await fetch(`${API_BASE}/analytics`);
    if (!res.ok) return;
    const d = await res.json();

    // Stats tiles
    document.getElementById("stat-predictions").textContent = d.total_predictions;
    document.getElementById("stat-r2").textContent   = `${d.metrics.r2_pct}%`;
    document.getElementById("stat-mae").textContent  = formatRupee(Math.round(d.metrics.mae));
    document.getElementById("stat-rows").textContent = d.metrics.total_rows.toLocaleString();

    // Dataset summary
    const ds = d.dataset_summary;
    document.getElementById("ds-grid").innerHTML = [
      ["Total Rows",  ds.rows.toLocaleString()],
      ["Min Price",   formatRupee(ds.min_price)],
      ["Max Price",   formatRupee(ds.max_price)],
      ["Avg Price",   formatRupee(ds.avg_price)],
    ].map(([l, v]) => `
      <div class="ds-item">
        <div class="ds-label">${l}</div>
        <div class="ds-val">${v}</div>
      </div>
    `).join("");

    // Area vs Price scatter
    const areaData = d.area_chart.area.map((a, i) => ({
      x: a,
      y: Math.round(d.area_chart.price[i] / 100_000),
    }));

    if (areaChartInst) areaChartInst.destroy();
    areaChartInst = new Chart(document.getElementById("areaChart"), {
      type: "scatter",
      data: {
        datasets: [{
          label: "Price (₹L)",
          data:  areaData,
          backgroundColor: "rgba(201,168,76,.45)",
          borderColor:     "rgba(201,168,76,.85)",
          pointRadius: 4,
          pointHoverRadius: 6,
        }],
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          x: { title: { display: true, text: "Area (sq ft)" } },
          y: { title: { display: true, text: "Price (₹ Lakhs)" } },
        },
      },
    });

    // Bedrooms vs Avg Price bar
    const bc = d.bedroom_chart;
    const avgPrices = bc.avg_price.map(p => Math.round(p / 100_000));

    if (bedroomChartInst) bedroomChartInst.destroy();
    bedroomChartInst = new Chart(document.getElementById("bedroomChart"), {
      type: "bar",
      data: {
        labels:   bc.bedrooms,
        datasets: [{
          label:           "Avg Price (₹L)",
          data:            avgPrices,
          backgroundColor: "#1a1a2e",
          borderRadius:    6,
          borderSkipped:   false,
        }],
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          x: { title: { display: true, text: "Bedrooms" } },
          y: { title: { display: true, text: "Avg Price (₹ Lakhs)" } },
        },
      },
    });

  } catch {
    // API not running yet – silently skip charts
  }
}

// Load analytics on page open
loadAnalytics();
