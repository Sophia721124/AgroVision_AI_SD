import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Cloud, Radio } from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { InteractiveFieldMap } from '@/components/map/InteractiveFieldMap';
import { Badge } from '@/components/ui/Badge';
import { Card, CardContent, CardHeader, CardSubtitle, CardTitle } from '@/components/ui/Card';
import { DataModeBanner, ErrorState, LoadingState } from '@/components/ui/DataStateBanner';
import { useFilters } from '@/context/FilterContext';
import { agroApi } from '@/lib/api';
import { stressBadgeClass } from '@/lib/utils';
import type { StressCurrentResponse, StressTimeseriesResponse } from '@/types/agro';

export const MoistureStressPage: React.FC = () => {
  const { filters, meta, refreshNonce, updateFilter } = useFilters();
  const [current, setCurrent] = useState<StressCurrentResponse | null>(null);
  const [ts, setTs] = useState<StressTimeseriesResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = () => {
    setLoading(true);
    setError(null);
    Promise.all([agroApi.getStressCurrent(filters), agroApi.getStressTimeseries(filters)])
      .then(([currRes, tsRes]) => {
        setCurrent(currRes);
        setTs(tsRes);
      })
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters, refreshNonce]);

  if (loading) return <LoadingState message="Evaluating stage-aware optical + SAR moisture stress..." />;
  if (error || !current || !ts) return <ErrorState error={error || 'Stress data unavailable'} onRetry={load} />;

  const regionObj = meta?.regions.find((r) => r.id === filters.regionId);
  const center: [number, number] = regionObj
    ? [regionObj.center_lat, regionObj.center_lon]
    : [23.245, 87.855];

  return (
    <div className="space-y-5">
      <DataModeBanner status={current.status} />

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Growth-Stage-Aware Moisture Stress Detection</h1>
          <p className="mt-0.5 text-xs text-slate-600">
            Fuses optical (NDVI/EVI anomalies, NDWI, VCI) and Sentinel-1 microwave SAR (VV, VH, VH/VV ratio)
          </p>
        </div>

        {/* Configurable Sensitivity Slider */}
        <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs">
          <span className="font-semibold text-slate-700">Threshold Sensitivity:</span>
          <input
            type="range"
            min="0.7"
            max="1.4"
            step="0.1"
            value={filters.stressSensitivity}
            onChange={(e) => updateFilter('stressSensitivity', parseFloat(e.target.value))}
            className="accent-forest-700"
          />
          <span className="font-mono font-bold text-forest-800">{filters.stressSensitivity.toFixed(1)}×</span>
        </div>
      </div>

      {/* Category Area Cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {current.summary.map((item) => (
          <Card key={item.category}>
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-700">{item.category}</span>
                <span
                  className="h-3 w-3 rounded-full"
                  style={{ backgroundColor: item.color }}
                />
              </div>
              <div className="mt-2 text-2xl font-bold text-slate-900">{item.area_pct}%</div>
              <div className="text-[11px] text-slate-500">
                {item.area_ha.toFixed(1)} ha · {item.field_count} fields
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* SAR Cloud Compensation Notice */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-indigo-200 bg-indigo-50/75 px-4 py-2.5 text-xs text-indigo-950">
        <div className="flex items-center gap-2">
          <Radio className="h-4 w-4 text-indigo-700" />
          <span>
            <strong>Cloud-Aware Sensor Fusion:</strong> {current.cloudy_sar_assisted_count} fields experienced
            high optical cloud cover (&ge;55%) in the latest epoch and automatically increased Sentinel-1 SAR VH/VV weighting (75% SAR / 25% Optical).
          </span>
        </div>
        <Badge variant="slate">Provenance: {current.provenance}</Badge>
      </div>

      {/* Map + Stage-Wise Stacked Bar */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <InteractiveFieldMap
            geojson={current.geojson}
            center={center}
            zoom={13}
            initialLayer="stress"
            heightClass="h-[460px]"
          />
        </div>

        <Card className="lg:col-span-5">
          <CardHeader>
            <div>
              <CardTitle>Stage-Wise Stress Distribution</CardTitle>
              <CardSubtitle>Fields grouped by phenology stage and stress category</CardSubtitle>
            </div>
          </CardHeader>
          <CardContent>
            <div className="h-80 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={current.stage_wise_stress}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="stage" tick={{ fontSize: 10 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="Healthy" stackId="a" fill="#16a34a" />
                  <Bar dataKey="Mild Stress" stackId="a" fill="#eab308" />
                  <Bar dataKey="Moderate Stress" stackId="a" fill="#f97316" />
                  <Bar dataKey="Severe Stress" stackId="a" fill="#dc2626" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Historical Stress Trend */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Historical Moisture Stress Trend & Cloud Cover</CardTitle>
            <CardSubtitle>16-epoch evolution of stress categories alongside cloud contamination %</CardSubtitle>
          </div>
          <Cloud className="h-4 w-4 text-slate-400" />
        </CardHeader>
        <CardContent>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={ts.series}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis unit="%" tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Area type="monotone" dataKey="healthy_pct" stackId="1" name="Healthy %" stroke="#16a34a" fill="#16a34a" fillOpacity={0.65} />
                <Area type="monotone" dataKey="mild_pct" stackId="1" name="Mild %" stroke="#eab308" fill="#eab308" fillOpacity={0.65} />
                <Area type="monotone" dataKey="moderate_pct" stackId="1" name="Moderate %" stroke="#f97316" fill="#f97316" fillOpacity={0.7} />
                <Area type="monotone" dataKey="severe_pct" stackId="1" name="Severe %" stroke="#dc2626" fill="#dc2626" fillOpacity={0.75} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      {/* Indicators Table */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Satellite Indicators Supporting Classification</CardTitle>
            <CardSubtitle>Observed optical indices & microwave SAR backscatter vs model-inferred stress</CardSubtitle>
          </div>
        </CardHeader>
        <CardContent className="max-h-96 overflow-auto p-0">
          <table className="w-full text-left text-xs">
            <thead className="sticky top-0 border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
              <tr>
                <th className="px-4 py-2.5">Field ID</th>
                <th className="px-4 py-2.5">Crop (Stage)</th>
                <th className="px-4 py-2.5">NDVI Anom</th>
                <th className="px-4 py-2.5">NDWI</th>
                <th className="px-4 py-2.5">VCI</th>
                <th className="px-4 py-2.5">VV / VH (dB)</th>
                <th className="px-4 py-2.5">VH/VV</th>
                <th className="px-4 py-2.5">Cloud / SAR</th>
                <th className="px-4 py-2.5">Inferred Stress</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {current.fields.slice(0, 30).map((f) => (
                <tr key={f.field_id} className="hover:bg-slate-50">
                  <td className="px-4 py-2.5 font-semibold text-forest-800">
                    <Link to={`/app/fields/${f.field_id}`} className="hover:underline">
                      {f.field_id}
                    </Link>
                  </td>
                  <td className="px-4 py-2.5">
                    {f.predicted_crop} <span className="text-slate-400">({f.growth_stage.split('/')[0]})</span>
                  </td>
                  <td className="px-4 py-2.5 font-mono">{f.ndvi_anomaly.toFixed(3)}</td>
                  <td className="px-4 py-2.5 font-mono">{f.ndwi.toFixed(2)}</td>
                  <td className="px-4 py-2.5 font-mono">{f.vci.toFixed(1)}</td>
                  <td className="px-4 py-2.5 font-mono">
                    {f.sar_vv_db.toFixed(1)} / {f.sar_vh_db.toFixed(1)}
                  </td>
                  <td className="px-4 py-2.5 font-mono">{f.sar_vh_vv_ratio.toFixed(2)}</td>
                  <td className="px-4 py-2.5">
                    {f.sar_fallback_active ? (
                      <Badge variant="amber">SAR Assisted ({f.cloud_cover_pct}%)</Badge>
                    ) : (
                      <span className="text-slate-500">{f.cloud_cover_pct}%</span>
                    )}
                  </td>
                  <td className="px-4 py-2.5">
                    <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${stressBadgeClass(f.stress_category)}`}>
                      {f.stress_category}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
};
