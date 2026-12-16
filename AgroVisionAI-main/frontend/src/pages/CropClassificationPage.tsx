import React, { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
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
import { CROP_COLORS } from '@/lib/utils';
import type { CropClassificationResponse } from '@/types/agro';

export const CropClassificationPage: React.FC = () => {
  const { filters, meta, refreshNonce, updateFilter } = useFilters();
  const [data, setData] = useState<CropClassificationResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = () => {
    setLoading(true);
    setError(null);
    agroApi
      .getCropClassification(filters)
      .then(setData)
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters, refreshNonce]);

  if (loading) return <LoadingState message="Training & evaluating crop classification model..." />;
  if (error || !data) return <ErrorState error={error || 'Classification unavailable'} onRetry={load} />;

  const { evaluation } = data;
  const regionObj = meta?.regions.find((r) => r.id === filters.regionId);
  const center: [number, number] = regionObj
    ? [regionObj.center_lat, regionObj.center_lon]
    : [23.245, 87.855];

  return (
    <div className="space-y-5">
      <DataModeBanner status={data.status} />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Automated Crop Type Classification</h1>
          <p className="mt-0.5 text-xs text-slate-600">
            Multi-temporal Sentinel-2 (NDVI, EVI, NDWI) + Sentinel-1 SAR (VV, VH, VH/VV) feature classification
          </p>
        </div>

        <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white p-1">
          {(['random_forest', 'xgboost'] as const).map((m) => (
            <button
              key={m}
              onClick={() => updateFilter('modelType', m)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                filters.modelType === m
                  ? 'bg-forest-800 text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {m === 'random_forest' ? 'Random Forest (Primary)' : 'XGBoost (Alternative)'}
            </button>
          ))}
        </div>
      </div>

      {/* Model Validation KPI Strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <Card>
          <CardContent className="p-4">
            <div className="text-xs text-slate-500">Overall Accuracy</div>
            <div className="mt-1 text-2xl font-bold text-forest-800">
              {evaluation.overall_accuracy_pct}%
            </div>
            <div className="text-[11px] text-slate-500">{evaluation.validation_strategy}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-xs text-slate-500">Weighted Precision</div>
            <div className="mt-1 text-2xl font-bold text-slate-900">
              {(evaluation.precision_weighted * 100).toFixed(1)}%
            </div>
            <div className="text-[11px] text-slate-500">Out-of-fold validation</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-xs text-slate-500">Weighted Recall</div>
            <div className="mt-1 text-2xl font-bold text-slate-900">
              {(evaluation.recall_weighted * 100).toFixed(1)}%
            </div>
            <div className="text-[11px] text-slate-500">N = {evaluation.sample_count} parcels</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-xs text-slate-500">Weighted F1 Score</div>
            <div className="mt-1 text-2xl font-bold text-slate-900">
              {evaluation.f1_score_weighted.toFixed(3)}
            </div>
            <div className="text-[11px] text-slate-500">Macro-balanced check</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-xs text-slate-500">Cohen&apos;s Kappa</div>
            <div className="mt-1 text-2xl font-bold text-slate-900">
              {evaluation.cohens_kappa.toFixed(3)}
            </div>
            <div className="text-[11px] text-slate-500">Inter-class agreement</div>
          </CardContent>
        </Card>
      </div>

      {/* Classification Map + Crop Area Stats */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <InteractiveFieldMap
            geojson={data.geojson}
            center={center}
            zoom={13}
            initialLayer="crop"
            heightClass="h-[460px]"
          />
        </div>

        <Card className="lg:col-span-5">
          <CardHeader>
            <div>
              <CardTitle>Crop-Wise Area & Confidence</CardTitle>
              <CardSubtitle>{data.model_used} · Provenance: {data.provenance}</CardSubtitle>
            </div>
            <Badge variant="forest">{data.crop_stats.length} Crops</Badge>
          </CardHeader>
          <CardContent className="overflow-x-auto p-0">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                <tr>
                  <th className="px-4 py-2.5">Crop Category</th>
                  <th className="px-4 py-2.5">Fields</th>
                  <th className="px-4 py-2.5">Area (ha)</th>
                  <th className="px-4 py-2.5">Share</th>
                  <th className="px-4 py-2.5">Avg Conf.</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.crop_stats.map((row) => (
                  <tr key={row.crop_type} className="hover:bg-slate-50">
                    <td className="flex items-center gap-2 px-4 py-2.5 font-semibold text-slate-800">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: CROP_COLORS[row.crop_type] || '#64748b' }}
                      />
                      {row.crop_type}
                    </td>
                    <td className="px-4 py-2.5">{row.field_count}</td>
                    <td className="px-4 py-2.5">{row.area_ha.toFixed(1)}</td>
                    <td className="px-4 py-2.5">{row.area_pct}%</td>
                    <td className="px-4 py-2.5 font-mono">
                      {(row.avg_confidence * 100).toFixed(1)}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      </div>

      {/* Feature Importance & Confusion Matrix */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <Card className="lg:col-span-6">
          <CardHeader>
            <div>
              <CardTitle>Top Temporal & Spectral Feature Importance</CardTitle>
              <CardSubtitle>Multi-temporal Sentinel-2 & Sentinel-1 predictors</CardSubtitle>
            </div>
          </CardHeader>
          <CardContent>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={evaluation.feature_importance.slice(0, 10)} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis type="number" tick={{ fontSize: 11 }} />
                  <YAxis type="category" dataKey="feature" width={145} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="importance" name="Importance" fill="#1d5139" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-6">
          <CardHeader>
            <div>
              <CardTitle>Out-of-Fold Confusion Matrix</CardTitle>
              <CardSubtitle>Rows: Ground-truth label · Columns: Predicted crop</CardSubtitle>
            </div>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <table className="w-full border-collapse text-center text-xs">
              <thead>
                <tr>
                  <th className="border border-slate-200 bg-slate-50 px-2 py-2 text-left text-[10px] text-slate-500">
                    Actual \ Pred
                  </th>
                  {evaluation.classes.map((cls) => (
                    <th
                      key={cls}
                      className="border border-slate-200 bg-slate-50 px-2 py-2 text-[10px] font-semibold text-slate-700"
                    >
                      {cls.replace('/Paddy', '')}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {evaluation.confusion_matrix.map((row, rIdx) => (
                  <tr key={evaluation.classes[rIdx]}>
                    <td className="border border-slate-200 bg-slate-50 px-2 py-2 text-left text-[11px] font-semibold text-slate-700">
                      {evaluation.classes[rIdx].replace('/Paddy', '')}
                    </td>
                    {row.map((val, cIdx) => (
                      <td
                        key={cIdx}
                        className={`border border-slate-200 px-2 py-2 font-mono font-semibold ${
                          rIdx === cIdx
                            ? 'bg-emerald-50 text-emerald-800'
                            : val > 0
                            ? 'bg-amber-50/70 text-amber-900'
                            : 'text-slate-400'
                        }`}
                      >
                        {val}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};
