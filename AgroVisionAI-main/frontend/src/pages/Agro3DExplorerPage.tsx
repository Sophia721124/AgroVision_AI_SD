import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  CheckCircle2,
  CloudRain,
  Compass,
  Droplets,
  Flame,
  Layers,
  MapPin,
  RotateCcw,
  Sliders,
  Sparkles,
  Sprout,
  Thermometer,
  Wind,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Agro3DTwinCanvas,
  type CropDisplayMode3D,
  type ViewMode3D,
} from '@/components/three/Agro3DTwinCanvas';
import { Badge } from '@/components/ui/Badge';
import { Card, CardContent, CardHeader, CardSubtitle, CardTitle } from '@/components/ui/Card';
import { DataModeBanner, ErrorState, LoadingState } from '@/components/ui/DataStateBanner';
import { useFilters } from '@/context/FilterContext';
import { agroApi } from '@/lib/api';
import { CROP_COLORS, stressBadgeClass } from '@/lib/utils';
import type { Agro3DInsightsResponse, Parcel3D } from '@/types/agro';

function gradeBadgeClass(grade: string): string {
  switch (grade) {
    case 'Optimal':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    case 'Good':
      return 'bg-sky-50 text-sky-700 border-sky-200';
    case 'Moderate':
      return 'bg-amber-50 text-amber-700 border-amber-200';
    default:
      return 'bg-red-50 text-red-700 border-red-200';
  }
}

export const Agro3DExplorerPage: React.FC = () => {
  const { filters, updateFilter, refreshNonce } = useFilters();

  const [data, setData] = useState<Agro3DInsightsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [viewMode, setViewMode] = useState<ViewMode3D>('crop_suitability');
  const [cropDisplayMode, setCropDisplayMode] = useState<CropDisplayMode3D>('actual');
  const [selectedParcel, setSelectedParcel] = useState<Parcel3D | null>(null);

  // Interactive what-if simulator
  const [tempOffsetC, setTempOffsetC] = useState<number>(0);
  const [rainMultiplier, setRainMultiplier] = useState<number>(1.0);
  const [soilOverride, setSoilOverride] = useState<string>('');

  const load = () => {
    setLoading(true);
    setError(null);
    agroApi
      .getAgro3DInsights(filters, {
        tempOffsetC,
        rainMultiplier,
        soilOverride: soilOverride || null,
      })
      .then((res) => {
        setData(res);
        if (res.parcels_3d.length > 0) {
          setSelectedParcel((prev) =>
            prev && res.parcels_3d.some((p) => p.field_id === prev.field_id)
              ? res.parcels_3d.find((p) => p.field_id === prev.field_id) || res.parcels_3d[0]
              : res.parcels_3d[0]
          );
        }
      })
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters, refreshNonce, tempOffsetC, rainMultiplier, soilOverride]);

  const resetSimulation = () => {
    setTempOffsetC(0);
    setRainMultiplier(1.0);
    setSoilOverride('');
  };

  if (loading && !data) {
    return <LoadingState message="Building 3D terrain, soil stratigraphy, weather & crop suitability model..." />;
  }
  if (error || !data) {
    return <ErrorState error={error || 'Failed to load 3D model insights'} onRetry={load} />;
  }

  const activeParcel = selectedParcel || data.parcels_3d[0];
  const isSimulated = tempOffsetC !== 0 || rainMultiplier !== 1.0 || soilOverride !== '';

  return (
    <div className="space-y-5">
      <DataModeBanner status={data.status} />

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-bold text-slate-900">
            <Compass className="h-5 w-5 text-forest-700" />
            3D Agro-Climatic, Soil & Crop Suitability Twin
          </h1>
          <p className="mt-0.5 text-xs text-slate-600">
            Explore weather & temperature, soil horizons, which crop grows best, and what improvements work better across each canal command place.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1 text-xs">
            <button
              type="button"
              onClick={() => setCropDisplayMode('actual')}
              className={`rounded-md px-3 py-1 font-semibold transition ${
                cropDisplayMode === 'actual'
                  ? 'bg-forest-800 text-white'
                  : 'text-slate-600 hover:bg-slate-50'
              }`}
            >
              Current Crops in 3D
            </button>
            <button
              type="button"
              onClick={() => setCropDisplayMode('recommended')}
              className={`rounded-md px-3 py-1 font-semibold transition ${
                cropDisplayMode === 'recommended'
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-600 hover:bg-slate-50'
              }`}
            >
              Best Recommended Crops
            </button>
          </div>
        </div>
      </div>

      {/* Place-by-Place Comparison Selector Cards */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        {data.all_places_summary.map((place) => {
          const isCurrent = place.region_id === filters.regionId;
          return (
            <button
              key={place.region_id}
              type="button"
              onClick={() => {
                setSoilOverride('');
                updateFilter('regionId', place.region_id);
              }}
              className={`rounded-xl border p-4 text-left transition ${
                isCurrent
                  ? 'border-forest-600 bg-emerald-50/60 ring-2 ring-forest-600/20'
                  : 'border-slate-200 bg-white hover:border-forest-300 hover:bg-slate-50'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                    <MapPin className="h-3.5 w-3.5 text-forest-700" />
                    {place.district}
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-500">{place.weather_regime}</div>
                </div>
                <Badge variant={isCurrent ? 'forest' : 'slate'}>
                  {isCurrent ? 'Active 3D Place' : 'Switch Place'}
                </Badge>
              </div>

              <div className="mt-3 grid grid-cols-3 gap-2 text-[11px]">
                <div className="rounded-lg bg-white/90 px-2 py-1.5 ring-1 ring-slate-200/80">
                  <div className="text-[10px] text-slate-500">Temp</div>
                  <div className="font-bold text-slate-900">{place.temp_range_c}</div>
                </div>
                <div className="rounded-lg bg-white/90 px-2 py-1.5 ring-1 ring-slate-200/80">
                  <div className="text-[10px] text-slate-500">Soil Type</div>
                  <div className="truncate font-bold text-slate-900" title={place.soil_type}>
                    {place.soil_type.replace('Alluvial ', '').replace('Gangetic ', '').replace('Deltaic ', '')}
                  </div>
                </div>
                <div className="rounded-lg bg-emerald-50 px-2 py-1.5 ring-1 ring-emerald-200">
                  <div className="text-[10px] text-emerald-700">Best Crop</div>
                  <div className="truncate font-bold text-emerald-900">
                    {place.best_crop} ({place.best_crop_score}%)
                  </div>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Main 3D Viewport + Side Inspector & Simulator */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        {/* Left 8 Cols: Layer Switcher + 3D Canvas + What-If Controls */}
        <div className="space-y-4 xl:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5">
            <span className="text-xs font-semibold text-slate-700">3D Model Layer:</span>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'crop_suitability', label: 'Crops & Suitability', icon: Sprout },
                  { id: 'weather_temp', label: 'Weather & Temperature', icon: Thermometer },
                  { id: 'soil_moisture', label: 'Soil Type & Moisture', icon: Layers },
                  { id: 'water_deficit', label: 'Water Deficit Bars', icon: Droplets },
                ] as const
              ).map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setViewMode(id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    viewMode === id
                      ? 'bg-forest-800 text-white shadow-xs'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200/70'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {label}
                </button>
              ))}
            </div>
          </div>

          <Agro3DTwinCanvas
            data={data}
            viewMode={viewMode}
            cropDisplayMode={cropDisplayMode}
            selectedFieldId={activeParcel?.field_id}
            onSelectParcel={(parcel) => setSelectedParcel(parcel)}
          />

          {/* Interactive Weather / Temperature / Soil What-If Simulator */}
          <Card>
            <CardHeader>
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Sliders className="h-4 w-4 text-forest-700" />
                  Interactive Climate & Soil Simulator (Update 3D Model Live)
                </CardTitle>
                <CardSubtitle>
                  Test how temperature shifts, rainfall changes, or soil type changes affect which crop is better here
                </CardSubtitle>
              </div>
              {isSimulated && (
                <button
                  type="button"
                  onClick={resetSimulation}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <RotateCcw className="h-3 w-3" />
                  Reset
                </button>
              )}
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div>
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-700">Temperature Shift</span>
                  <span className="font-bold text-amber-700">
                    {tempOffsetC >= 0 ? `+${tempOffsetC}` : tempOffsetC}°C ({data.weather.temp_mean_c}°C avg)
                  </span>
                </div>
                <input
                  type="range"
                  min={-4}
                  max={6}
                  step={0.5}
                  value={tempOffsetC}
                  onChange={(e) => setTempOffsetC(Number(e.target.value))}
                  aria-label="Temperature shift in degrees Celsius"
                  className="w-full accent-forest-700"
                />
                <div className="mt-0.5 flex justify-between text-[10px] text-slate-400">
                  <span>-4°C cooler</span>
                  <span>Baseline</span>
                  <span>+6°C hotter</span>
                </div>
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-700">Rainfall Intensity</span>
                  <span className="font-bold text-sky-700">
                    {Math.round(rainMultiplier * 100)}% ({data.weather.mean_rainfall_8day_mm} mm/8d)
                  </span>
                </div>
                <input
                  type="range"
                  min={0.5}
                  max={1.6}
                  step={0.1}
                  value={rainMultiplier}
                  onChange={(e) => setRainMultiplier(Number(e.target.value))}
                  aria-label="Rainfall intensity multiplier"
                  className="w-full accent-sky-600"
                />
                <div className="mt-0.5 flex justify-between text-[10px] text-slate-400">
                  <span>50% dry</span>
                  <span>100% normal</span>
                  <span>160% wet</span>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Test Soil Type in 3D Cutaway
                </label>
                <select
                  value={soilOverride}
                  onChange={(e) => setSoilOverride(e.target.value)}
                  aria-label="Test soil type"
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-semibold text-slate-800 focus:border-forest-600 focus:outline-none"
                >
                  <option value="">Region Default ({data.region.soil_type})</option>
                  {data.available_soils.map((soilName) => (
                    <option key={soilName} value={soilName}>
                      {soilName}
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-[10px] text-slate-500">
                  Updates 3D soil horizons & crop suitability rankings.
                </p>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Right 4 Cols: Selected Place/Parcel Weather, Soil & Best Crop Inspector */}
        <div className="space-y-4 xl:col-span-4">
          {activeParcel && (
            <Card>
              <CardHeader>
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <span>{activeParcel.field_id}</span>
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${stressBadgeClass(
                        activeParcel.stress_category
                      )}`}
                    >
                      {activeParcel.stress_category}
                    </span>
                  </CardTitle>
                  <CardSubtitle>
                    {activeParcel.canal_reach} · {activeParcel.area_ha} ha · {data.region.district}
                  </CardSubtitle>
                </div>
                <Link
                  to={`/app/fields/${encodeURIComponent(activeParcel.field_id)}`}
                  className="inline-flex items-center gap-1 rounded-lg bg-forest-800 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-forest-900"
                >
                  Details
                  <ArrowUpRight className="h-3 w-3" />
                </Link>
              </CardHeader>

              <CardContent className="space-y-3.5 text-xs">
                {/* Weather & Temp */}
                <div className="rounded-xl border border-amber-200/80 bg-amber-50/50 p-3">
                  <div className="flex items-center justify-between font-semibold text-amber-900">
                    <span className="flex items-center gap-1.5">
                      <Thermometer className="h-4 w-4 text-amber-600" />
                      Weather & Temperature Here
                    </span>
                    <span>{activeParcel.local_temp_c}°C</span>
                  </div>
                  <div className="mt-1.5 text-[11px] text-slate-700">
                    {data.weather.weather_regime} · Range {data.weather.temp_min_c}–{data.weather.temp_max_c}°C ·
                    Humidity {data.weather.humidity_pct}% · Rain {data.weather.mean_rainfall_8day_mm} mm/8d
                  </div>
                </div>

                {/* Soil Type */}
                <div className="rounded-xl border border-stone-200 bg-stone-50 p-3">
                  <div className="flex items-center justify-between font-semibold text-stone-900">
                    <span className="flex items-center gap-1.5">
                      <Layers className="h-4 w-4 text-amber-800" />
                      Soil Type & Retention
                    </span>
                    <span>{data.soil.soil_type}</span>
                  </div>
                  <div className="mt-1.5 text-[11px] text-slate-700">
                    {data.soil.drainage_class} · pH {data.soil.ph_range} · {data.soil.water_holding_label} ·
                    Available moisture {activeParcel.soil_water_available_mm} mm
                  </div>
                </div>

                {/* Current Crop vs Best Recommended Crop */}
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5">
                    <div className="text-[10px] font-medium uppercase text-slate-500">Current Crop</div>
                    <div className="mt-0.5 text-sm font-bold text-slate-900">
                      {activeParcel.current_crop}
                    </div>
                    <div className="text-[11px] text-slate-600">
                      Fit score: {activeParcel.current_crop_suitability}%
                    </div>
                  </div>
                  <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-2.5">
                    <div className="text-[10px] font-medium uppercase text-emerald-700">
                      Better Crop Here
                    </div>
                    <div className="mt-0.5 text-sm font-bold text-emerald-900">
                      {activeParcel.best_crop}
                    </div>
                    <div className="text-[11px] font-semibold text-emerald-700">
                      Fit score: {activeParcel.best_crop_score}%
                      {activeParcel.suitability_gain > 0 ? ` (+${activeParcel.suitability_gain}%)` : ''}
                    </div>
                  </div>
                </div>

                {/* What Will Be Better */}
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3">
                  <div className="flex items-center gap-1.5 font-semibold text-emerald-900">
                    <Sparkles className="h-4 w-4 text-emerald-600" />
                    What Will Be Better for {activeParcel.field_id}
                  </div>
                  <p className="mt-1.5 leading-relaxed text-slate-700">
                    {activeParcel.what_will_be_better}
                  </p>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Regional Weather Summary Card */}
          <Card>
            <CardHeader>
              <div>
                <CardTitle>Regional Climate Snapshot</CardTitle>
                <CardSubtitle>{data.region.name}</CardSubtitle>
              </div>
              <Badge variant="amber">{data.season}</Badge>
            </CardHeader>
            <CardContent className="space-y-3 text-xs">
              <p className="leading-relaxed text-slate-600">{data.weather.climate_summary}</p>
              <div className="grid grid-cols-2 gap-2">
                <div className="flex items-center gap-2 rounded-lg bg-slate-50 p-2">
                  <Flame className="h-4 w-4 text-orange-500" />
                  <div>
                    <div className="text-[10px] text-slate-500">Solar Radiation</div>
                    <div className="font-bold text-slate-900">{data.weather.solar_mj} MJ/m²/d</div>
                  </div>
                </div>
                <div className="flex items-center gap-2 rounded-lg bg-slate-50 p-2">
                  <Wind className="h-4 w-4 text-sky-600" />
                  <div>
                    <div className="text-[10px] text-slate-500">Wind & ET0</div>
                    <div className="font-bold text-slate-900">
                      {data.weather.wind_kmh} km/h · {data.weather.mean_et0_8day_mm} mm
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 rounded-lg bg-slate-50 p-2">
                  <CloudRain className="h-4 w-4 text-blue-600" />
                  <div>
                    <div className="text-[10px] text-slate-500">Season Rain</div>
                    <div className="font-bold text-slate-900">{data.weather.total_rainfall_mm} mm</div>
                  </div>
                </div>
                <div className="flex items-center gap-2 rounded-lg bg-slate-50 p-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  <div>
                    <div className="text-[10px] text-slate-500">Best Overall Crop</div>
                    <div className="font-bold text-emerald-700">{data.best_overall_crop.crop_type}</div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Bottom Analytical Section: Soil Horizons + Weather Curve + Crop Suitability + What Will Be Better */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Crop Suitability Ranking */}
        <Card className="lg:col-span-6">
          <CardHeader>
            <div>
              <CardTitle>Which Crop Will Be Better Here?</CardTitle>
              <CardSubtitle>
                Ranked suitability for {data.region.district} ({data.weather.temp_mean_c}°C, {data.soil.soil_type})
              </CardSubtitle>
            </div>
            <Badge variant="emerald">{data.best_overall_crop.crop_type} #1</Badge>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.crop_suitability} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 11 }} unit="%" />
                  <YAxis type="category" dataKey="crop_type" width={95} tick={{ fontSize: 11 }} />
                  <Tooltip formatter={(v: number) => [`${v}%`, 'Suitability']} />
                  <Bar dataKey="suitability_score" radius={[0, 6, 6, 0]}>
                    {data.crop_suitability.map((item) => (
                      <Cell
                        key={item.crop_type}
                        fill={CROP_COLORS[item.crop_type] || '#16a34a'}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="space-y-2">
              {data.crop_suitability.map((c, idx) => (
                <div
                  key={c.crop_type}
                  className="rounded-lg border border-slate-200 bg-slate-50/70 p-2.5 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 font-bold text-slate-900">
                      <span className="text-slate-400">#{idx + 1}</span>
                      <span>{c.crop_type}</span>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${gradeBadgeClass(
                          c.suitability_grade
                        )}`}
                      >
                        {c.suitability_grade} ({c.suitability_score}%)
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Opt Temp {c.optimal_temp_range_c} · Est. {c.expected_yield_t_ha} t/ha
                    </div>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-600">{c.why_it_fits}</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Soil Profile & Weather Temperature Trend */}
        <div className="space-y-5 lg:col-span-6">
          <Card>
            <CardHeader>
              <div>
                <CardTitle>Soil Profile & 3D Horizon Breakdown</CardTitle>
                <CardSubtitle>
                  {data.soil.soil_type} · {data.soil.texture_class}
                </CardSubtitle>
              </div>
              <Badge variant="slate">{data.soil.drainage_class}</Badge>
            </CardHeader>
            <CardContent className="space-y-3 text-xs">
              <p className="text-slate-600">{data.soil.characteristics}</p>

              {/* Sand / Silt / Clay Bar */}
              <div>
                <div className="mb-1 flex justify-between text-[11px] font-semibold text-slate-700">
                  <span>Sand {data.soil.sand_pct}%</span>
                  <span>Silt {data.soil.silt_pct}%</span>
                  <span>Clay {data.soil.clay_pct}%</span>
                </div>
                <div className="flex h-3 w-full overflow-hidden rounded-full bg-slate-200">
                  <div
                    style={{ width: `${data.soil.sand_pct}%` }}
                    className="bg-amber-300"
                    title={`Sand: ${data.soil.sand_pct}%`}
                  />
                  <div
                    style={{ width: `${data.soil.silt_pct}%` }}
                    className="bg-amber-600"
                    title={`Silt: ${data.soil.silt_pct}%`}
                  />
                  <div
                    style={{ width: `${data.soil.clay_pct}%` }}
                    className="bg-stone-700"
                    title={`Clay: ${data.soil.clay_pct}%`}
                  />
                </div>
              </div>

              {/* 3D Cutaway Horizon Legend */}
              <div className="space-y-2">
                {data.soil.soil_layers.map((layer) => (
                  <div
                    key={layer.name}
                    className="flex items-start gap-3 rounded-lg border border-slate-200 bg-white p-2.5"
                  >
                    <span
                      className="mt-0.5 h-5 w-5 shrink-0 rounded-md border border-black/15"
                      style={{ backgroundColor: layer.color }}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between font-semibold text-slate-900">
                        <span>{layer.name}</span>
                        <span className="text-[10px] text-slate-500">
                          {layer.moisture_retentive ? 'Moisture Retentive' : 'Permeable'}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-slate-600">{layer.description}</p>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div>
                <CardTitle>Seasonal Temperature & Rainfall Profile</CardTitle>
                <CardSubtitle>16-epoch 8-day thermal band (°C) and CHIRPS precipitation (mm)</CardSubtitle>
              </div>
            </CardHeader>
            <CardContent>
              <div className="h-52 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={data.weather.epochs}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="epoch_label" tick={{ fontSize: 10 }} />
                    <YAxis yAxisId="temp" tick={{ fontSize: 10 }} unit="°C" />
                    <YAxis yAxisId="rain" orientation="right" tick={{ fontSize: 10 }} unit=" mm" />
                    <Tooltip />
                    <Bar
                      yAxisId="rain"
                      dataKey="rainfall_mm"
                      name="Rainfall (mm)"
                      fill="#38bdf8"
                      opacity={0.55}
                      radius={[4, 4, 0, 0]}
                    />
                    <Line
                      yAxisId="temp"
                      type="monotone"
                      dataKey="temp_max_c"
                      name="Max Temp (°C)"
                      stroke="#ef4444"
                      strokeWidth={2}
                      dot={false}
                    />
                    <Line
                      yAxisId="temp"
                      type="monotone"
                      dataKey="temp_mean_c"
                      name="Mean Temp (°C)"
                      stroke="#f59e0b"
                      strokeWidth={2}
                      dot={false}
                    />
                    <Line
                      yAxisId="temp"
                      type="monotone"
                      dataKey="temp_min_c"
                      name="Min Temp (°C)"
                      stroke="#0284c7"
                      strokeWidth={1.5}
                      strokeDasharray="4 3"
                      dot={false}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* What Will Be Better Action Plan */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-emerald-600" />
              What Will Be Better Here — Agronomic & Canal Improvement Plan
            </CardTitle>
            <CardSubtitle>
              Tailored to {data.region.name} ({data.soil.soil_type}, {data.weather.temp_mean_c}°C avg)
            </CardSubtitle>
          </div>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
          {data.what_will_be_better.map((rec) => (
            <div
              key={rec.title}
              className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="rounded-full bg-forest-100 px-2 py-0.5 text-[10px] font-bold uppercase text-forest-800">
                  {rec.category}
                </span>
              </div>
              <h4 className="mt-2.5 text-sm font-bold text-slate-900">{rec.title}</h4>
              <div className="mt-1 text-[11px] font-semibold text-emerald-700">{rec.impact}</div>
              <p className="mt-2 leading-relaxed text-slate-600">{rec.detail}</p>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
};
