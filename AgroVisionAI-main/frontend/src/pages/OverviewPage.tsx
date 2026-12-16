import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowUpRight,
  Droplets,
  Layers,
  MapPin,
  Satellite,
  Sprout,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Badge } from '@/components/ui/Badge';
import { Card, CardContent, CardHeader, CardSubtitle, CardTitle } from '@/components/ui/Card';
import { DataModeBanner, ErrorState, LoadingState } from '@/components/ui/DataStateBanner';
import { useFilters } from '@/context/FilterContext';
import { agroApi } from '@/lib/api';
import { CROP_COLORS, stressBadgeClass } from '@/lib/utils';
import type { DashboardOverviewResponse } from '@/types/agro';

export const OverviewPage: React.FC = () => {
  const { filters, refreshNonce } = useFilters();
  const [data, setData] = useState<DashboardOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = () => {
    setLoading(true);
    setError(null);
    agroApi
      .getOverview(filters)
      .then(setData)
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters, refreshNonce]);

  if (loading) return <LoadingState />;
  if (error || !data) return <ErrorState error={error || 'No data returned'} onRetry={load} />;

  const { kpis } = data;

  return (
    <div className="space-y-5">
      <DataModeBanner status={data.status} />

      {/* Region Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Agricultural Intelligence Overview</h1>
          <p className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-600">
            <MapPin className="h-3.5 w-3.5 text-forest-700" />
            <span>{data.region.name}</span>
            <span>·</span>
            <span>{data.region.canal_command}</span>
            <span>·</span>
            <span className="font-medium text-forest-700">{data.season}</span>
          </p>
        </div>
        <Link
          to="/app/explorer"
          className="inline-flex items-center gap-1.5 rounded-lg bg-forest-800 px-3.5 py-2 text-xs font-semibold text-white hover:bg-forest-900"
        >
          Open Interactive Map
          <ArrowUpRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {/* Top 6 KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Monitored Area</span>
              <MapPin className="h-4 w-4 text-forest-600" />
            </div>
            <div className="mt-2 text-2xl font-bold text-slate-900">
              {kpis.total_area_ha.toLocaleString()} <span className="text-sm font-medium text-slate-500">ha</span>
            </div>
            <div className="mt-1 text-[11px] text-slate-500">{kpis.monitored_fields} active parcels</div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Detected Crops</span>
              <Layers className="h-4 w-4 text-forest-600" />
            </div>
            <div className="mt-2 text-2xl font-bold text-slate-900">{kpis.detected_crop_types}</div>
            <div className="mt-1 text-[11px] text-slate-500">RF / XGBoost classified</div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Healthy Crop Area</span>
              <Sprout className="h-4 w-4 text-emerald-600" />
            </div>
            <div className="mt-2 text-2xl font-bold text-emerald-700">{kpis.healthy_area_pct}%</div>
            <div className="mt-1 text-[11px] text-slate-500">Optimal canopy & moisture</div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Moderate Stress</span>
              <AlertTriangle className="h-4 w-4 text-orange-500" />
            </div>
            <div className="mt-2 text-2xl font-bold text-orange-600">{kpis.moderate_stress_pct}%</div>
            <div className="mt-1 text-[11px] text-slate-500">Irrigation recommended</div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Severe Stress</span>
              <AlertTriangle className="h-4 w-4 text-red-600" />
            </div>
            <div className="mt-2 text-2xl font-bold text-red-600">{kpis.severe_stress_pct}%</div>
            <div className="mt-1 text-[11px] text-slate-500">{kpis.urgent_fields_count} urgent fields</div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Est. Water Deficit</span>
              <Droplets className="h-4 w-4 text-sky-600" />
            </div>
            <div className="mt-2 text-2xl font-bold text-slate-900">
              {kpis.mean_water_deficit_mm} <span className="text-sm font-medium text-slate-500">mm</span>
            </div>
            <div className="mt-1 text-[11px] text-slate-500">
              {kpis.total_irrigation_volume_m3.toLocaleString()} m³ req.
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Charts Row 1: Crop Distribution + Stress Distribution */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <Card className="lg:col-span-5">
          <CardHeader>
            <div>
              <CardTitle>Crop Area Distribution</CardTitle>
              <CardSubtitle>Multi-temporal Sentinel-2 + SAR classification</CardSubtitle>
            </div>
            <Badge variant="forest">{data.status.data_mode === 'LIVE SATELLITE DATA' ? 'ML Live' : 'Demo ML'}</Badge>
          </CardHeader>
          <CardContent>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={data.crop_distribution}
                    dataKey="area_ha"
                    nameKey="crop_type"
                    cx="50%"
                    cy="50%"
                    innerRadius={52}
                    outerRadius={88}
                    paddingAngle={2}
                  >
                    {data.crop_distribution.map((entry) => (
                      <Cell
                        key={entry.crop_type}
                        fill={CROP_COLORS[entry.crop_type] || '#64748b'}
                      />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(val: number, name: string) => [`${val.toFixed(1)} ha`, name]}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
              {data.crop_distribution.map((c) => (
                <div key={c.crop_type} className="flex items-center justify-between rounded-md bg-slate-50 px-2.5 py-1.5">
                  <span className="flex items-center gap-1.5 font-medium text-slate-700">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: CROP_COLORS[c.crop_type] || '#64748b' }}
                    />
                    {c.crop_type}
                  </span>
                  <span className="font-semibold text-slate-900">{c.area_pct}%</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-7">
          <CardHeader>
            <div>
              <CardTitle>8-Day Water Deficit & Evapotranspiration Trend</CardTitle>
              <CardSubtitle>Command-area mean ETc (mm), effective rainfall, and water deficit</CardSubtitle>
            </div>
            <Badge variant="slate">ETc = Kc × ET0</Badge>
          </CardHeader>
          <CardContent>
            <div className="h-80 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data.water_deficit_trend}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="period_label" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} unit=" mm" />
                  <Tooltip />
                  <Area
                    type="monotone"
                    dataKey="etc_mm"
                    name="Crop ETc (mm)"
                    stroke="#1d5139"
                    fill="#1d5139"
                    fillOpacity={0.14}
                  />
                  <Area
                    type="monotone"
                    dataKey="effective_rainfall_mm"
                    name="Effective Rain (mm)"
                    stroke="#0284c7"
                    fill="#0284c7"
                    fillOpacity={0.14}
                  />
                  <Area
                    type="monotone"
                    dataKey="water_deficit_mm"
                    name="Water Deficit (mm)"
                    stroke="#dc2626"
                    fill="#dc2626"
                    fillOpacity={0.22}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Charts Row 2: Moisture Stress Distribution + Growth Stage Distribution */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Moisture Stress Breakdown</CardTitle>
              <CardSubtitle>Stage-aware optical + SAR backscatter fusion</CardSubtitle>
            </div>
          </CardHeader>
          <CardContent>
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.stress_distribution}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="category" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} unit=" ha" />
                  <Tooltip />
                  <Bar dataKey="area_ha" name="Area (ha)" radius={[6, 6, 0, 0]}>
                    {data.stress_distribution.map((item) => (
                      <Cell key={item.category} fill={item.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <CardTitle>Crop Growth-Stage Distribution</CardTitle>
              <CardSubtitle>Active phenology across monitored parcels</CardSubtitle>
            </div>
          </CardHeader>
          <CardContent>
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.growth_stage_distribution} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis type="number" tick={{ fontSize: 11 }} />
                  <YAxis type="category" dataKey="stage" width={145} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="field_count" name="Fields" fill="#256647" radius={[0, 6, 6, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Alerts + Satellite Observations */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader>
            <div>
              <CardTitle>Critical Irrigation Alerts</CardTitle>
              <CardSubtitle>Fields prioritized by moisture stress & 8-day water deficit</CardSubtitle>
            </div>
            <Link to="/app/advisory" className="text-xs font-semibold text-forest-700 hover:underline">
              View All Advisories →
            </Link>
          </CardHeader>
          <CardContent className="divide-y divide-slate-100 p-0">
            {data.critical_alerts.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">
                No severe or moderate moisture stress alerts for the current filter selection.
              </div>
            ) : (
              data.critical_alerts.map((al) => (
                <div key={al.field_id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <Link
                        to={`/app/fields/${al.field_id}`}
                        className="text-xs font-bold text-forest-800 hover:underline"
                      >
                        {al.field_id}
                      </Link>
                      <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${stressBadgeClass(al.stress_category)}`}>
                        {al.stress_category}
                      </span>
                      <span className="text-[11px] text-slate-500">{al.canal_reach}</span>
                    </div>
                    <p className="mt-1 text-xs text-slate-600">{al.message}</p>
                  </div>
                  <div className="text-right">
                    <div className="text-xs font-bold text-red-700">{al.water_deficit_mm} mm</div>
                    <div className="text-[10px] text-slate-400">8-day deficit</div>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader>
            <div>
              <CardTitle>Recent Satellite Observations</CardTitle>
              <CardSubtitle>Optical & Microwave SAR overpass metadata</CardSubtitle>
            </div>
            <Satellite className="h-4 w-4 text-forest-700" />
          </CardHeader>
          <CardContent className="divide-y divide-slate-100 p-0">
            {data.recent_observations.slice(0, 6).map((obs) => (
              <div key={obs.observation_id} className="flex items-center justify-between px-5 py-3 text-xs">
                <div>
                  <div className="font-semibold text-slate-800">{obs.sensor}</div>
                  <div className="text-[11px] text-slate-500">
                    {obs.acquisition_date} · {obs.spatial_resolution_m}m · {obs.provenance}
                  </div>
                </div>
                <div className="text-right">
                  {obs.polarization ? (
                    <Badge variant="forest">{obs.polarization}</Badge>
                  ) : (
                    <Badge variant={obs.sar_gap_filled ? 'amber' : 'emerald'}>
                      Cloud {obs.cloud_cover_pct}%
                    </Badge>
                  )}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};
