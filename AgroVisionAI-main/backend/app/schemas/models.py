"""Pydantic schemas for request parameters, pipeline outputs, and REST endpoints."""

from __future__ import annotations

from typing import Any, Dict, List, Literal, Optional
from pydantic import BaseModel, Field


DataModeType = Literal["DEMONSTRATION DATA", "LIVE SATELLITE DATA"]
ProvenanceType = Literal[
    "Demonstration Dataset",
    "Trained ML Model",
    "Rule-Based Estimation",
    "Actual Satellite Observation",
]
StressCategory = Literal["Healthy", "Mild Stress", "Moderate Stress", "Severe Stress"]
AdvisoryCategory = Literal[
    "No Irrigation Required",
    "Irrigation Monitoring Required",
    "Irrigation Recommended",
    "Urgent Irrigation Required",
]
GrowthStage = Literal[
    "Sowing/Emergence",
    "Vegetative Growth",
    "Reproductive/Flowering",
    "Maturity",
    "Harvest",
]


class AnalysisRequest(BaseModel):
    region_id: str = Field(default="bardhaman_dvc")
    season: str = Field(default="Rabi 2025-26")
    crop_filter: Optional[str] = Field(default=None)
    date_start: str = Field(default="2025-11-01")
    date_end: str = Field(default="2026-02-28")
    satellite_source: str = Field(
        default="Multi-Source Fusion (Sentinel-2 + Sentinel-1 SAR + CHIRPS + ERA5-Land)"
    )
    model_type: Literal["random_forest", "xgboost"] = Field(default="random_forest")
    stress_sensitivity: float = Field(default=1.0, ge=0.6, le=1.5)
    kc_adjustment: float = Field(default=1.0, ge=0.75, le=1.25)
    prefer_live_satellite: bool = Field(default=False)


class DataModeStatus(BaseModel):
    data_mode: DataModeType
    gee_authenticated: bool
    reason: str
    last_updated: str
    pipeline_stages_completed: List[str]


class KPISummary(BaseModel):
    total_area_ha: float
    monitored_fields: int
    detected_crop_types: int
    healthy_area_pct: float
    mild_stress_pct: float
    moderate_stress_pct: float
    severe_stress_pct: float
    mean_water_deficit_mm: float
    total_irrigation_volume_m3: float
    urgent_fields_count: int


class CropDistributionItem(BaseModel):
    crop_type: str
    field_count: int
    area_ha: float
    area_pct: float
    avg_confidence: float


class StressDistributionItem(BaseModel):
    category: StressCategory
    color: str
    field_count: int
    area_ha: float
    area_pct: float


class GrowthStageDistributionItem(BaseModel):
    stage: GrowthStage
    field_count: int
    area_ha: float
    area_pct: float


class WaterDeficitTrendPoint(BaseModel):
    period_label: str
    date: str
    etc_mm: float
    effective_rainfall_mm: float
    water_deficit_mm: float
    irrigation_req_mm: float
    soil_moisture_mm: float


class AlertItem(BaseModel):
    field_id: str
    crop_type: str
    growth_stage: GrowthStage
    stress_category: StressCategory
    water_deficit_mm: float
    advisory_category: AdvisoryCategory
    canal_reach: str
    message: str


class SatelliteObservationMeta(BaseModel):
    observation_id: str
    sensor: str
    platform: str
    acquisition_date: str
    cloud_cover_pct: Optional[float] = None
    usable_optical_pct: Optional[float] = None
    polarization: Optional[str] = None
    spatial_resolution_m: int
    sar_gap_filled: bool
    provenance: ProvenanceType


class DashboardOverviewResponse(BaseModel):
    status: DataModeStatus
    region: Dict[str, Any]
    season: str
    kpis: KPISummary
    crop_distribution: List[CropDistributionItem]
    stress_distribution: List[StressDistributionItem]
    growth_stage_distribution: List[GrowthStageDistributionItem]
    water_deficit_trend: List[WaterDeficitTrendPoint]
    recent_observations: List[SatelliteObservationMeta]
    critical_alerts: List[AlertItem]


class FieldFeatureProperties(BaseModel):
    field_id: str
    farmer_cluster: str
    canal_reach: str
    area_ha: float
    actual_crop: str
    predicted_crop: str
    classification_confidence: float
    growth_stage: GrowthStage
    days_after_sowing: int
    sos_date: str
    peak_vegetation_date: str
    expected_growth_duration_days: int
    ndvi: float
    evi: float
    ndwi: float
    vci: float
    ndvi_anomaly: float
    evi_anomaly: float
    sar_vv_db: float
    sar_vh_db: float
    sar_vh_vv_ratio: float
    sar_temporal_delta_db: float
    cloud_cover_pct: float
    sar_fallback_active: bool
    stress_category: StressCategory
    stress_score: float
    stress_color: str
    kc: float
    et0_mm_8day: float
    etc_mm_8day: float
    effective_rainfall_mm_8day: float
    soil_water_available_mm: float
    prev_deficit_mm: float
    water_deficit_mm: float
    recommended_irrigation_mm: float
    advisory_category: AdvisoryCategory
    priority_level: Literal["Low", "Moderate", "High", "Critical"]
    advisory_explanation: str
    provenance_map: Dict[str, ProvenanceType]


class FieldTimeSeriesPoint(BaseModel):
    date: str
    epoch_label: str
    ndvi: float
    ndvi_historical_avg: float
    evi: float
    ndwi: float
    vci: float
    sar_vv_db: float
    sar_vh_db: float
    sar_vh_vv_ratio: float
    cloud_cover_pct: float
    rainfall_mm: float
    et0_mm: float
    stress_score: float
    water_deficit_mm: float


class FieldDetailResponse(BaseModel):
    status: DataModeStatus
    field: FieldFeatureProperties
    geometry: Dict[str, Any]
    timeseries: List[FieldTimeSeriesPoint]


class CropClassificationResponse(BaseModel):
    status: DataModeStatus
    model_used: str
    provenance: ProvenanceType
    feature_names: List[str]
    crop_stats: List[CropDistributionItem]
    evaluation: Dict[str, Any]
    geojson: Dict[str, Any]


class PhenologyResponse(BaseModel):
    status: DataModeStatus
    provenance: ProvenanceType
    stage_distribution: List[GrowthStageDistributionItem]
    crop_timelines: List[Dict[str, Any]]
    vegetation_timeseries: List[Dict[str, Any]]
    field_phenology: List[Dict[str, Any]]


class StressCurrentResponse(BaseModel):
    status: DataModeStatus
    provenance: ProvenanceType
    thresholds: Dict[str, float]
    summary: List[StressDistributionItem]
    stage_wise_stress: List[Dict[str, Any]]
    cloudy_sar_assisted_count: int
    fields: List[FieldFeatureProperties]
    geojson: Dict[str, Any]


class StressTimeseriesResponse(BaseModel):
    status: DataModeStatus
    provenance: ProvenanceType
    series: List[Dict[str, Any]]


class WaterDeficitResponse(BaseModel):
    status: DataModeStatus
    provenance: ProvenanceType
    formula: str
    assumptions: List[str]
    limitations: List[str]
    command_area_summary: Dict[str, Any]
    timeseries: List[WaterDeficitTrendPoint]
    field_deficits: List[Dict[str, Any]]


class IrrigationAdvisoryResponse(BaseModel):
    status: DataModeStatus
    provenance: ProvenanceType
    disclaimer: str
    category_summary: List[Dict[str, Any]]
    advisories: List[Dict[str, Any]]
    geojson: Dict[str, Any]


class ModelPerformanceResponse(BaseModel):
    status: DataModeStatus
    primary_model: Dict[str, Any]
    comparison_model: Dict[str, Any]
    stress_evaluation: Dict[str, Any]
    data_availability: List[Dict[str, Any]]
    transparency_notes: List[str]


class Agro3DInsightsResponse(BaseModel):
    status: DataModeStatus
    region: Dict[str, Any]
    season: str
    simulation: Dict[str, Any]
    weather: Dict[str, Any]
    soil: Dict[str, Any]
    available_soils: List[str]
    crop_suitability: List[Dict[str, Any]]
    best_overall_crop: Dict[str, Any]
    what_will_be_better: List[Dict[str, str]]
    all_places_summary: List[Dict[str, Any]]
    parcels_3d: List[Dict[str, Any]]
