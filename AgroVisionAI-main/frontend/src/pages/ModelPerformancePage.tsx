import React, { useEffect, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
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
import type { ModelPerformanceResponse } from '@/types/agro';

export const ModelPerformancePage: React.FC = () => {
  const { filters, refreshNonce } = useFilters();
  const [data, setData] = useState<ModelPerformanceResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = () => {
    setLoading(true);
    setError(null);
    agroApi
      .getModelPerformance(filters)
      .then(setData)
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters, refreshNonce]);

  if (loading) return <LoadingState message="Computing model validation & transparency metrics..." />;
  if (error || !data) return <ErrorState error={error || 'Model metrics unavailable'} onRetry={load} />;

  const activeEval =
    filters.modelType === 'xgboost' ? data.comparison_model : data.primary_model;

  return (
    <div className="space-y-5">
      <DataModeBanner status={data.status} />

      <div>
        <h1 className="text-xl font-bold text-slate-900">Model Performance & Scientific Transparency</h1>
        <p className="mt-0.5 text-xs text-slate-600">
          Out-of-fold ML validation metrics, stress fusion benchmark notes, data availability, and provenance disclosure
        </p>
      </div>

      {/* Primary vs Comparison Model Cards */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {[data.primary_model, data.comparison_model].map((m) => (
          <Card key={m.model_name}>
            <CardHeader>
              <div>
                <CardTitle>{m.model_name}</CardTitle>
                <CardSubtitle>{m.validation_strategy} · N={m.sample_count}</CardSubtitle>
              </div>
              <Badge variant="forest">{m.overall_accuracy_pct}% Acc</Badge>
            </CardHeader>
            <CardContent className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
              <div className="rounded-lg bg-slate-50 p-3">
                <div className="text-slate-500">Precision</div>
                <div className="mt-1 text-lg font-bold text-slate-900">
                  {(m.precision_weighted * 100).toFixed(1)}%
                </div>
              </div>
              <div className="rounded-lg bg-slate-50 p-3">
                <div className="text-slate-500">Recall</div>
                <div className="mt-1 text-lg font-bold text-slate-900">
                  {(m.recall_weighted * 100).toFixed(1)}%
                </div>
              </div>
              <div className="rounded-lg bg-slate-50 p-3">
                <div className="text-slate-500">F1 Score</div>
                <div className="mt-1 text-lg font-bold text-slate-900">
                  {m.f1_score_weighted.toFixed(3)}
                </div>
              </div>
              <div className="rounded-lg bg-slate-50 p-3">
                <div className="text-slate-500">Cohen&apos;s Kappa</div>
                <div className="mt-1 text-lg font-bold text-slate-900">
                  {m.cohens_kappa.toFixed(3)}
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Feature Importance + Stress Evaluation */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader>
            <div>
              <CardTitle>Feature Importance ({activeEval.model_name})</CardTitle>
              <CardSubtitle>Relative contribution of multi-temporal optical & SAR predictors</CardSubtitle>
            </div>
          </CardHeader>
          <CardContent>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={activeEval.feature_importance} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis type="number" tick={{ fontSize: 11 }} />
                  <YAxis type="category" dataKey="feature" width={155} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="importance" fill="#256647" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader>
            <div>
              <CardTitle>Moisture Stress Evaluation Status</CardTitle>
              <CardSubtitle>Rule-based multi-sensor fusion transparency</CardSubtitle>
            </div>
            <Badge variant="amber">No Field Ground-Truth</Badge>
          </CardHeader>
          <CardContent className="space-y-4 text-xs">
            <p className="leading-relaxed text-slate-600">{data.stress_evaluation.note}</p>
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-lg border border-slate-200 p-3">
                <div className="text-slate-500">Optical Baseline Agreement</div>
                <div className="mt-1 text-xl font-bold text-slate-900">
                  {data.stress_evaluation.baseline_agreement_pct}%
                </div>
              </div>
              <div className="rounded-lg border border-slate-200 p-3">
                <div className="text-slate-500">SAR-Assisted Fields</div>
                <div className="mt-1 text-xl font-bold text-indigo-700">
                  {data.stress_evaluation.sar_assisted_fields_count}
                </div>
              </div>
            </div>

            <div className="space-y-2 border-t border-slate-100 pt-3">
              <div className="flex items-center gap-1.5 font-semibold text-forest-800">
                <ShieldCheck className="h-4 w-4" />
                Scientific Transparency Commitments
              </div>
              <ul className="list-disc space-y-1.5 pl-4 text-slate-600">
                {data.transparency_notes.map((n, i) => (
                  <li key={i}>{n}</li>
                ))}
              </ul>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Data Availability Table */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Dataset Availability & Processing Provenance</CardTitle>
            <CardSubtitle>Last processed: {new Date(data.status.last_updated).toLocaleString()}</CardSubtitle>
          </div>
        </CardHeader>
        <CardContent className="overflow-x-auto p-0">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
              <tr>
                <th className="px-4 py-2.5">Data Source</th>
                <th className="px-4 py-2.5">Pipeline Role</th>
                <th className="px-4 py-2.5">Current Mode</th>
                <th className="px-4 py-2.5">Temporal Cadence</th>
                <th className="px-4 py-2.5">Cloud-Masked Epochs</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.data_availability.map((d) => (
                <tr key={d.source}>
                  <td className="px-4 py-2.5 font-semibold text-slate-800">{d.source}</td>
                  <td className="px-4 py-2.5 text-slate-600">{d.role}</td>
                  <td className="px-4 py-2.5">
                    <Badge variant={d.status.includes('Live') ? 'emerald' : 'amber'}>
                      {d.status}
                    </Badge>
                  </td>
                  <td className="px-4 py-2.5">{d.temporal_cadence}</td>
                  <td className="px-4 py-2.5 font-mono">{d.cloud_masked_epochs}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
};
