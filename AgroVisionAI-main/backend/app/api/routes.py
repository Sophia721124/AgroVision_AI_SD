"""REST API endpoints for AgroVision AI."""

from __future__ import annotations

from collections import defaultdict
import json
from typing import Any, Dict, List, Literal, Optional

from fastapi import APIRouter, HTTPException, Query
from fastapi.responses import Response

from app.core.config import (
    CROP_CONFIGS,
    PILOT_REGIONS,
    SATELLITE_SOURCES,
    SEASONS,
    settings,
)
from app.schemas.models import (
    Agro3DInsightsResponse,
    AnalysisRequest,
    CropClassificationResponse,
    DashboardOverviewResponse,
    FieldDetailResponse,
    IrrigationAdvisoryResponse,
    ModelPerformanceResponse,
    PhenologyResponse,
    StressCurrentResponse,
    StressTimeseriesResponse,
    WaterDeficitResponse,
)
from app.services.agro_3d import build_agro_3d_insights
from app.services.pipeline.advisory import build_advisory_csv
from app.services.pipeline.orchestrator import (
    build_geojson,
    build_overview_payload,
    build_stress_evaluation,
    run_pipeline,
)
from app.services.pipeline.phenology import STAGES_ORDERED
from app.services.pipeline.stress import STRESS_COLORS

router = APIRouter(prefix="/api", tags=["AgroVision AI"])


def _build_request(
    region_id: str = "bardhaman_dvc",
    season: str = "Rabi 2025-26",
    crop_filter: Optional[str] = None,
    date_start: str = "2025-11-01",
    date_end: str = "2026-02-28",
    satellite_source: str = SATELLITE_SOURCES[0],
    model_type: Literal["random_forest", "xgboost"] = "random_forest",
    stress_sensitivity: float = 1.0,
    kc_adjustment: float = 1.0,
    prefer_live_satellite: bool = False,
) -> AnalysisRequest:
    return AnalysisRequest(
        region_id=region_id,
        season=season,
        crop_filter=crop_filter,
        date_start=date_start,
        date_end=date_end,
        satellite_source=satellite_source,
        model_type=model_type,
        stress_sensitivity=stress_sensitivity,
        kc_adjustment=kc_adjustment,
        prefer_live_satellite=prefer_live_satellite,
    )


@router.get("/health")
def health_check() -> Dict[str, Any]:
    return {
        "status": "healthy",
        "service": "AgroVision AI Backend",
        "environment": settings.app_env,
        "gee_configured": settings.is_gee_configured(),
        "default_data_mode": settings.default_data_mode,
    }


@router.get("/meta")
def get_metadata() -> Dict[str, Any]:
    return {
        "regions": [
            {
                "id": r.id,
                "name": r.name,
                "district": r.district,
                "state": r.state,
                "canal_command": r.canal_command,
                "center_lat": r.center_lat,
                "center_lon": r.center_lon,
                "soil_type": r.soil_type,
                "description": r.description,
            }
            for r in PILOT_REGIONS.values()
        ],
        "seasons": SEASONS,
        "crops": ["All Crops", *list(CROP_CONFIGS.keys())],
        "crop_configs": {
            name: {
                "kc_stages": cfg.kc_stages,
                "stage_duration_days": cfg.stage_duration_days,
                "peak_ndvi": cfg.peak_ndvi,
                "optimal_ndwi": cfg.optimal_ndwi,
                "root_depth_m": cfg.root_depth_m,
            }
            for name, cfg in CROP_CONFIGS.items()
        },
        "satellite_sources": SATELLITE_SOURCES,
        "gee_configured": settings.is_gee_configured(),
    }


@router.get("/dashboard/overview", response_model=DashboardOverviewResponse)
def get_dashboard_overview(
    region_id: str = Query("bardhaman_dvc"),
    season: str = Query("Rabi 2025-26"),
    crop_filter: Optional[str] = Query(None),
    date_start: str = Query("2025-11-01"),
    date_end: str = Query("2026-02-28"),
    satellite_source: str = Query(SATELLITE_SOURCES[0]),
    model_type: Literal["random_forest", "xgboost"] = Query("random_forest"),
    stress_sensitivity: float = Query(1.0, ge=0.6, le=1.5),
    kc_adjustment: float = Query(1.0, ge=0.75, le=1.25),
    prefer_live_satellite: bool = Query(False),
) -> Dict[str, Any]:
    req = _build_request(
        region_id,
        season,
        crop_filter,
        date_start,
        date_end,
        satellite_source,
        model_type,
        stress_sensitivity,
        kc_adjustment,
        prefer_live_satellite,
    )
    res = run_pipeline(req)
    return build_overview_payload(res)


@router.get("/crops/classification", response_model=CropClassificationResponse)
def get_crop_classification(
    region_id: str = Query("bardhaman_dvc"),
    season: str = Query("Rabi 2025-26"),
    crop_filter: Optional[str] = Query(None),
    date_start: str = Query("2025-11-01"),
    date_end: str = Query("2026-02-28"),
    satellite_source: str = Query(SATELLITE_SOURCES[0]),
    model_type: Literal["random_forest", "xgboost"] = Query("random_forest"),
    prefer_live_satellite: bool = Query(False),
) -> Dict[str, Any]:
    req = _build_request(
        region_id=region_id,
        season=season,
        crop_filter=crop_filter,
        date_start=date_start,
        date_end=date_end,
        satellite_source=satellite_source,
        model_type=model_type,
        prefer_live_satellite=prefer_live_satellite,
    )
    res = run_pipeline(req)
    overview = build_overview_payload(res)
    cls_sum = res["classification_summary"]
    return {
        "status": res["status"],
        "model_used": cls_sum["active_evaluation"]["model_name"],
        "provenance": "Trained ML Model",
        "feature_names": cls_sum["feature_names"],
        "crop_stats": overview["crop_distribution"],
        "evaluation": cls_sum["active_evaluation"],
        "geojson": build_geojson(res),
    }


@router.get("/crops/phenology", response_model=PhenologyResponse)
def get_crop_phenology(
    region_id: str = Query("bardhaman_dvc"),
    season: str = Query("Rabi 2025-26"),
    crop_filter: Optional[str] = Query(None),
    date_start: str = Query("2025-11-01"),
    date_end: str = Query("2026-02-28"),
    satellite_source: str = Query(SATELLITE_SOURCES[0]),
    prefer_live_satellite: bool = Query(False),
) -> Dict[str, Any]:
    req = _build_request(
        region_id=region_id,
        season=season,
        crop_filter=crop_filter,
        date_start=date_start,
        date_end=date_end,
        satellite_source=satellite_source,
        prefer_live_satellite=prefer_live_satellite,
    )
    res = run_pipeline(req)
    overview = build_overview_payload(res)
    raw_fields = res["raw_fields"]

    # Average multi-temporal vegetation curve across selected fields
    num_epochs = len(raw_fields[0]["epochs"]) if raw_fields else 0
    veg_ts = []
    for i in range(num_epochs):
        slice_ep = [rf["epochs"][i] for rf in raw_fields]
        veg_ts.append(
            {
                "date": slice_ep[0]["date"],
                "epoch_label": slice_ep[0]["epoch_label"],
                "ndvi": round(sum(e["ndvi"] for e in slice_ep) / len(slice_ep), 4),
                "historical_ndvi": round(
                    sum(e["hist_ndvi_ref"] for e in slice_ep) / len(slice_ep), 4
                ),
                "evi": round(sum(e["evi"] for e in slice_ep) / len(slice_ep), 4),
                "ndwi": round(sum(e["ndwi"] for e in slice_ep) / len(slice_ep), 4),
                "sar_vh_vv": round(
                    sum(e["vh_vv_ratio"] for e in slice_ep) / len(slice_ep), 4
                ),
            }
        )

    # Crop-specific configurable phenology calendars
    crop_timelines = []
    for crop_name, cfg in CROP_CONFIGS.items():
        cum_day = 0
        stages = []
        for st in STAGES_ORDERED:
            dur = cfg.stage_duration_days[st]
            stages.append(
                {
                    "stage": st,
                    "start_day": cum_day,
                    "end_day": cum_day + dur,
                    "duration_days": dur,
                    "kc": cfg.kc_stages[st],
                }
            )
            cum_day += dur
        crop_timelines.append(
            {
                "crop_type": crop_name,
                "total_duration_days": cum_day,
                "peak_ndvi": cfg.peak_ndvi,
                "stages": stages,
            }
        )

    field_phenology = [
        {
            "field_id": f["field_id"],
            "predicted_crop": f["predicted_crop"],
            "growth_stage": f["growth_stage"],
            "days_after_sowing": f["days_after_sowing"],
            "sos_date": f["sos_date"],
            "peak_vegetation_date": f["peak_vegetation_date"],
            "expected_growth_duration_days": f["expected_growth_duration_days"],
            "ndvi": f["ndvi"],
            "kc": f["kc"],
        }
        for f in res["fields"]
    ]

    return {
        "status": res["status"],
        "provenance": "Rule-Based Estimation",
        "stage_distribution": overview["growth_stage_distribution"],
        "crop_timelines": crop_timelines,
        "vegetation_timeseries": veg_ts,
        "field_phenology": field_phenology,
    }


@router.get("/stress/current", response_model=StressCurrentResponse)
def get_stress_current(
    region_id: str = Query("bardhaman_dvc"),
    season: str = Query("Rabi 2025-26"),
    crop_filter: Optional[str] = Query(None),
    date_start: str = Query("2025-11-01"),
    date_end: str = Query("2026-02-28"),
    satellite_source: str = Query(SATELLITE_SOURCES[0]),
    stress_sensitivity: float = Query(1.0, ge=0.6, le=1.5),
    prefer_live_satellite: bool = Query(False),
) -> Dict[str, Any]:
    req = _build_request(
        region_id=region_id,
        season=season,
        crop_filter=crop_filter,
        date_start=date_start,
        date_end=date_end,
        satellite_source=satellite_source,
        stress_sensitivity=stress_sensitivity,
        prefer_live_satellite=prefer_live_satellite,
    )
    res = run_pipeline(req)
    overview = build_overview_payload(res)
    fields = res["fields"]

    # Stage-wise breakdown
    stage_wise: List[Dict[str, Any]] = []
    for st in STAGES_ORDERED:
        grp = [f for f in fields if f["growth_stage"] == st]
        if not grp:
            continue
        stage_wise.append(
            {
                "stage": st,
                "Healthy": sum(1 for x in grp if x["stress_category"] == "Healthy"),
                "Mild Stress": sum(
                    1 for x in grp if x["stress_category"] == "Mild Stress"
                ),
                "Moderate Stress": sum(
                    1 for x in grp if x["stress_category"] == "Moderate Stress"
                ),
                "Severe Stress": sum(
                    1 for x in grp if x["stress_category"] == "Severe Stress"
                ),
                "total_fields": len(grp),
            }
        )

    return {
        "status": res["status"],
        "provenance": "Rule-Based Estimation",
        "thresholds": res["stress_thresholds"],
        "summary": overview["stress_distribution"],
        "stage_wise_stress": stage_wise,
        "cloudy_sar_assisted_count": sum(1 for f in fields if f["sar_fallback_active"]),
        "fields": fields,
        "geojson": build_geojson(res),
    }


@router.get("/stress/timeseries", response_model=StressTimeseriesResponse)
def get_stress_timeseries(
    region_id: str = Query("bardhaman_dvc"),
    season: str = Query("Rabi 2025-26"),
    crop_filter: Optional[str] = Query(None),
    stress_sensitivity: float = Query(1.0, ge=0.6, le=1.5),
) -> Dict[str, Any]:
    req = _build_request(
        region_id=region_id,
        season=season,
        crop_filter=crop_filter,
        stress_sensitivity=stress_sensitivity,
    )
    res = run_pipeline(req)
    raw_fields = res["raw_fields"]
    num_epochs = len(raw_fields[0]["epochs"]) if raw_fields else 0

    series = []
    for idx in range(num_epochs):
        eps = [rf["epochs"][idx] for rf in raw_fields]
        counts = defaultdict(int)
        for e in eps:
            counts[e["stress_category"]] += 1
        n = max(1, len(eps))
        series.append(
            {
                "date": eps[0]["date"],
                "epoch_label": eps[0]["epoch_label"],
                "healthy_pct": round(100.0 * counts["Healthy"] / n, 1),
                "mild_pct": round(100.0 * counts["Mild Stress"] / n, 1),
                "moderate_pct": round(100.0 * counts["Moderate Stress"] / n, 1),
                "severe_pct": round(100.0 * counts["Severe Stress"] / n, 1),
                "mean_stress_score": round(
                    sum(e["stress_score"] for e in eps) / n, 3
                ),
                "cloud_cover_pct": round(
                    sum(e["cloud_cover_pct"] for e in eps) / n, 1
                ),
                "sar_vh_vv_ratio": round(
                    sum(e["vh_vv_ratio"] for e in eps) / n, 4
                ),
            }
        )

    return {
        "status": res["status"],
        "provenance": "Rule-Based Estimation",
        "series": series,
    }


@router.get("/water-deficit", response_model=WaterDeficitResponse)
def get_water_deficit(
    region_id: str = Query("bardhaman_dvc"),
    season: str = Query("Rabi 2025-26"),
    crop_filter: Optional[str] = Query(None),
    kc_adjustment: float = Query(1.0, ge=0.75, le=1.25),
    stress_sensitivity: float = Query(1.0, ge=0.6, le=1.5),
) -> Dict[str, Any]:
    req = _build_request(
        region_id=region_id,
        season=season,
        crop_filter=crop_filter,
        kc_adjustment=kc_adjustment,
        stress_sensitivity=stress_sensitivity,
    )
    res = run_pipeline(req)
    overview = build_overview_payload(res)
    fields = res["fields"]
    wb_meta = res["water_balance_meta"]

    total_area = max(0.01, sum(f["area_ha"] for f in fields))
    summary = {
        "total_area_ha": round(total_area, 1),
        "mean_etc_mm_8day": round(
            sum(f["etc_mm_8day"] for f in fields) / max(1, len(fields)), 2
        ),
        "mean_effective_rain_mm": round(
            sum(f["effective_rainfall_mm_8day"] for f in fields) / max(1, len(fields)),
            2,
        ),
        "mean_water_deficit_mm": overview["kpis"]["mean_water_deficit_mm"],
        "total_irrigation_volume_m3": overview["kpis"]["total_irrigation_volume_m3"],
        "fields_with_positive_deficit": sum(
            1 for f in fields if f["water_deficit_mm"] > 0
        ),
    }

    field_deficits = [
        {
            "field_id": f["field_id"],
            "canal_reach": f["canal_reach"],
            "predicted_crop": f["predicted_crop"],
            "growth_stage": f["growth_stage"],
            "area_ha": f["area_ha"],
            "kc": f["kc"],
            "et0_mm_8day": f["et0_mm_8day"],
            "etc_mm_8day": f["etc_mm_8day"],
            "effective_rainfall_mm_8day": f["effective_rainfall_mm_8day"],
            "soil_water_available_mm": f["soil_water_available_mm"],
            "prev_deficit_mm": f["prev_deficit_mm"],
            "water_deficit_mm": f["water_deficit_mm"],
            "recommended_irrigation_mm": f["recommended_irrigation_mm"],
            "volume_m3": round(f["recommended_irrigation_mm"] * f["area_ha"] * 10.0, 0),
        }
        for f in sorted(fields, key=lambda x: x["water_deficit_mm"], reverse=True)
    ]

    return {
        "status": res["status"],
        "provenance": "Rule-Based Estimation",
        "formula": wb_meta["formula"],
        "assumptions": wb_meta["assumptions"],
        "limitations": wb_meta["limitations"],
        "command_area_summary": summary,
        "timeseries": overview["water_deficit_trend"],
        "field_deficits": field_deficits,
    }


@router.get("/irrigation/advisory", response_model=IrrigationAdvisoryResponse)
def get_irrigation_advisory(
    region_id: str = Query("bardhaman_dvc"),
    season: str = Query("Rabi 2025-26"),
    crop_filter: Optional[str] = Query(None),
    kc_adjustment: float = Query(1.0, ge=0.75, le=1.25),
    stress_sensitivity: float = Query(1.0, ge=0.6, le=1.5),
) -> Dict[str, Any]:
    req = _build_request(
        region_id=region_id,
        season=season,
        crop_filter=crop_filter,
        kc_adjustment=kc_adjustment,
        stress_sensitivity=stress_sensitivity,
    )
    res = run_pipeline(req)
    fields = res["fields"]

    cats = [
        ("Urgent Irrigation Required", "#dc2626"),
        ("Irrigation Recommended", "#f97316"),
        ("Irrigation Monitoring Required", "#eab308"),
        ("No Irrigation Required", "#16a34a"),
    ]
    total_area = max(0.01, sum(f["area_ha"] for f in fields))
    cat_summary = []
    for cat_name, color in cats:
        grp = [f for f in fields if f["advisory_category"] == cat_name]
        area = round(sum(x["area_ha"] for x in grp), 2)
        cat_summary.append(
            {
                "category": cat_name,
                "color": color,
                "field_count": len(grp),
                "area_ha": area,
                "area_pct": round(100.0 * area / total_area, 1),
                "total_volume_m3": round(
                    sum(x["recommended_irrigation_mm"] * x["area_ha"] * 10.0 for x in grp),
                    0,
                ),
            }
        )

    priority_rank = {"Critical": 0, "High": 1, "Moderate": 2, "Low": 3}
    advisories = sorted(
        fields,
        key=lambda x: (priority_rank[x["priority_level"]], -x["water_deficit_mm"]),
    )

    return {
        "status": res["status"],
        "provenance": "Rule-Based Estimation",
        "disclaimer": res["advisory_disclaimer"],
        "category_summary": cat_summary,
        "advisories": advisories,
        "geojson": build_geojson(res),
    }


@router.get("/fields/{field_id}", response_model=FieldDetailResponse)
def get_field_detail(
    field_id: str,
    region_id: str = Query("bardhaman_dvc"),
    season: str = Query("Rabi 2025-26"),
) -> Dict[str, Any]:
    # Infer region prefix if user navigates directly by field_id
    inferred_region = region_id
    upper_id = field_id.upper()
    if upper_id.startswith("MUR-"):
        inferred_region = "murshidabad_mayurakshi"
    elif upper_id.startswith("HOO-"):
        inferred_region = "hooghly_lower_gangetic"
    elif upper_id.startswith("BAR-"):
        inferred_region = "bardhaman_dvc"

    req = _build_request(region_id=inferred_region, season=season)
    res = run_pipeline(req)

    field_props = next((f for f in res["fields"] if f["field_id"] == field_id), None)
    raw_field = next((f for f in res["raw_fields"] if f["field_id"] == field_id), None)
    if not field_props or not raw_field:
        raise HTTPException(status_code=404, detail=f"Field '{field_id}' not found")

    timeseries = [
        {
            "date": ep["date"],
            "epoch_label": ep["epoch_label"],
            "ndvi": ep["ndvi"],
            "ndvi_historical_avg": ep["hist_ndvi_ref"],
            "evi": ep["evi"],
            "ndwi": ep["ndwi"],
            "vci": ep["vci"],
            "sar_vv_db": ep["vv_filtered_db"],
            "sar_vh_db": ep["vh_filtered_db"],
            "sar_vh_vv_ratio": ep["vh_vv_ratio"],
            "cloud_cover_pct": ep["cloud_cover_pct"],
            "rainfall_mm": ep["rainfall_mm"],
            "et0_mm": ep["et0_mm"],
            "stress_score": ep["stress_score"],
            "water_deficit_mm": ep["water_deficit_mm"],
        }
        for ep in raw_field["epochs"]
    ]

    return {
        "status": res["status"],
        "field": field_props,
        "geometry": raw_field["geometry"],
        "timeseries": timeseries,
    }


@router.get("/models/performance", response_model=ModelPerformanceResponse)
def get_models_performance(
    region_id: str = Query("bardhaman_dvc"),
    season: str = Query("Rabi 2025-26"),
    model_type: Literal["random_forest", "xgboost"] = Query("random_forest"),
) -> Dict[str, Any]:
    req = _build_request(region_id=region_id, season=season, model_type=model_type)
    res = run_pipeline(req)
    cls_sum = res["classification_summary"]
    stress_eval = build_stress_evaluation(res)

    data_availability = [
        {
            "source": "Sentinel-2 MSI (10m Optical)",
            "role": "NDVI, EVI, NDWI, Phenology",
            "status": "Demonstration Composite"
            if not res["status"]["gee_authenticated"]
            else "Live GEE Connected",
            "temporal_cadence": "5-day revisit / 8-day composite",
            "cloud_masked_epochs": sum(
                1 for o in res["observations"] if o["sensor"].startswith("Sentinel-2") and o["sar_gap_filled"]
            ),
        },
        {
            "source": "Sentinel-1 C-Band SAR (10m VV/VH)",
            "role": "Cloud-free canopy structure & moisture proxy",
            "status": "Demonstration Composite"
            if not res["status"]["gee_authenticated"]
            else "Live GEE Connected",
            "temporal_cadence": "6–12 day revisit",
            "cloud_masked_epochs": 0,
        },
        {
            "source": "CHIRPS & ERA5-Land",
            "role": "Rainfall & Reference ET0 (Water Balance)",
            "status": "Demonstration Series",
            "temporal_cadence": "8-day aggregated",
            "cloud_masked_epochs": 0,
        },
        {
            "source": "FAO-56 Kc & Regional Soil Tables",
            "role": "Crop water demand & available water capacity",
            "status": "Configured Reference Table",
            "temporal_cadence": "Growth-stage parameterized",
            "cloud_masked_epochs": 0,
        },
    ]

    transparency_notes = [
        "All crop classification metrics (Accuracy, Precision, Recall, F1, Confusion Matrix, Cohen's Kappa) are computed via Stratified K-Fold out-of-fold validation on the active region's feature matrix — never hardcoded.",
        "In Demonstration Mode, satellite spectral bands, SAR backscatter, and weather series come from a deterministic seeded simulation of West Bengal canal commands.",
        "Moisture stress and irrigation advisories combine rule-based multi-sensor thresholds with FAO-56 water balance equations and are explicitly marked as decision-support estimates.",
    ]

    return {
        "status": res["status"],
        "primary_model": cls_sum["primary_model"],
        "comparison_model": cls_sum["comparison_model"],
        "stress_evaluation": stress_eval,
        "data_availability": data_availability,
        "transparency_notes": transparency_notes,
    }


@router.get("/satellite/observations")
def get_satellite_observations(
    region_id: str = Query("bardhaman_dvc"),
    season: str = Query("Rabi 2025-26"),
    satellite_source: str = Query(SATELLITE_SOURCES[0]),
    prefer_live_satellite: bool = Query(False),
) -> Dict[str, Any]:
    req = _build_request(
        region_id=region_id,
        season=season,
        satellite_source=satellite_source,
        prefer_live_satellite=prefer_live_satellite,
    )
    res = run_pipeline(req)
    return {
        "status": res["status"],
        "region": res["region"],
        "season": res["season"],
        "satellite_source": satellite_source,
        "weather_series": res["weather_series"],
        "observations": res["observations"],
    }


@router.get("/agro-3d/insights", response_model=Agro3DInsightsResponse)
def get_agro_3d_insights(
    region_id: str = Query("bardhaman_dvc"),
    season: str = Query("Rabi 2025-26"),
    crop_filter: Optional[str] = Query(None),
    satellite_source: str = Query(SATELLITE_SOURCES[0]),
    model_type: Literal["random_forest", "xgboost"] = Query("random_forest"),
    stress_sensitivity: float = Query(1.0, ge=0.6, le=1.5),
    kc_adjustment: float = Query(1.0, ge=0.75, le=1.25),
    prefer_live_satellite: bool = Query(False),
    temp_offset_c: float = Query(0.0, ge=-6.0, le=8.0),
    rain_multiplier: float = Query(1.0, ge=0.4, le=1.8),
    soil_override: Optional[str] = Query(None),
) -> Dict[str, Any]:
    req = _build_request(
        region_id=region_id,
        season=season,
        crop_filter=crop_filter,
        satellite_source=satellite_source,
        model_type=model_type,
        stress_sensitivity=stress_sensitivity,
        kc_adjustment=kc_adjustment,
        prefer_live_satellite=prefer_live_satellite,
    )
    res = run_pipeline(req)
    return build_agro_3d_insights(
        res,
        temp_offset_c=temp_offset_c,
        rain_multiplier=rain_multiplier,
        soil_override=soil_override,
    )


@router.post("/analysis/run", response_model=DashboardOverviewResponse)
def run_analysis(request: AnalysisRequest) -> Dict[str, Any]:
    res = run_pipeline(request, bypass_cache=True)
    return build_overview_payload(res)


@router.get("/reports/download")
def download_report(
    format: Literal["csv", "geojson"] = Query("csv"),
    region_id: str = Query("bardhaman_dvc"),
    season: str = Query("Rabi 2025-26"),
    crop_filter: Optional[str] = Query(None),
    model_type: Literal["random_forest", "xgboost"] = Query("random_forest"),
    stress_sensitivity: float = Query(1.0, ge=0.6, le=1.5),
    kc_adjustment: float = Query(1.0, ge=0.75, le=1.25),
) -> Response:
    req = _build_request(
        region_id=region_id,
        season=season,
        crop_filter=crop_filter,
        model_type=model_type,
        stress_sensitivity=stress_sensitivity,
        kc_adjustment=kc_adjustment,
    )
    res = run_pipeline(req)
    slug = f"{region_id}_{season.replace(' ', '_').lower()}"

    if format == "geojson":
        geojson_str = json.dumps(build_geojson(res), indent=2)
        return Response(
            content=geojson_str,
            media_type="application/geo+json",
            headers={
                "Content-Disposition": f'attachment; filename="agrovision_advisory_{slug}.geojson"'
            },
        )

    csv_str = build_advisory_csv(res["fields"])
    return Response(
        content=csv_str,
        media_type="text/csv",
        headers={
            "Content-Disposition": f'attachment; filename="agrovision_advisory_{slug}.csv"'
        },
    )
