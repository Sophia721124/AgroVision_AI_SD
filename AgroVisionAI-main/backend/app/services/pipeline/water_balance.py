"""Stage 9: 8-Day Crop Water Balance & Deficit Estimation Engine.

Implements ETc = Kc * ET0 with effective rainfall, simplified root-zone soil water
storage, carry-over previous-period deficit, and known canal irrigation inputs.
Strictly clamps irrigation requirements to >= 0 (never treats excess moisture as
positive irrigation demand).
"""

from __future__ import annotations

from typing import Any, Dict, List
import numpy as np

from app.core.config import CROP_CONFIGS


WATER_BALANCE_ASSUMPTIONS = [
    "Reference evapotranspiration (ET0) is aggregated into 8-day totals from ERA5-Land meteorological grids.",
    "Crop evapotranspiration follows FAO-56 single crop coefficient formulation: ETc = Kc × ET0.",
    "Effective rainfall uses a simplified USDA-SCS approximation: 0.78 × Rainfall for events <= 40 mm, capped to account for surface runoff.",
    "Root-zone available soil water is bounded between region-specific wilting point and field capacity adjusted by crop root depth.",
    "Canal irrigation inputs are estimated by canal reach (Head/Middle/Tail) where ground metering is unavailable.",
]

WATER_BALANCE_LIMITATIONS = [
    "Simplified bucket model does not resolve sub-daily capillary rise, deep percolation lag, or plot-level bund seepage.",
    "Tail-end canal delivery schedules may differ from nominal reach averages during rotational releases.",
    "Recommendations are decision-support estimates and require on-ground soil moisture / canal gauge verification before sluice operation.",
]


def _effective_rainfall(rain_mm: float) -> float:
    if rain_mm <= 0.0:
        return 0.0
    if rain_mm <= 40.0:
        return round(0.78 * rain_mm, 2)
    return round(31.2 + 0.55 * (rain_mm - 40.0), 2)


def compute_water_balance(
    stressed_dataset: Dict[str, Any],
    kc_adjustment: float = 1.0,
) -> Dict[str, Any]:
    """Run sequential 8-day water balance across all fields."""
    region_meta = stressed_dataset["region"]
    fc_mm = float(region_meta["field_capacity_mm"])
    wp_mm = float(region_meta["wilting_point_mm"])
    taw_base = max(40.0, fc_mm - wp_mm)

    updated_fields: List[Dict[str, Any]] = []

    for field in stressed_dataset["fields"]:
        crop_name = field.get("predicted_crop", field["actual_crop"])
        crop_cfg = CROP_CONFIGS.get(crop_name, CROP_CONFIGS["Rice/Paddy"])
        kc = round(float(field["kc"]) * kc_adjustment, 3)

        # Effective root-zone storage scaled modestly by crop root depth
        taw_mm = taw_base * min(1.2, max(0.65, crop_cfg.root_depth_m / 0.85))
        readily_available = taw_mm * crop_cfg.depletion_fraction

        # Start season near 78% of TAW
        soil_water = taw_mm * 0.78
        prev_deficit = 0.0
        epochs_wb: List[Dict[str, Any]] = []

        total_epochs = len(field["epochs"])
        for idx, ep in enumerate(field["epochs"]):
            et0_8d = float(ep["et0_mm"])
            etc_8d = round(kc * et0_8d, 2)
            eff_rain = _effective_rainfall(float(ep["rainfall_mm"]))

            # Known/estimated canal irrigation distributed across active mid-season epochs
            irrig_input = 0.0
            if 2 <= idx <= total_epochs - 2 and field["canal_irrigation_mm"] > 0:
                irrig_input = round(field["canal_irrigation_mm"] / 4.0, 2)

            # Stress feedback reduces actual ET when moisture falls below readily available threshold
            stress_factor = float(ep.get("stress_score", 0.2))
            soil_availability_factor = float(np.clip(1.0 - 0.35 * stress_factor, 0.55, 1.0))

            # Effective water supply = effective rainfall + soil moisture above stress floor + canal input
            accessible_soil = max(0.0, soil_water - (taw_mm - readily_available) * 0.55)
            effective_supply = eff_rain + irrig_input + accessible_soil * 0.42

            # Deficit = Crop Water Demand - Effective Water Supply
            raw_deficit = etc_8d - effective_supply + 0.25 * prev_deficit
            # Clamp negative water deficit when computing irrigation requirement (never negative irrigation!)
            water_deficit_mm = round(max(0.0, raw_deficit), 2)

            # Update soil water bucket
            actual_et = round(min(etc_8d * soil_availability_factor, eff_rain + irrig_input + soil_water), 2)
            soil_water = float(np.clip(soil_water + eff_rain + irrig_input - actual_et, 8.0, taw_mm))
            # Reflect persistent stress in soil moisture readout
            soil_water = float(np.clip(soil_water * (1.0 - 0.12 * stress_factor), 6.0, taw_mm))

            ep_out = dict(ep)
            ep_out["etc_mm"] = etc_8d
            ep_out["effective_rainfall_mm"] = eff_rain
            ep_out["actual_et_mm"] = actual_et
            ep_out["soil_water_available_mm"] = round(soil_water, 1)
            ep_out["prev_deficit_mm"] = round(prev_deficit, 2)
            ep_out["water_deficit_mm"] = water_deficit_mm
            ep_out["irrigation_req_mm"] = round(max(0.0, water_deficit_mm), 2)
            epochs_wb.append(ep_out)

            prev_deficit = water_deficit_mm

        latest = epochs_wb[-1]
        new_field = dict(field)
        new_field["epochs"] = epochs_wb
        new_field["kc"] = kc
        new_field["et0_mm_8day"] = latest["et0_mm"]
        new_field["etc_mm_8day"] = latest["etc_mm"]
        new_field["effective_rainfall_mm_8day"] = latest["effective_rainfall_mm"]
        new_field["soil_water_available_mm"] = latest["soil_water_available_mm"]
        new_field["prev_deficit_mm"] = latest["prev_deficit_mm"]
        new_field["water_deficit_mm"] = latest["water_deficit_mm"]
        updated_fields.append(new_field)

    out = dict(stressed_dataset)
    out["fields"] = updated_fields
    out["water_balance_meta"] = {
        "formula": "ETc = Kc × ET0; Water Deficit = max(0, Crop Water Demand - Effective Water Supply)",
        "assumptions": WATER_BALANCE_ASSUMPTIONS,
        "limitations": WATER_BALANCE_LIMITATIONS,
    }
    return out
