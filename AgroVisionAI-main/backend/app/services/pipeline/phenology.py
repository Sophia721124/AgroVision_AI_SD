"""Stage 7: Crop Phenology & Growth-Stage Detection."""

from __future__ import annotations

from datetime import datetime, timedelta
from typing import Any, Dict, List

from app.core.config import CROP_CONFIGS


STAGES_ORDERED = [
    "Sowing/Emergence",
    "Vegetative Growth",
    "Reproductive/Flowering",
    "Maturity",
    "Harvest",
]


def _determine_stage(das: int, stage_durations: Dict[str, int]) -> str:
    elapsed = 0
    for stage in STAGES_ORDERED:
        elapsed += stage_durations[stage]
        if das <= elapsed:
            return stage
    return "Harvest"


def detect_phenology(classified_dataset: Dict[str, Any]) -> Dict[str, Any]:
    """Infer current growth stage, SOS, peak vegetation date, and expected growth duration."""
    updated_fields: List[Dict[str, Any]] = []

    for field in classified_dataset["fields"]:
        crop_name = field.get("predicted_crop", field["actual_crop"])
        crop_cfg = CROP_CONFIGS.get(crop_name, CROP_CONFIGS["Rice/Paddy"])
        stage_durations = crop_cfg.stage_duration_days
        total_duration = sum(stage_durations.values())

        epochs = field["epochs"]
        latest_ep = epochs[-1]
        das = max(1, int(latest_ep["das"]))
        growth_stage = _determine_stage(das, stage_durations)

        # Peak vegetation date from smoothed NDVI trajectory
        peak_ep = max(epochs, key=lambda e: e["ndvi"])
        sowing_dt = datetime.strptime(field["sowing_date"], "%Y-%m-%d")
        sos_date = (sowing_dt + timedelta(days=8)).strftime("%Y-%m-%d")

        # Stage-level timeline intervals for UI visualization
        timeline_segments: List[Dict[str, Any]] = []
        cursor_day = 0
        for stage in STAGES_ORDERED:
            dur = stage_durations[stage]
            seg_start = (sowing_dt + timedelta(days=cursor_day)).strftime("%Y-%m-%d")
            seg_end = (sowing_dt + timedelta(days=cursor_day + dur)).strftime("%Y-%m-%d")
            timeline_segments.append(
                {
                    "stage": stage,
                    "start_date": seg_start,
                    "end_date": seg_end,
                    "duration_days": dur,
                    "kc": crop_cfg.kc_stages[stage],
                    "is_current": stage == growth_stage,
                }
            )
            cursor_day += dur

        new_field = dict(field)
        new_field["growth_stage"] = growth_stage
        new_field["days_after_sowing"] = das
        new_field["sos_date"] = sos_date
        new_field["peak_vegetation_date"] = peak_ep["date"]
        new_field["expected_growth_duration_days"] = total_duration
        new_field["kc"] = crop_cfg.kc_stages[growth_stage]
        new_field["phenology_timeline"] = timeline_segments
        updated_fields.append(new_field)

    out = dict(classified_dataset)
    out["fields"] = updated_fields
    return out
