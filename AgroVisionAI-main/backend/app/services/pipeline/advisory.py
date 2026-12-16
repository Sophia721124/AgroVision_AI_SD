"""Stage 10: AI Irrigation Advisory Engine & Report Exporters."""

from __future__ import annotations

import csv
import io
from typing import Any, Dict, List


ADVISORY_DISCLAIMER = (
    "Decision-support advisory only: estimates are derived from satellite indices, "
    "modelled crop water balance (ETc = Kc × ET0), and configurable thresholds. "
    "Verify soil moisture and canal delivery schedules in the field prior to irrigation release."
)


def generate_advisories(water_balance_dataset: Dict[str, Any]) -> Dict[str, Any]:
    """Translate water deficit, growth stage, and stress severity into actionable irrigation advisories."""
    updated_fields: List[Dict[str, Any]] = []

    for field in water_balance_dataset["fields"]:
        latest = field["epochs"][-1]
        ndvi_val = float(latest["ndvi"])
        ndwi_val = float(latest["ndwi"])
        vh_vv_val = float(latest["vh_vv_ratio"])
        crop = field.get("predicted_crop", field["actual_crop"])
        stage = field["growth_stage"]
        stress = field["stress_category"]
        deficit = float(field["water_deficit_mm"])
        eff_rain = float(field["effective_rainfall_mm_8day"])
        soil_avail = float(field["soil_water_available_mm"])
        kc = float(field["kc"])
        sar_note = (
            " (SAR VH/VV backscatter used to compensate optical cloud cover)"
            if field.get("sar_fallback_active")
            else ""
        )

        # Harvest-stage crops rarely require fresh irrigation unless severe anomaly
        if stage == "Harvest" and stress != "Severe Stress":
            category = "No Irrigation Required"
            priority = "Low"
            rec_mm = 0.0
            explanation = (
                f"{crop} is in {stage} stage (Kc={kc:.2f}) with {deficit:.1f} mm 8-day deficit. "
                f"Withholding irrigation supports dry-down and harvest readiness."
            )
        elif stress == "Severe Stress" or deficit >= 24.0:
            category = "Urgent Irrigation Required"
            priority = "Critical"
            rec_mm = round(max(18.0, deficit * 1.10), 1)
            explanation = (
                f"Severe moisture stress detected during {stage} stage of {crop} "
                f"(NDVI={ndvi_val:.2f}, NDWI={ndwi_val:.2f}, VH/VV={vh_vv_val:.2f}{sar_note}). "
                f"8-day water deficit is {deficit:.1f} mm with only {eff_rain:.1f} mm effective rain and "
                f"{soil_avail:.1f} mm available soil water. Immediate {rec_mm:.1f} mm release advised."
            )
        elif stress == "Moderate Stress" or deficit >= 13.0:
            category = "Irrigation Recommended"
            priority = "High"
            rec_mm = round(max(10.0, deficit * 1.0), 1)
            explanation = (
                f"Moderate moisture stress in {crop} ({stage}, Kc={kc:.2f}) with 8-day deficit of "
                f"{deficit:.1f} mm and {soil_avail:.1f} mm root-zone storage{sar_note}. "
                f"Schedule {rec_mm:.1f} mm supplemental irrigation within 48–72 hours."
            )
        elif stress == "Mild Stress" or deficit >= 5.0:
            category = "Irrigation Monitoring Required"
            priority = "Moderate"
            rec_mm = round(max(0.0, deficit * 0.75), 1)
            explanation = (
                f"Mild early-stage stress signals in {crop} ({stage}); 8-day deficit is {deficit:.1f} mm "
                f"against {eff_rain:.1f} mm effective rainfall. Monitor canal turn and re-evaluate in 4 days."
            )
        else:
            category = "No Irrigation Required"
            priority = "Low"
            rec_mm = 0.0
            explanation = (
                f"{crop} ({stage}) shows healthy canopy vigor (NDVI={ndvi_val:.2f}, NDWI={ndwi_val:.2f}) "
                f"with sufficient soil water ({soil_avail:.1f} mm) and low 8-day deficit ({deficit:.1f} mm)."
            )

        new_field = dict(field)
        new_field["recommended_irrigation_mm"] = rec_mm
        new_field["advisory_category"] = category
        new_field["priority_level"] = priority
        new_field["advisory_explanation"] = explanation
        updated_fields.append(new_field)

    out = dict(water_balance_dataset)
    out["fields"] = updated_fields
    out["advisory_disclaimer"] = ADVISORY_DISCLAIMER
    return out


def build_advisory_csv(fields: List[Dict[str, Any]]) -> str:
    """Export field-level irrigation advisories to CSV."""
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(
        [
            "field_id",
            "farmer_cluster",
            "canal_reach",
            "area_ha",
            "predicted_crop",
            "classification_confidence",
            "growth_stage",
            "ndvi",
            "ndwi",
            "sar_vv_db",
            "sar_vh_db",
            "sar_vh_vv_ratio",
            "stress_category",
            "kc",
            "etc_mm_8day",
            "effective_rainfall_mm_8day",
            "soil_water_available_mm",
            "water_deficit_mm",
            "recommended_irrigation_mm",
            "advisory_category",
            "priority_level",
            "advisory_explanation",
        ]
    )
    for f in fields:
        writer.writerow(
            [
                f["field_id"],
                f["farmer_cluster"],
                f["canal_reach"],
                f["area_ha"],
                f["predicted_crop"],
                f["classification_confidence"],
                f["growth_stage"],
                f["ndvi"],
                f["ndwi"],
                f["sar_vv_db"],
                f["sar_vh_db"],
                f["sar_vh_vv_ratio"],
                f["stress_category"],
                f["kc"],
                f["etc_mm_8day"],
                f["effective_rainfall_mm_8day"],
                f["soil_water_available_mm"],
                f["water_deficit_mm"],
                f["recommended_irrigation_mm"],
                f["advisory_category"],
                f["priority_level"],
                f["advisory_explanation"],
            ]
        )
    return output.getvalue()
