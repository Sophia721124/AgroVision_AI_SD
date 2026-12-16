export type DataModeType = 'DEMONSTRATION DATA' | 'LIVE SATELLITE DATA';

export type StressCategory = 'Healthy' | 'Mild Stress' | 'Moderate Stress' | 'Severe Stress';

export type AdvisoryCategory =
  | 'No Irrigation Required'
  | 'Irrigation Monitoring Required'
  | 'Irrigation Recommended'
  | 'Urgent Irrigation Required';

export type GrowthStage =
  | 'Sowing/Emergence'
  | 'Vegetative Growth'
  | 'Reproductive/Flowering'
  | 'Maturity'
  | 'Harvest';

export interface DataModeStatus {
  data_mode: DataModeType;
  gee_authenticated: boolean;
  reason: string;
  last_updated: string;
  pipeline_stages_completed: string[];
}

export interface RegionInfo {
  id: string;
  name: string;
  district: string;
  state: string;
  canal_command: string;
  center_lat: number;
  center_lon: number;
  zoom?: number;
  soil_type: string;
  field_capacity_mm?: number;
  wilting_point_mm?: number;
  description: string;
}

export interface MetaResponse {
  regions: RegionInfo[];
  seasons: string[];
  crops: string[];
  crop_configs: Record<
    string,
    {
      kc_stages: Record<string, number>;
      stage_duration_days: Record<string, number>;
      peak_ndvi: number;
      optimal_ndwi: number;
      root_depth_m: number;
    }
  >;
  satellite_sources: string[];
  gee_configured: boolean;
}

export interface KPISummary {
  total_area_ha: number;
  monitored_fields: number;
  detected_crop_types: number;
  healthy_area_pct: number;
  mild_stress_pct: number;
  moderate_stress_pct: number;
  severe_stress_pct: number;
  mean_water_deficit_mm: number;
  total_irrigation_volume_m3: number;
  urgent_fields_count: number;
}

export interface CropDistributionItem {
  crop_type: string;
  field_count: number;
  area_ha: number;
  area_pct: number;
  avg_confidence: number;
}

export interface StressDistributionItem {
  category: StressCategory;
  color: string;
  field_count: number;
  area_ha: number;
  area_pct: number;
}

export interface GrowthStageDistributionItem {
  stage: GrowthStage;
  field_count: number;
  area_ha: number;
  area_pct: number;
}

export interface WaterDeficitTrendPoint {
  period_label: string;
  date: string;
  etc_mm: number;
  effective_rainfall_mm: number;
  water_deficit_mm: number;
  irrigation_req_mm: number;
  soil_moisture_mm: number;
}

export interface SatelliteObservationMeta {
  observation_id: string;
  sensor: string;
  platform: string;
  acquisition_date: string;
  cloud_cover_pct: number | null;
  usable_optical_pct: number | null;
  polarization: string | null;
  spatial_resolution_m: number;
  sar_gap_filled: boolean;
  provenance: string;
}

export interface AlertItem {
  field_id: string;
  crop_type: string;
  growth_stage: GrowthStage;
  stress_category: StressCategory;
  water_deficit_mm: number;
  advisory_category: AdvisoryCategory;
  canal_reach: string;
  message: string;
}

export interface DashboardOverviewResponse {
  status: DataModeStatus;
  region: RegionInfo;
  season: string;
  kpis: KPISummary;
  crop_distribution: CropDistributionItem[];
  stress_distribution: StressDistributionItem[];
  growth_stage_distribution: GrowthStageDistributionItem[];
  water_deficit_trend: WaterDeficitTrendPoint[];
  recent_observations: SatelliteObservationMeta[];
  critical_alerts: AlertItem[];
}

export interface FieldFeatureProperties {
  field_id: string;
  farmer_cluster: string;
  canal_reach: string;
  area_ha: number;
  actual_crop: string;
  predicted_crop: string;
  classification_confidence: number;
  growth_stage: GrowthStage;
  days_after_sowing: number;
  sos_date: string;
  peak_vegetation_date: string;
  expected_growth_duration_days: number;
  ndvi: number;
  evi: number;
  ndwi: number;
  vci: number;
  ndvi_anomaly: number;
  evi_anomaly: number;
  sar_vv_db: number;
  sar_vh_db: number;
  sar_vh_vv_ratio: number;
  sar_temporal_delta_db: number;
  cloud_cover_pct: number;
  sar_fallback_active: boolean;
  stress_category: StressCategory;
  stress_score: number;
  stress_color: string;
  kc: number;
  et0_mm_8day: number;
  etc_mm_8day: number;
  effective_rainfall_mm_8day: number;
  soil_water_available_mm: number;
  prev_deficit_mm: number;
  water_deficit_mm: number;
  recommended_irrigation_mm: number;
  advisory_category: AdvisoryCategory;
  priority_level: 'Low' | 'Moderate' | 'High' | 'Critical';
  advisory_explanation: string;
  provenance_map: Record<string, string>;
}

export interface GeoJSONCollection {
  type: 'FeatureCollection';
  metadata?: Record<string, unknown>;
  features: Array<{
    type: 'Feature';
    id: string;
    geometry: GeoJSON.Geometry;
    properties: FieldFeatureProperties;
  }>;
}

export interface FieldTimeSeriesPoint {
  date: string;
  epoch_label: string;
  ndvi: number;
  ndvi_historical_avg: number;
  evi: number;
  ndwi: number;
  vci: number;
  sar_vv_db: number;
  sar_vh_db: number;
  sar_vh_vv_ratio: number;
  cloud_cover_pct: number;
  rainfall_mm: number;
  et0_mm: number;
  stress_score: number;
  water_deficit_mm: number;
}

export interface FieldDetailResponse {
  status: DataModeStatus;
  field: FieldFeatureProperties;
  geometry: GeoJSON.Geometry;
  timeseries: FieldTimeSeriesPoint[];
}

export interface ModelEvaluationReport {
  model_name: string;
  validation_strategy: string;
  sample_count: number;
  overall_accuracy: number;
  overall_accuracy_pct: number;
  precision_weighted: number;
  recall_weighted: number;
  f1_score_weighted: number;
  cohens_kappa: number;
  classes: string[];
  confusion_matrix: number[][];
  feature_importance: Array<{ feature: string; importance: number }>;
}

export interface CropClassificationResponse {
  status: DataModeStatus;
  model_used: string;
  provenance: string;
  feature_names: string[];
  crop_stats: CropDistributionItem[];
  evaluation: ModelEvaluationReport;
  geojson: GeoJSONCollection;
}

export interface PhenologyResponse {
  status: DataModeStatus;
  provenance: string;
  stage_distribution: GrowthStageDistributionItem[];
  crop_timelines: Array<{
    crop_type: string;
    total_duration_days: number;
    peak_ndvi: number;
    stages: Array<{
      stage: GrowthStage;
      start_day: number;
      end_day: number;
      duration_days: number;
      kc: number;
    }>;
  }>;
  vegetation_timeseries: Array<{
    date: string;
    epoch_label: string;
    ndvi: number;
    historical_ndvi: number;
    evi: number;
    ndwi: number;
    sar_vh_vv: number;
  }>;
  field_phenology: Array<{
    field_id: string;
    predicted_crop: string;
    growth_stage: GrowthStage;
    days_after_sowing: number;
    sos_date: string;
    peak_vegetation_date: string;
    expected_growth_duration_days: number;
    ndvi: number;
    kc: number;
  }>;
}

export interface StressCurrentResponse {
  status: DataModeStatus;
  provenance: string;
  thresholds: Record<string, number>;
  summary: StressDistributionItem[];
  stage_wise_stress: Array<{
    stage: GrowthStage;
    Healthy: number;
    'Mild Stress': number;
    'Moderate Stress': number;
    'Severe Stress': number;
    total_fields: number;
  }>;
  cloudy_sar_assisted_count: number;
  fields: FieldFeatureProperties[];
  geojson: GeoJSONCollection;
}

export interface StressTimeseriesResponse {
  status: DataModeStatus;
  provenance: string;
  series: Array<{
    date: string;
    epoch_label: string;
    healthy_pct: number;
    mild_pct: number;
    moderate_pct: number;
    severe_pct: number;
    mean_stress_score: number;
    cloud_cover_pct: number;
    sar_vh_vv_ratio: number;
  }>;
}

export interface WaterDeficitResponse {
  status: DataModeStatus;
  provenance: string;
  formula: string;
  assumptions: string[];
  limitations: string[];
  command_area_summary: {
    total_area_ha: number;
    mean_etc_mm_8day: number;
    mean_effective_rain_mm: number;
    mean_water_deficit_mm: number;
    total_irrigation_volume_m3: number;
    fields_with_positive_deficit: number;
  };
  timeseries: WaterDeficitTrendPoint[];
  field_deficits: Array<{
    field_id: string;
    canal_reach: string;
    predicted_crop: string;
    growth_stage: GrowthStage;
    area_ha: number;
    kc: number;
    et0_mm_8day: number;
    etc_mm_8day: number;
    effective_rainfall_mm_8day: number;
    soil_water_available_mm: number;
    prev_deficit_mm: number;
    water_deficit_mm: number;
    recommended_irrigation_mm: number;
    volume_m3: number;
  }>;
}

export interface IrrigationAdvisoryResponse {
  status: DataModeStatus;
  provenance: string;
  disclaimer: string;
  category_summary: Array<{
    category: AdvisoryCategory;
    color: string;
    field_count: number;
    area_ha: number;
    area_pct: number;
    total_volume_m3: number;
  }>;
  advisories: FieldFeatureProperties[];
  geojson: GeoJSONCollection;
}

export interface ModelPerformanceResponse {
  status: DataModeStatus;
  primary_model: ModelEvaluationReport;
  comparison_model: ModelEvaluationReport;
  stress_evaluation: {
    has_ground_truth_labels: boolean;
    note: string;
    baseline_agreement_pct: number;
    precision_weighted: number;
    recall_weighted: number;
    f1_weighted: number;
    sar_assisted_fields_count: number;
  };
  data_availability: Array<{
    source: string;
    role: string;
    status: string;
    temporal_cadence: string;
    cloud_masked_epochs: number;
  }>;
  transparency_notes: string[];
}

export interface SoilLayer3D {
  name: string;
  depth_cm: string;
  thickness_ratio: number;
  color: string;
  moisture_retentive: boolean;
  description: string;
}

export interface SoilProfile3D {
  soil_type: string;
  texture_class: string;
  sand_pct: number;
  silt_pct: number;
  clay_pct: number;
  ph_range: string;
  organic_carbon_pct: number;
  drainage_class: string;
  infiltration_mm_hr: number;
  field_capacity_mm: number;
  wilting_point_mm: number;
  water_holding_label: string;
  nutrient_status: {
    nitrogen: string;
    phosphorus: string;
    potassium: string;
  };
  characteristics: string;
  soil_layers: SoilLayer3D[];
}

export interface CropSuitabilityItem {
  crop_type: string;
  suitability_score: number;
  suitability_grade: 'Optimal' | 'Good' | 'Moderate' | 'Low';
  temp_match_score: number;
  soil_match_score: number;
  water_match_score: number;
  season_match_score: number;
  optimal_temp_range_c: string;
  expected_yield_t_ha: number;
  water_requirement_mm: number;
  why_it_fits: string;
  improvement_action: string;
}

export interface WeatherEpoch3D {
  epoch_index: number;
  date: string;
  epoch_label: string;
  temp_mean_c: number;
  temp_min_c: number;
  temp_max_c: number;
  rainfall_mm: number;
  et0_mm: number;
  cloud_cover_pct: number;
}

export interface WeatherProfile3D {
  weather_regime: string;
  climate_summary: string;
  temp_min_c: number;
  temp_max_c: number;
  temp_mean_c: number;
  humidity_pct: number;
  wind_kmh: number;
  solar_mj: number;
  total_rainfall_mm: number;
  mean_rainfall_8day_mm: number;
  mean_et0_8day_mm: number;
  mean_cloud_cover_pct: number;
  epochs: WeatherEpoch3D[];
}

export interface Parcel3D {
  field_id: string;
  canal_reach: string;
  area_ha: number;
  x: number;
  z: number;
  elevation_y: number;
  current_crop: string;
  growth_stage: GrowthStage;
  ndvi: number;
  ndwi: number;
  stress_category: StressCategory;
  stress_color: string;
  water_deficit_mm: number;
  soil_water_available_mm: number;
  recommended_irrigation_mm: number;
  local_temp_c: number;
  soil_type: string;
  current_crop_suitability: number;
  best_crop: string;
  best_crop_score: number;
  suitability_gain: number;
  what_will_be_better: string;
}

export interface PlaceSummary3D {
  region_id: string;
  name: string;
  district: string;
  soil_type: string;
  weather_regime: string;
  temp_range_c: string;
  temp_mean_c: number;
  humidity_pct: number;
  best_crop: string;
  best_crop_score: number;
  runner_up_crop: string;
  runner_up_score: number;
  key_advantage: string;
}

export interface Agro3DInsightsResponse {
  status: DataModeStatus;
  region: RegionInfo;
  season: string;
  simulation: {
    temp_offset_c: number;
    rain_multiplier: number;
    soil_override: string | null;
  };
  weather: WeatherProfile3D;
  soil: SoilProfile3D;
  available_soils: string[];
  crop_suitability: CropSuitabilityItem[];
  best_overall_crop: CropSuitabilityItem;
  what_will_be_better: Array<{
    category: string;
    title: string;
    impact: string;
    detail: string;
  }>;
  all_places_summary: PlaceSummary3D[];
  parcels_3d: Parcel3D[];
}
