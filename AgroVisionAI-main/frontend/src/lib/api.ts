import type {
  Agro3DInsightsResponse,
  CropClassificationResponse,
  DashboardOverviewResponse,
  FieldDetailResponse,
  IrrigationAdvisoryResponse,
  MetaResponse,
  ModelPerformanceResponse,
  PhenologyResponse,
  StressCurrentResponse,
  StressTimeseriesResponse,
  WaterDeficitResponse,
} from '@/types/agro';

const API_BASE = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000').replace(/\/$/, '');

export interface FilterParams {
  regionId: string;
  season: string;
  cropFilter: string;
  dateStart: string;
  dateEnd: string;
  satelliteSource: string;
  modelType: 'random_forest' | 'xgboost';
  stressSensitivity: number;
  kcAdjustment: number;
  preferLiveSatellite: boolean;
}

function toQueryString(filters: FilterParams): string {
  const params = new URLSearchParams({
    region_id: filters.regionId,
    season: filters.season,
    date_start: filters.dateStart,
    date_end: filters.dateEnd,
    satellite_source: filters.satelliteSource,
    model_type: filters.modelType,
    stress_sensitivity: filters.stressSensitivity.toString(),
    kc_adjustment: filters.kcAdjustment.toString(),
    prefer_live_satellite: String(filters.preferLiveSatellite),
  });
  if (filters.cropFilter && filters.cropFilter !== 'All Crops') {
    params.set('crop_filter', filters.cropFilter);
  }
  return params.toString();
}

async function apiGet<T>(path: string): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`);
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`API ${res.status}: ${text || res.statusText}`);
  }
  return res.json() as Promise<T>;
}

export const agroApi = {
  baseUrl: API_BASE,

  getHealth: () =>
    apiGet<{ status: string; gee_configured: boolean; environment: string }>('/api/health'),

  getMeta: () => apiGet<MetaResponse>('/api/meta'),

  getOverview: (filters: FilterParams) =>
    apiGet<DashboardOverviewResponse>(`/api/dashboard/overview?${toQueryString(filters)}`),

  getCropClassification: (filters: FilterParams) =>
    apiGet<CropClassificationResponse>(`/api/crops/classification?${toQueryString(filters)}`),

  getPhenology: (filters: FilterParams) =>
    apiGet<PhenologyResponse>(`/api/crops/phenology?${toQueryString(filters)}`),

  getStressCurrent: (filters: FilterParams) =>
    apiGet<StressCurrentResponse>(`/api/stress/current?${toQueryString(filters)}`),

  getStressTimeseries: (filters: FilterParams) =>
    apiGet<StressTimeseriesResponse>(`/api/stress/timeseries?${toQueryString(filters)}`),

  getWaterDeficit: (filters: FilterParams) =>
    apiGet<WaterDeficitResponse>(`/api/water-deficit?${toQueryString(filters)}`),

  getIrrigationAdvisory: (filters: FilterParams) =>
    apiGet<IrrigationAdvisoryResponse>(`/api/irrigation/advisory?${toQueryString(filters)}`),

  getFieldDetail: (fieldId: string, filters: FilterParams) =>
    apiGet<FieldDetailResponse>(
      `/api/fields/${encodeURIComponent(fieldId)}?region_id=${encodeURIComponent(filters.regionId)}&season=${encodeURIComponent(filters.season)}`
    ),

  getModelPerformance: (filters: FilterParams) =>
    apiGet<ModelPerformanceResponse>(
      `/api/models/performance?region_id=${encodeURIComponent(filters.regionId)}&season=${encodeURIComponent(filters.season)}&model_type=${filters.modelType}`
    ),

  getSatelliteObservations: (filters: FilterParams) =>
    apiGet<{
      status: DashboardOverviewResponse['status'];
      region: DashboardOverviewResponse['region'];
      season: string;
      satellite_source: string;
      weather_series: Array<{
        epoch_index: number;
        date: string;
        epoch_label: string;
        chirps_rainfall_mm: number;
        era5_et0_mm: number;
        regional_cloud_pct: number;
      }>;
      observations: DashboardOverviewResponse['recent_observations'];
    }>(`/api/satellite/observations?${toQueryString(filters)}`),

  runAnalysis: async (filters: FilterParams): Promise<DashboardOverviewResponse> => {
    const res = await fetch(`${API_BASE}/api/analysis/run`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        region_id: filters.regionId,
        season: filters.season,
        crop_filter: filters.cropFilter === 'All Crops' ? null : filters.cropFilter,
        date_start: filters.dateStart,
        date_end: filters.dateEnd,
        satellite_source: filters.satelliteSource,
        model_type: filters.modelType,
        stress_sensitivity: filters.stressSensitivity,
        kc_adjustment: filters.kcAdjustment,
        prefer_live_satellite: filters.preferLiveSatellite,
      }),
    });
    if (!res.ok) {
      throw new Error(`Analysis run failed: ${res.statusText}`);
    }
    return res.json() as Promise<DashboardOverviewResponse>;
  },

  getDownloadUrl: (format: 'csv' | 'geojson', filters: FilterParams) =>
    `${API_BASE}/api/reports/download?format=${format}&${toQueryString(filters)}`,

  getAgro3DInsights: (
    filters: FilterParams,
    simulation?: { tempOffsetC?: number; rainMultiplier?: number; soilOverride?: string | null }
  ) => {
    const qs = new URLSearchParams(toQueryString(filters));
    if (simulation?.tempOffsetC !== undefined) {
      qs.set('temp_offset_c', String(simulation.tempOffsetC));
    }
    if (simulation?.rainMultiplier !== undefined) {
      qs.set('rain_multiplier', String(simulation.rainMultiplier));
    }
    if (simulation?.soilOverride) {
      qs.set('soil_override', simulation.soilOverride);
    }
    return apiGet<Agro3DInsightsResponse>(`/api/agro-3d/insights?${qs.toString()}`);
  },
};
