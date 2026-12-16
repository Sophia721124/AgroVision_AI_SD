"""Stage 8: Growth-Stage-Aware Optical + SAR Moisture Stress Detection."""

from __future__ import annotations

from typing import Any, Dict, List
import numpy as np

from app.core.config import CROP_CONFIGS, DEFAULT_STRESS_THRESHOLDS

STRESS_COLORS = {
    "Healthy": "#16a34a",
    "Mild Stress": "#eab308",
    "Moderate Stress": "#f97316",
    "Severe Stress": "#dc2626",
}

STAGE_SENSITIVITY = {
    "Sowing/Emergence": 0.95,
    "Vegetative Growth": 1.05,
    "Reproductive/Flowering": 1.18,
    "Maturity": 0.85,
    "Harvest": 0.70,
}


def _score_epoch_stress(
    ep: Dict[str, Any],
    crop_name: str,
    stage: str,
    sensitivity: float,
    prev_vh_vv: float,
) -> Dict[str, Any]:
    crop_cfg = CROP_CONFIGS.get(crop_name, CROP_CONFIGS["Rice/Paddy"])
    stage_mult = STAGE_SENSITIVITY.get(stage, 1.0) * sensitivity

    ndvi_anom = ep["ndvi_anomaly"]
    evi_anom = ep["evi_anomaly"]
    ndwi = ep["ndwi"]
    vci = ep["vci"]
    vh_vv = ep["vh_vv_ratio"]
    vh_vv_delta = vh_vv - prev_vh_vv

    # Optical stress index (0 = no stress, 1 = severe stress)
    ndvi_deficit = max(0.0, (-ndvi_anom) / 0.28)
    evi_deficit = max(0.0, (-evi_anom) / 0.24)
    ndwi_deficit = max(0.0, (crop_cfg.optimal_ndwi - ndwi) / 0.34)
    vci_deficit = max(0.0, (68.0 - vci) / 55.0)
    optical_score = 0.35 * ndvi_deficit + 0.15 * evi_deficit + 0.30 * ndwi_deficit + 0.20 * vci_deficit

    # Microwave SAR stress index (VH/VV drop & lower canopy water volume backscatter)
    sar_ratio_deficit = max(0.0, (crop_cfg.optimal_vh_vv_ratio - vh_vv) / 0.16)
    sar_drop_penalty = max(0.0, (-vh_vv_delta) / 0.08)
    sar_score = 0.72 * sar_ratio_deficit + 0.28 * sar_drop_penalty

    # Cloud-aware sensor fusion: during cloudy periods (>=55%), prioritize SAR indicators
    cloudy = ep["cloud_cover_pct"] >= 55.0 or ep.get("sar_gap_filled", False)
    if cloudy:
        raw_score = 0.25 * optical_score + 0.75 * sar_score
    else:
        raw_score = 0.65 * optical_score + 0.35 * sar_score

    composite_score = float(np.clip(raw_score * stage_mult, 0.0, 1.0))

    if composite_score >= 0.62:
        category = "Severe Stress"
    elif composite_score >= 0.40:
        category = "Moderate Stress"
    elif composite_score >= 0.20:
        category = "Mild Stress"
    else:
        category = "Healthy"

    return {
        "stress_score": round(composite_score, 3),
        "stress_category": category,
        "stress_color": STRESS_COLORS[category],
        "sar_fallback_active": cloudy,
    }


def detect_moisture_stress(
    phenology_dataset: Dict[str, Any],
    sensitivity: float = 1.0,
) -> Dict[str, Any]:
    """Compute epoch-by-epoch and current growth-stage-aware moisture stress."""
    updated_fields: List[Dict[str, Any]] = []

    for field in phenology_dataset["fields"]:
        crop_name = field.get("predicted_crop", field["actual_crop"])
        stage = field["growth_stage"]
        epochs = field["epochs"]

        enriched_epochs: List[Dict[str, Any]] = []
        for idx, ep in enumerate(epochs):
            prev_vh_vv = epochs[idx - 1]["vh_vv_ratio"] if idx > 0 else ep["vh_vv_ratio"]
            stress_info = _score_epoch_stress(ep, crop_name, stage, sensitivity, prev_vh_vv)
            ep_out = dict(ep)
            ep_out.update(stress_info)
            enriched_epochs.append(ep_out)

        latest = enriched_epochs[-1]
        new_field = dict(field)
        new_field["epochs"] = enriched_epochs
        new_field["stress_score"] = latest["stress_score"]
        new_field["stress_category"] = latest["stress_category"]
        new_field["stress_color"] = latest["stress_color"]
        new_field["sar_fallback_active"] = latest["sar_fallback_active"]
        updated_fields.append(new_field)

    thresholds = {
        k: round(v / sensitivity if "anomaly" in k else v, 4)
        for k, v in DEFAULT_STRESS_THRESHOLDS.items()
    }
    thresholds["sensitivity_multiplier"] = sensitivity

    out = dict(phenology_dataset)
    out["fields"] = updated_fields
    out["stress_thresholds"] = thresholds
    return out
