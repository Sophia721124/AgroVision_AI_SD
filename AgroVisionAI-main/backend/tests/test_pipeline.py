"""Unit tests for the 10-stage AgroVision AI pipeline."""

from app.schemas.models import AnalysisRequest
from app.services.pipeline.orchestrator import run_pipeline


def test_pipeline_determinism_and_demo_mode():
    req = AnalysisRequest(region_id="bardhaman_dvc", season="Rabi 2025-26")
    res1 = run_pipeline(req, bypass_cache=True)
    res2 = run_pipeline(req, bypass_cache=True)

    assert res1["status"]["data_mode"] == "DEMONSTRATION DATA"
    assert len(res1["fields"]) == 60
    assert len(res1["status"]["pipeline_stages_completed"]) == 10

    # Deterministic across independent runs
    assert res1["fields"][0]["ndvi"] == res2["fields"][0]["ndvi"]
    assert res1["fields"][0]["water_deficit_mm"] == res2["fields"][0]["water_deficit_mm"]
    assert (
        res1["classification_summary"]["primary_model"]["overall_accuracy"]
        == res2["classification_summary"]["primary_model"]["overall_accuracy"]
    )


def test_water_deficit_non_negative_irrigation():
    req = AnalysisRequest(region_id="hooghly_lower_gangetic", season="Kharif 2025")
    res = run_pipeline(req, bypass_cache=True)
    for f in res["fields"]:
        assert f["water_deficit_mm"] >= 0.0
        assert f["recommended_irrigation_mm"] >= 0.0


def test_xgboost_model_switch():
    req = AnalysisRequest(model_type="xgboost")
    res = run_pipeline(req, bypass_cache=True)
    assert "XGBoost" in res["classification_summary"]["active_evaluation"]["model_name"]
    assert 0.0 <= res["classification_summary"]["active_evaluation"]["overall_accuracy"] <= 1.0
