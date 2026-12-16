import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Radio } from 'lucide-react';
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
import { advisoryBadgeClass, stressBadgeClass } from '@/lib/utils';
import type { FieldDetailResponse } from '@/types/agro';

export const FieldDetailPage: React.FC = () => {
  const { fieldId = 'BAR-F001' } = useParams();
  const { filters, refreshNonce } = useFilters();
  const [data, setData] = useState<FieldDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = () => {
    setLoading(true);
    setError(null);
    agroApi
      .getFieldDetail(fieldId, filters)
      .then(setData)
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fieldId, filters, refreshNonce]);

  if (loading) return <LoadingState message={`Loading field ${fieldId} telemetry...`} />;
  if (error || !data) return <ErrorState error={error || 'Field not found'} onRetry={load} />;

  const { field, timeseries } = data;

  return (
    <div className="space-y-5">
      <DataModeBanner status={data.status} />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            to="/app/explorer"
            className="mb-1 inline-flex items-center gap-1 text-xs font-semibold text-forest-700 hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Satellite Explorer
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl font-bold text-slate-900">Parcel {field.field_id}</h1>
            <span className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${stressBadgeClass(field.stress_category)}`}>
              {field.stress_category}
            </span>
            <span className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${advisoryBadgeClass(field.advisory_category)}`}>
              {field.advisory_category}
            </span>
          </div>
          <p className="mt-0.5 text-xs text-slate-600">
            {field.farmer_cluster} · {field.canal_reach} · {field.area_ha} ha · Crop: <strong>{field.predicted_crop}</strong> ({(field.classification_confidence * 100).toFixed(1)}% conf.)
          </p>
        </div>
      </div>

      {/* Metrics Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <Card>
          <CardContent className="p-3.5">
            <div className="text-[11px] text-slate-500">Growth Stage</div>
            <div className="mt-1 text-sm font-bold text-slate-900">{field.growth_stage}</div>
            <div className="text-[11px] text-slate-500">{field.days_after_sowing} DAS</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-3.5">
            <div className="text-[11px] text-slate-500">Optical NDVI / NDWI</div>
            <div className="mt-1 text-sm font-bold text-slate-900">
              {field.ndvi.toFixed(2)} / {field.ndwi.toFixed(2)}
            </div>
            <div className="text-[11px] text-slate-500">VCI: {field.vci.toFixed(1)}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-3.5">
            <div className="text-[11px] text-slate-500">SAR VV / VH (dB)</div>
            <div className="mt-1 text-sm font-bold text-slate-900">
              {field.sar_vv_db.toFixed(1)} / {field.sar_vh_db.toFixed(1)}
            </div>
            <div className="text-[11px] text-slate-500">VH/VV: {field.sar_vh_vv_ratio.toFixed(2)}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-3.5">
            <div className="text-[11px] text-slate-500">Crop ETc (8-Day)</div>
            <div className="mt-1 text-sm font-bold text-slate-900">{field.etc_mm_8day} mm</div>
            <div className="text-[11px] text-slate-500">Kc={field.kc.toFixed(2)} · ET0={field.et0_mm_8day}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-3.5">
            <div className="text-[11px] text-slate-500">Water Deficit</div>
            <div className="mt-1 text-sm font-bold text-red-700">{field.water_deficit_mm} mm</div>
            <div className="text-[11px] text-slate-500">Soil: {field.soil_water_available_mm} mm</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-3.5">
            <div className="text-[11px] text-slate-500">Rec. Irrigation</div>
            <div className="mt-1 text-sm font-bold text-forest-800">{field.recommended_irrigation_mm} mm</div>
            <div className="text-[11px] text-slate-500">{field.priority_level} priority</div>
          </CardContent>
        </Card>
      </div>

      {/* Advisory Box */}
      <Card>
        <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4 text-xs">
          <div>
            <div className="font-bold text-slate-900">Advisory Explanation</div>
            <p className="mt-1 text-slate-700">{field.advisory_explanation}</p>
          </div>
          {field.sar_fallback_active && (
            <Badge variant="amber">
              <Radio className="h-3 w-3" />
              SAR Cloud Compensation Active ({field.cloud_cover_pct}% cloud)
            </Badge>
          )}
        </CardContent>
      </Card>

      {/* Optical & SAR Time Series Charts */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Optical Vegetation Trajectory</CardTitle>
              <CardSubtitle>Observed NDVI vs historical crop baseline, EVI, and NDWI</CardSubtitle>
            </div>
          </CardHeader>
          <CardContent>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={timeseries}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="epoch_label" tick={{ fontSize: 10 }} />
                  <YAxis domain={[-0.2, 1]} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Legend />
                  <Line type="monotone" dataKey="ndvi" name="NDVI" stroke="#16a34a" strokeWidth={2.2} />
                  <Line type="monotone" dataKey="ndvi_historical_avg" name="Baseline NDVI" stroke="#94a3b8" strokeDasharray="4 3" />
                  <Line type="monotone" dataKey="ndwi" name="NDWI" stroke="#0284c7" strokeWidth={1.8} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <CardTitle>Microwave SAR & Water Deficit History</CardTitle>
              <CardSubtitle>Sentinel-1 VH/VV ratio alongside 8-day water deficit (mm)</CardSubtitle>
            </div>
          </CardHeader>
          <CardContent>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={timeseries}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="epoch_label" tick={{ fontSize: 10 }} />
                  <YAxis yAxisId="left" tick={{ fontSize: 11 }} />
                  <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 11 }} unit=" mm" />
                  <Tooltip />
                  <Legend />
                  <Line yAxisId="left" type="monotone" dataKey="sar_vh_vv_ratio" name="SAR VH/VV Ratio" stroke="#4f46e5" strokeWidth={2} />
                  <Line yAxisId="right" type="monotone" dataKey="water_deficit_mm" name="Water Deficit (mm)" stroke="#dc2626" strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};
