# AgroVision AI

**From Satellite Intelligence to Smarter Irrigation.**
*Intelligent Agriculture. Smarter Irrigation. Sustainable Future.*

AgroVision AI is a full-stack geospatial agricultural intelligence platform built with React, TypeScript, Tailwind CSS, Leaflet, Recharts, FastAPI, Scikit-learn, and XGBoost. It demonstrates a complete 10-stage workflow from multi-source satellite data acquisition (Sentinel-2 optical + Sentinel-1 C-band SAR + CHIRPS + ERA5-Land) to crop type classification, phenology tracking, stage-aware moisture stress detection, 8-day water deficit modeling (`ETc = Kc × ET0`), and prioritized irrigation advisories.

---

## Key Capabilities

1. **Automated Crop Type Classification**: Multi-temporal spectral (`NDVI`, `EVI`, `NDWI`) and microwave SAR (`VV`, `VH`, `VH/VV`) classification using **Random Forest** (primary) and **XGBoost** (alternative), evaluated with Stratified K-Fold out-of-fold Accuracy, Precision, Recall, F1 Score, Confusion Matrix, and Cohen's Kappa.
2. **Phenology & Growth-Stage Monitoring**: Tracks `Sowing/Emergence`, `Vegetative Growth`, `Reproductive/Flowering`, `Maturity`, and `Harvest` stages alongside Start of Season (SOS), peak vegetation dates, and configurable `Kc` curves.
3. **Growth-Stage-Aware Moisture Stress Detection**: Combines optical anomalies (`NDVI`, `EVI`, `NDWI`, `VCI`) with microwave SAR backscatter (`VV`, `VH`, `VH/VV`), automatically shifting weight toward SAR during cloud-contaminated optical epochs (`>= 55%` cloud cover).
4. **8-Day Crop Water Deficit Estimation**: Transparent FAO-56 water-balance calculation (`ETc = Kc × ET0`) combining crop demand, CHIRPS effective rainfall, root-zone soil water availability, carry-over deficits, and canal reach irrigation inputs, strictly clamping irrigation demands to `>= 0 mm`.
5. **Interactive Geospatial Map & Smart Irrigation Advisory**: Full-screen Leaflet GIS map with Satellite/Terrain/Street basemaps, 7 analytical overlays, GeoJSON parcel popups, field-level diagnostic pages, and downloadable CSV + GeoJSON reports.
6. **Honest Data Mode Transparency**: Runs deterministically out of the box in **`DEMONSTRATION DATA`** mode (60 cadastral-style parcels per West Bengal canal command region) and switches to **`LIVE SATELLITE DATA`** only when authenticated Google Earth Engine credentials are configured.

---

## Technology Stack

- **Frontend**: React 18, TypeScript, Vite, Tailwind CSS, Leaflet, Recharts, Lucide React, React Router
- **Backend**: Python 3.12/3.13, FastAPI, Pydantic, Pandas, NumPy, Shapely
- **AI / ML**: Scikit-learn (`RandomForestClassifier`), XGBoost (`XGBClassifier`)
- **Geospatial & Satellite**: Sentinel-2 MSI, Sentinel-1 SAR, CHIRPS, ERA5-Land, Google Earth Engine (`earthengine-api` ready)

---

## Project Structure

```text
Agro/
├── backend/
│   ├── app/
│   │   ├── api/routes.py              # REST API endpoints
│   │   ├── core/config.py             # Env settings, regions, crop Kc configs
│   │   ├── data/demo_dataset.py       # Deterministic 60-field West Bengal demo generator
│   │   ├── schemas/models.py          # Pydantic response/request schemas
│   │   ├── services/pipeline/
│   │   │   ├── acquisition.py         # Stage 1: S2/S1/CHIRPS/ERA5 + GEE check
│   │   │   ├── preprocessing.py       # Stages 2-3: Cloud masking & SAR speckle filter
│   │   │   ├── compositing.py         # Stage 4: 8-day compositing & cloud gap-fill
│   │   │   ├── features.py            # Stage 5: Spectral & SAR feature extraction
│   │   │   ├── classification.py      # Stage 6: RF & XGBoost crop classification
│   │   │   ├── phenology.py           # Stage 7: Growth stage & SOS detection
│   │   │   ├── stress.py              # Stage 8: Stage-aware optical + SAR stress
│   │   │   ├── water_balance.py       # Stage 9: 8-day ETc water deficit model
│   │   │   ├── advisory.py            # Stage 10: Priority advisories & CSV export
│   │   │   └── orchestrator.py        # End-to-end pipeline coordinator
│   │   └── main.py                    # FastAPI entrypoint & CORS
│   ├── tests/
│   ├── Dockerfile
│   ├── .dockerignore
│   ├── .env.example
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── context/
│   │   ├── lib/
│   │   ├── pages/
│   │   └── types/
│   ├── .env.example
│   ├── vercel.json                    # Vercel SPA routing fallback
│   ├── package.json
│   └── package-lock.json
├── .env.example
├── .gitignore
├── render.yaml                        # Render backend deployment blueprint
└── README.md
```

---

## Local Development Setup

### 1. Backend Setup (FastAPI)

```bash
cd backend
python -m venv .venv
# Windows PowerShell:
.\.venv\Scripts\Activate.ps1
# macOS / Linux:
# source .venv/bin/activate

pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --reload --port 8000
```

Verify backend health & API docs:
- Health Check: `http://localhost:8000/api/health`
- Interactive Swagger Docs: `http://localhost:8000/docs`

Run backend tests:
```bash
pytest -v
```

### 2. Frontend Setup (React + Vite)

```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

Open `http://localhost:5173`.

---

## REST API Endpoints

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Service health & GEE credential check |
| `GET` | `/api/meta` | Pilot regions, seasons, crops, and satellite sources |
| `GET` | `/api/dashboard/overview` | KPI summary, distributions, trends, observations, alerts |
| `GET` | `/api/crops/classification` | Crop predictions, GeoJSON layer, accuracy, confusion matrix |
| `GET` | `/api/crops/phenology` | 5-stage phenology distribution, crop calendars, timelines |
| `GET` | `/api/stress/current` | Current stage-aware stress map & field indicators |
| `GET` | `/api/stress/timeseries` | 16-epoch stress breakdown & cloud cover evolution |
| `GET` | `/api/water-deficit` | 8-day water balance (`ETc = Kc × ET0`) & assumptions |
| `GET` | `/api/irrigation/advisory` | Prioritized irrigation advisories & GeoJSON layer |
| `GET` | `/api/fields/{field_id}` | Single-parcel full telemetry & 16-epoch history |
| `GET` | `/api/models/performance` | RF vs XGBoost comparison, feature importance, transparency |
| `GET` | `/api/satellite/observations` | Satellite overpass catalog & CHIRPS/ERA5 series |
| `POST` | `/api/analysis/run` | Re-run full 10-stage pipeline with custom parameters |
| `GET` | `/api/reports/download` | Download field-level report (`?format=csv` or `geojson`) |

---

## Environment Variables

### Backend (`backend/.env`)
- `APP_ENV`: `development` or `production`
- `CORS_ORIGINS`: Comma-separated allowed frontend origins (e.g. `https://your-app.vercel.app`)
- `DEFAULT_DATA_MODE`: `demo` (default)
- `GEE_PROJECT_ID`, `GEE_SERVICE_ACCOUNT`, `GEE_PRIVATE_KEY_JSON`: Optional Google Earth Engine credentials

### Frontend (`frontend/.env`)
- `VITE_API_BASE_URL`: Backend API URL (e.g. `http://localhost:8000` locally, or `https://agrovision-ai-backend.onrender.com` in production)

---

## Production Deployment (GitHub + Render + Vercel)

1. Push this repository to GitHub (`main` branch).
2. **Backend on Render**:
   - Create a New **Blueprint** or **Web Service** on [Render](https://render.com) connected to your GitHub repo (`rootDir: backend`, `buildCommand: pip install -r requirements.txt`, `startCommand: uvicorn app.main:app --host 0.0.0.0 --port $PORT`).
   - Copy the deployed backend URL (e.g. `https://agrovision-ai-backend.onrender.com`).
3. **Frontend on Vercel**:
   - Import the GitHub repository in [Vercel](https://vercel.com), set **Root Directory** to `frontend`.
   - Set environment variable `VITE_API_BASE_URL` = your Render backend URL.
   - Deploy (`vercel.json` handles SPA client-side routes automatically).
4. Set `CORS_ORIGINS` on Render to include your Vercel production URL and redeploy/restart the backend.
#   A g r o V i s i o n A I  
 #   A g r o A I  
 