import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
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
import type { PhenologyResponse } from '@/types/agro';

export const GrowthMonitoringPage: React.FC = () => {
  const { filters, refreshNonce } = useFilters();
  const [data, setData] = useState<PhenologyResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = () => {
    setLoading(true);
    setError(null);
    agroApi
      .getPhenology(filters)
      .then(setData)
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters, refreshNonce]);

  if (loading) return <LoadingState message="Analyzing multi-temporal crop phenology..." />;
  if (error || !data) return <ErrorState error={error || 'Phenology data unavailable'} onRetry={load} />;

  return (
    <div className="space-y-5">
      <DataModeBanner status={data.status} />

      <div>
        <h1 className="text-xl font-bold text-slate-900">Crop Phenology & Growth-Stage Monitoring</h1>
        <p className="mt-0.5 text-xs text-slate-600">
          Tracking Sowing/Emergence, Vegetative, Reproductive/Flowering, Maturity, and Harvest using multi-temporal optical & SAR signals
        </p>
      </div>

      {/* Stage Distribution Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {data.stage_distribution.map((s) => (
          <Card key={s.stage}>
            <CardContent className="p-4">
              <div className="text-[11px] font-semibold text-forest-700">{s.stage}</div>
              <div className="mt-1.5 text-2xl font-bold text-slate-900">{s.field_count}</div>
              <div className="text-[11px] text-slate-500">
                {s.area_ha.toFixed(1)} ha ({s.area_pct}%)
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Multi-Temporal Curve vs Historical */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Vegetation Index Time Series & Historical Comparison</CardTitle>
            <CardSubtitle>Mean command-area NDVI, EVI, NDWI, and SAR VH/VV ratio vs historical baseline</CardSubtitle>
          </div>
          <Badge variant="slate">{data.provenance}</Badge>
        </CardHeader>
        <CardContent>
          <div className="h-80 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data.vegetation_timeseries}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis domain={[-0.1, 0.9]} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Line type="monotone" dataKey="ndvi" name="Observed NDVI" stroke="#15803d" strokeWidth={2.4} />
                <Line
                  type="monotone"
                  dataKey="historical_ndvi"
                  name="Historical NDVI Baseline"
                  stroke="#94a3b8"
                  strokeDasharray="5 4"
                  strokeWidth={2}
                />
                <Line type="monotone" dataKey="evi" name="EVI" stroke="#0284c7" strokeWidth={1.8} />
                <Line type="monotone" dataKey="ndwi" name="NDWI" stroke="#0d9488" strokeWidth={1.8} />
                <Line type="monotone" dataKey="sar_vh_vv" name="SAR VH/VV Ratio" stroke="#6366f1" strokeWidth={1.8} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      {/* Crop Growth Timelines */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Configurable Crop-Specific Growth Stage Calendars & Kc Curves</CardTitle>
            <CardSubtitle>Stage durations (days) and FAO-56 crop coefficients (Kc) per crop</CardSubtitle>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {data.crop_timelines.map((ct) => (
            <div key={ct.crop_type} className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-800">{ct.crop_type}</span>
                <span className="text-slate-500">
                  Total Duration: {ct.total_duration_days} days · Peak NDVI Ref: {ct.peak_ndvi}
                </span>
              </div>
              <div className="flex h-8 w-full overflow-hidden rounded-lg border border-slate-200">
                {ct.stages.map((st, idx) => {
                  const pct = (st.duration_days / ct.total_duration_days) * 100;
                  const colors = [
                    'bg-lime-100 text-lime-900',
                    'bg-emerald-200 text-emerald-950',
                    'bg-forest-600 text-white',
                    'bg-amber-200 text-amber-950',
                    'bg-orange-200 text-orange-950',
                  ];
                  return (
                    <div
                      key={st.stage}
                      style={{ width: `${pct}%` }}
                      className={`flex items-center justify-center border-r border-white/60 px-1 text-[10px] font-semibold last:border-r-0 ${
                        colors[idx % colors.length]
                      }`}
                      title={`${st.stage}: ${st.duration_days}d (Kc=${st.kc})`}
                    >
                      <span className="truncate">
                        {st.stage.split('/')[0]} ({st.duration_days}d · Kc {st.kc})
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Field Phenology Table */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Field-Level Phenology Summary</CardTitle>
            <CardSubtitle>Start of Season (SOS), peak vegetation date, and current stage</CardSubtitle>
          </div>
        </CardHeader>
        <CardContent className="max-h-96 overflow-auto p-0">
          <table className="w-full text-left text-xs">
            <thead className="sticky top-0 border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
              <tr>
                <th className="px-4 py-2.5">Field ID</th>
                <th className="px-4 py-2.5">Crop</th>
                <th className="px-4 py-2.5">Current Stage</th>
                <th className="px-4 py-2.5">DAS</th>
                <th className="px-4 py-2.5">Start of Season</th>
                <th className="px-4 py-2.5">Peak Veg. Date</th>
                <th className="px-4 py-2.5">Duration</th>
                <th className="px-4 py-2.5">NDVI</th>
                <th className="px-4 py-2.5">Kc</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.field_phenology.slice(0, 30).map((f) => (
                <tr key={f.field_id} className="hover:bg-slate-50">
                  <td className="px-4 py-2.5 font-semibold text-forest-800">
                    <Link to={`/app/fields/${f.field_id}`} className="hover:underline">
                      {f.field_id}
                    </Link>
                  </td>
                  <td className="px-4 py-2.5">{f.predicted_crop}</td>
                  <td className="px-4 py-2.5">
                    <Badge variant="forest">{f.growth_stage}</Badge>
                  </td>
                  <td className="px-4 py-2.5">{f.days_after_sowing} d</td>
                  <td className="px-4 py-2.5 font-mono text-[11px]">{f.sos_date}</td>
                  <td className="px-4 py-2.5 font-mono text-[11px]">{f.peak_vegetation_date}</td>
                  <td className="px-4 py-2.5">{f.expected_growth_duration_days} d</td>
                  <td className="px-4 py-2.5 font-mono">{f.ndvi.toFixed(2)}</td>
                  <td className="px-4 py-2.5 font-mono">{f.kc.toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
};
