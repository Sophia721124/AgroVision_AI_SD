"""Pipeline Orchestrator: Executes all 10 AgroVision AI stages & builds API views."""

from __future__ import annotations

from collections import Counter, defaultdict
from functools import lru_cache
from typing import Any, Dict, List, Optional

import numpy as np

from app.core.config import CROP_CONFIGS, PILOT_REGIONS
from app.schemas.models import AnalysisRequest
from app.services.pipeline.acquisition import acquire_satellite_data
from app.services.pipeline.advisory import generate_advisories
from app.services.pipeline.classification import classify_crops, compute_classification_metrics
from app.services.pipeline.compositing import composite_and_gap_fill
from app.services.pipeline.features import extract_features
from app.services.pipeline.phenology import STAGES_ORDERED, detect_phenology
from app.services.pipeline.preprocessing import preprocess_observations
from app.services.pipeline.stress import STRESS_COLORS, detect_moisture_stress
from app.services.pipeline.water_balance import compute_water_balance

PIPELINE_STAGE_NAMES = [
    "1. Satellite Data Acquisition",
    "2. Optical & SAR Preprocessing",
    "3. Cloud Masking & Speckle Filtering",
    "4. 8-Day Temporal Compositing",
    "5. Multi-Temporal Feature Extraction",
    "6. ML Crop Classification (RF / XGBoost)",
    "7. Phenology & Growth-Stage Detection",
    "8. Stage-Aware Moisture Stress Fusion",
    "9. 8-Day Water Balance Modeling",
    "10. AI Irrigation Advisory Generation",
]


def _serialize_field_properties(field: Dict[str, Any], is_live: bool) -> Dict[str, Any]:
    latest = field["epochs"][-1]
    obs_prov = "Actual Satellite Observation" if is_live else "Demonstration Dataset"
    return {
        "field_id": field["field_id"],
        "farmer_cluster": field["farmer_cluster"],
        "canal_reach": field["canal_reach"],
        "area_ha": field["area_ha"],
        "actual_crop": field["actual_crop"],
        "predicted_crop": field["predicted_crop"],
        "classification_confidence": field["classification_confidence"],
        "growth_stage": field["growth_stage"],
        "days_after_sowing": field["days_after_sowing"],
        "sos_date": field["sos_date"],
        "peak_vegetation_date": field["peak_vegetation_date"],
        "expected_growth_duration_days": field["expected_growth_duration_days"],
        "ndvi": latest["ndvi"],
        "evi": latest["evi"],
        "ndwi": latest["ndwi"],
        "vci": latest["vci"],
        "ndvi_anomaly": latest["ndvi_anomaly"],
        "evi_anomaly": latest["evi_anomaly"],
        "sar_vv_db": latest["vv_filtered_db"],
        "sar_vh_db": latest["vh_filtered_db"],
        "sar_vh_vv_ratio": latest["vh_vv_ratio"],
        "sar_temporal_delta_db": field["sar_temporal_delta_db"],
        "cloud_cover_pct": latest["cloud_cover_pct"],
        "sar_fallback_active": field["sar_fallback_active"],
        "stress_category": field["stress_category"],
        "stress_score": field["stress_score"],
        "stress_color": field["stress_color"],
        "kc": field["kc"],
        "et0_mm_8day": field["et0_mm_8day"],
        "etc_mm_8day": field["etc_mm_8day"],
        "effective_rainfall_mm_8day": field["effective_rainfall_mm_8day"],
        "soil_water_available_mm": field["soil_water_available_mm"],
        "prev_deficit_mm": field["prev_deficit_mm"],
        "water_deficit_mm": field["water_deficit_mm"],
        "recommended_irrigation_mm": field["recommended_irrigation_mm"],
        "advisory_category": field["advisory_category"],
        "priority_level": field["priority_level"],
        "advisory_explanation": field["advisory_explanation"],
        "provenance_map": {
            "satellite_indices": obs_prov,
            "crop_classification": "Trained ML Model",
            "phenology_stage": "Rule-Based Estimation",
            "moisture_stress": "Rule-Based Estimation",
            "water_deficit": "Rule-Based Estimation",
            "irrigation_advisory": "Rule-Based Estimation",
        },
    }


@lru_cache(maxsize=24)
def _run_cached_pipeline(
    region_id: str,
    season: str,
    date_start: str,
    date_end: str,
    satellite_source: str,
    model_type: str,
    stress_sensitivity: float,
    kc_adjustment: float,
    prefer_live_satellite: bool,
) -> Dict[str, Any]:
    req = AnalysisRequest(
        region_id=region_id,
        season=season,
        date_start=date_start,
        date_end=date_end,
        satellite_source=satellite_source,
        model_type=model_type,  # type: ignore[arg-type]
        stress_sensitivity=stress_sensitivity,
        kc_adjustment=kc_adjustment,
        prefer_live_satellite=prefer_live_satellite,
    )

    raw, acq_meta = acquire_satellite_data(req)
    preprocessed = preprocess_observations(raw)
    composited = composite_and_gap_fill(preprocessed)
    featured = extract_features(composited)
    classified, cls_summary = classify_crops(featured, model_type=req.model_type)
    pheno = detect_phenology(classified)
    stressed = detect_moisture_stress(pheno, sensitivity=req.stress_sensitivity)
    water_bal = compute_water_balance(stressed, kc_adjustment=req.kc_adjustment)
    advised = generate_advisories(water_bal)

    is_live = acq_meta["data_mode"] == "LIVE SATELLITE DATA"
    serialized_fields = [_serialize_field_properties(f, is_live) for f in advised["fields"]]

    return {
        "request": req.model_dump(),
        "status": {
            "data_mode": acq_meta["data_mode"],
            "gee_authenticated": acq_meta["gee_authenticated"],
            "reason": acq_meta["reason"],
            "last_updated": acq_meta["last_updated"],
            "pipeline_stages_completed": PIPELINE_STAGE_NAMES,
        },
        "region": advised["region"],
        "season": advised["season"],
        "weather_series": advised["weather_series"],
        "observations": acq_meta["observations"],
        "classification_summary": cls_summary,
        "stress_thresholds": advised["stress_thresholds"],
        "water_balance_meta": advised["water_balance_meta"],
        "advisory_disclaimer": advised["advisory_disclaimer"],
        "raw_fields": advised["fields"],
        "fields": serialized_fields,
    }


def run_pipeline(
    request: Optional[AnalysisRequest] = None,
    bypass_cache: bool = False,
) -> Dict[str, Any]:
    req = request or AnalysisRequest()
    if bypass_cache:
        _run_cached_pipeline.cache_clear()
    result = _run_cached_pipeline(
        region_id=req.region_id if req.region_id in PILOT_REGIONS else "bardhaman_dvc",
        season=req.season,
        date_start=req.date_start,
        date_end=req.date_end,
        satellite_source=req.satellite_source,
        model_type=req.model_type,
        stress_sensitivity=round(req.stress_sensitivity, 2),
        kc_adjustment=round(req.kc_adjustment, 2),
        prefer_live_satellite=req.prefer_live_satellite,
    )
    if req.crop_filter and req.crop_filter != "All Crops":
        filtered_fields = [
            f for f in result["fields"] if f["predicted_crop"] == req.crop_filter
        ]
        filtered_raw = [
            f for f in result["raw_fields"] if f["predicted_crop"] == req.crop_filter
        ]
        if filtered_fields:
            copied = dict(result)
            copied["fields"] = filtered_fields
            copied["raw_fields"] = filtered_raw
            return copied
    return result


def build_geojson(pipeline_result: Dict[str, Any]) -> Dict[str, Any]:
    raw_by_id = {f["field_id"]: f["geometry"] for f in pipeline_result["raw_fields"]}
    features = []
    for props in pipeline_result["fields"]:
        features.append(
            {
                "type": "Feature",
                "id": props["field_id"],
                "geometry": raw_by_id[props["field_id"]],
                "properties": props,
            }
        )
    return {
        "type": "FeatureCollection",
        "metadata": {
            "region": pipeline_result["region"]["name"],
            "season": pipeline_result["season"],
            "data_mode": pipeline_result["status"]["data_mode"],
            "generated_at": pipeline_result["status"]["last_updated"],
        },
        "features": features,
    }


def build_overview_payload(pipeline_result: Dict[str, Any]) -> Dict[str, Any]:
    fields = pipeline_result["fields"]
    raw_fields = pipeline_result["raw_fields"]
    total_area = max(0.01, sum(f["area_ha"] for f in fields))

    # Crop distribution
    crop_groups: Dict[str, List[Dict[str, Any]]] = defaultdict(list)
    for f in fields:
        crop_groups[f["predicted_crop"]].append(f)
    crop_dist = [
        {
            "crop_type": crop,
            "field_count": len(grp),
            "area_ha": round(sum(x["area_ha"] for x in grp), 2),
            "area_pct": round(100.0 * sum(x["area_ha"] for x in grp) / total_area, 1),
            "avg_confidence": round(
                sum(x["classification_confidence"] for x in grp) / len(grp), 3
            ),
        }
        for crop, grp in sorted(
            crop_groups.items(), key=lambda kv: sum(x["area_ha"] for x in kv[1]), reverse=True
        )
    ]

    # Stress distribution
    stress_order = ["Healthy", "Mild Stress", "Moderate Stress", "Severe Stress"]
    stress_dist = []
    stress_pct_map: Dict[str, float] = {}
    for cat in stress_order:
        grp = [f for f in fields if f["stress_category"] == cat]
        area = round(sum(x["area_ha"] for x in grp), 2)
        pct = round(100.0 * area / total_area, 1)
        stress_pct_map[cat] = pct
        stress_dist.append(
            {
                "category": cat,
                "color": STRESS_COLORS[cat],
                "field_count": len(grp),
                "area_ha": area,
                "area_pct": pct,
            }
        )

    # Growth stage distribution
    stage_dist = []
    for st in STAGES_ORDERED:
        grp = [f for f in fields if f["growth_stage"] == st]
        area = round(sum(x["area_ha"] for x in grp), 2)
        stage_dist.append(
            {
                "stage": st,
                "field_count": len(grp),
                "area_ha": area,
                "area_pct": round(100.0 * area / total_area, 1),
            }
        )

    # 8-day water deficit trend aggregated across fields
    num_epochs = len(raw_fields[0]["epochs"]) if raw_fields else 0
    wb_trend = []
    for e_idx in range(num_epochs):
        ep_slice = [rf["epochs"][e_idx] for rf in raw_fields]
        wb_trend.append(
            {
                "period_label": ep_slice[0]["epoch_label"],
                "date": ep_slice[0]["date"],
                "etc_mm": round(float(np.mean([e["etc_mm"] for e in ep_slice])), 2),
                "effective_rainfall_mm": round(
                    float(np.mean([e["effective_rainfall_mm"] for e in ep_slice])), 2
                ),
                "water_deficit_mm": round(
                    float(np.mean([e["water_deficit_mm"] for e in ep_slice])), 2
                ),
                "irrigation_req_mm": round(
                    float(np.mean([e["irrigation_req_mm"] for e in ep_slice])), 2
                ),
                "soil_moisture_mm": round(
                    float(np.mean([e["soil_water_available_mm"] for e in ep_slice])), 1
                ),
            }
        )

    mean_deficit = round(
        sum(f["water_deficit_mm"] * f["area_ha"] for f in fields) / total_area, 2
    )
    # 1 mm over 1 ha = 10 m^3
    total_vol_m3 = round(
        sum(f["recommended_irrigation_mm"] * f["area_ha"] * 10.0 for f in fields), 0
    )
    urgent_fields = [
        f for f in fields if f["advisory_category"] == "Urgent Irrigation Required"
    ]
    alerts = [
        {
            "field_id": f["field_id"],
            "crop_type": f["predicted_crop"],
            "growth_stage": f["growth_stage"],
            "stress_category": f["stress_category"],
            "water_deficit_mm": f["water_deficit_mm"],
            "advisory_category": f["advisory_category"],
            "canal_reach": f["canal_reach"],
            "message": f"{f['field_id']} ({f['predicted_crop']} — {f['growth_stage']}) requires {f['recommended_irrigation_mm']:.1f} mm irrigation ({f['water_deficit_mm']:.1f} mm deficit).",
        }
        for f in sorted(
            fields, key=lambda x: (x["stress_score"], x["water_deficit_mm"]), reverse=True
        )[:8]
        if f["stress_category"] in ("Severe Stress", "Moderate Stress")
    ]

    return {
        "status": pipeline_result["status"],
        "region": pipeline_result["region"],
        "season": pipeline_result["season"],
        "kpis": {
            "total_area_ha": round(total_area, 1),
            "monitored_fields": len(fields),
            "detected_crop_types": len(crop_groups),
            "healthy_area_pct": stress_pct_map["Healthy"],
            "mild_stress_pct": stress_pct_map["Mild Stress"],
            "moderate_stress_pct": stress_pct_map["Moderate Stress"],
            "severe_stress_pct": stress_pct_map["Severe Stress"],
            "mean_water_deficit_mm": mean_deficit,
            "total_irrigation_volume_m3": total_vol_m3,
            "urgent_fields_count": len(urgent_fields),
        },
        "crop_distribution": crop_dist,
        "stress_distribution": stress_dist,
        "growth_stage_distribution": stage_dist,
        "water_deficit_trend": wb_trend,
        "recent_observations": pipeline_result["observations"],
        "critical_alerts": alerts,
    }


def build_stress_evaluation(pipeline_result: Dict[str, Any]) -> Dict[str, Any]:
    """Compare rule-based stress fusion against independent NDVI/NDWI soil-deficit proxy labels."""
    fields = pipeline_result["fields"]
    # Honest proxy comparison (explicitly labeled as rule-consistency benchmark, not field ground truth)
    y_true_proxy = []
    y_pred = [f["stress_category"] for f in fields]
    for f in fields:
        if f["ndvi_anomaly"] <= -0.18 or f["ndwi"] <= -0.02:
            y_true_proxy.append("Severe Stress")
        elif f["ndvi_anomaly"] <= -0.10 or f["ndwi"] <= 0.08:
            y_true_proxy.append("Moderate Stress")
        elif f["ndvi_anomaly"] <= -0.04 or f["ndwi"] <= 0.16:
            y_true_proxy.append("Mild Stress")
        else:
            y_true_proxy.append("Healthy")

    metrics = compute_classification_metrics(y_true_proxy, y_pred)
    return {
        "has_ground_truth_labels": False,
        "note": (
            "In demonstration mode, plot-level tensiometer/gravimetric ground-truth labels are not bundled; "
            "metrics below measure agreement between multi-sensor SAR+Optical fusion and optical-only anomaly baselines."
        ),
        "baseline_agreement_pct": round(100.0 * metrics["accuracy"], 1),
        "precision_weighted": round(float(metrics["precision_weighted"]), 3),
        "recall_weighted": round(float(metrics["recall_weighted"]), 3),
        "f1_weighted": round(float(metrics["f1_weighted"]), 3),
        "sar_assisted_fields_count": sum(1 for f in fields if f["sar_fallback_active"]),
    }
