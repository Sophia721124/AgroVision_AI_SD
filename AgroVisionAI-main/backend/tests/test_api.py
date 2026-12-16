"""Integration tests for all FastAPI REST endpoints."""

from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_health_and_meta():
    r = client.get("/api/health")
    assert r.status_code == 200
    assert r.json()["status"] == "healthy"

    meta = client.get("/api/meta")
    assert meta.status_code == 200
    assert len(meta.json()["regions"]) == 3


def test_all_analytical_endpoints():
    endpoints = [
        "/api/dashboard/overview",
        "/api/crops/classification",
        "/api/crops/phenology",
        "/api/stress/current",
        "/api/stress/timeseries",
        "/api/water-deficit",
        "/api/irrigation/advisory",
        "/api/models/performance",
        "/api/satellite/observations",
        "/api/fields/BAR-F001",
    ]
    for ep in endpoints:
        resp = client.get(ep)
        assert resp.status_code == 200, f"Failed on {ep}: {resp.text}"
        data = resp.json()
        assert data["status"]["data_mode"] == "DEMONSTRATION DATA"


def test_run_analysis_and_downloads():
    post_resp = client.post(
        "/api/analysis/run",
        json={
            "region_id": "murshidabad_mayurakshi",
            "season": "Rabi 2025-26",
            "model_type": "xgboost",
            "stress_sensitivity": 1.1,
            "kc_adjustment": 1.05,
        },
    )
    assert post_resp.status_code == 200
    assert post_resp.json()["kpis"]["monitored_fields"] == 60

    csv_resp = client.get("/api/reports/download?format=csv")
    assert csv_resp.status_code == 200
    assert "field_id,farmer_cluster,canal_reach" in csv_resp.text

    geojson_resp = client.get("/api/reports/download?format=geojson")
    assert geojson_resp.status_code == 200
    gj = geojson_resp.json()
    assert gj["type"] == "FeatureCollection"
    assert len(gj["features"]) == 60


def test_agro_3d_insights_and_simulation():
    resp = client.get(
        "/api/agro-3d/insights?region_id=murshidabad_mayurakshi&season=Rabi%202025-26&temp_offset_c=2.5&rain_multiplier=0.8&soil_override=Sandy%20Loam"
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["soil"]["soil_type"] == "Sandy Loam"
    assert len(data["soil"]["soil_layers"]) == 3
    assert data["weather"]["temp_mean_c"] > 20.0
    assert len(data["crop_suitability"]) == 6
    assert len(data["what_will_be_better"]) >= 4
    assert len(data["all_places_summary"]) == 3
    assert len(data["parcels_3d"]) == 60
