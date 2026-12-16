import React, { useEffect, useState } from 'react';
import { CheckCircle2, RefreshCw, Server, Sliders } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Card, CardContent, CardHeader, CardSubtitle, CardTitle } from '@/components/ui/Card';
import { useFilters } from '@/context/FilterContext';
import { agroApi } from '@/lib/api';

export const SettingsPage: React.FC = () => {
  const { filters, meta, isRefreshing, updateFilter, setSeasonWithDates, triggerRefresh } =
    useFilters();
  const [health, setHealth] = useState<{
    status: string;
    gee_configured: boolean;
    environment: string;
  } | null>(null);
  const [savedBanner, setSavedBanner] = useState(false);

  useEffect(() => {
    agroApi
      .getHealth()
      .then(setHealth)
      .catch(() => setHealth(null));
  }, []);

  const handleApply = async () => {
    await triggerRefresh();
    setSavedBanner(true);
    setTimeout(() => setSavedBanner(false), 3000);
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Platform Settings & Calibration</h1>
        <p className="mt-0.5 text-xs text-slate-600">
          Configure pilot canal command area, ML classifier, moisture stress sensitivity, crop Kc calibration, and GEE connection preference
        </p>
      </div>

      {savedBanner && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-900">
          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          Pipeline re-executed with updated configuration parameters.
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader>
            <div>
              <CardTitle className="flex items-center gap-2">
                <Sliders className="h-4 w-4 text-forest-700" />
                Model & Agronomic Parameters
              </CardTitle>
              <CardSubtitle>Changes propagate across all dashboard analytics and maps</CardSubtitle>
            </div>
          </CardHeader>
          <CardContent className="space-y-4 text-xs">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block font-semibold text-slate-700">Pilot Command Region</label>
                <select
                  value={filters.regionId}
                  onChange={(e) => updateFilter('regionId', e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
                >
                  {(meta?.regions || []).map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block font-semibold text-slate-700">Crop Season</label>
                <select
                  value={filters.season}
                  onChange={(e) => setSeasonWithDates(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
                >
                  {(meta?.seasons || ['Rabi 2025-26', 'Kharif 2025', 'Boro 2025-26']).map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1 block font-semibold text-slate-700">Primary Crop Classifier</label>
              <div className="grid grid-cols-2 gap-2">
                {(['random_forest', 'xgboost'] as const).map((m) => (
                  <button
                    key={m}
                    onClick={() => updateFilter('modelType', m)}
                    className={`rounded-lg border px-3 py-2 text-left font-medium transition ${
                      filters.modelType === m
                        ? 'border-forest-700 bg-forest-50 text-forest-900'
                        : 'border-slate-200 bg-white text-slate-600'
                    }`}
                  >
                    {m === 'random_forest' ? 'Random Forest (Primary)' : 'XGBoost (Alternative)'}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <div className="mb-1 flex justify-between font-semibold text-slate-700">
                  <span>Stress Threshold Sensitivity</span>
                  <span className="font-mono text-forest-800">{filters.stressSensitivity.toFixed(1)}×</span>
                </div>
                <input
                  type="range"
                  min="0.7"
                  max="1.4"
                  step="0.1"
                  value={filters.stressSensitivity}
                  onChange={(e) => updateFilter('stressSensitivity', parseFloat(e.target.value))}
                  className="w-full accent-forest-700"
                />
                <p className="mt-1 text-[11px] text-slate-500">
                  Higher values tighten optical/SAR thresholds for earlier stress alerts.
                </p>
              </div>

              <div>
                <div className="mb-1 flex justify-between font-semibold text-slate-700">
                  <span>Crop Coefficient (Kc) Multiplier</span>
                  <span className="font-mono text-forest-800">{filters.kcAdjustment.toFixed(2)}×</span>
                </div>
                <input
                  type="range"
                  min="0.80"
                  max="1.20"
                  step="0.05"
                  value={filters.kcAdjustment}
                  onChange={(e) => updateFilter('kcAdjustment', parseFloat(e.target.value))}
                  className="w-full accent-forest-700"
                />
                <p className="mt-1 text-[11px] text-slate-500">
                  Adjusts local FAO-56 Kc values for cultivar vigor or micro-climate wind/humidity.
                </p>
              </div>
            </div>

            <label className="flex cursor-pointer items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5">
              <div>
                <div className="font-semibold text-slate-800">Prefer Live Google Earth Engine</div>
                <div className="text-[11px] text-slate-500">
                  Requires GEE_PROJECT_ID and service account credentials on the backend; falls back safely to Demo Mode if unavailable.
                </div>
              </div>
              <input
                type="checkbox"
                checked={filters.preferLiveSatellite}
                onChange={(e) => updateFilter('preferLiveSatellite', e.target.checked)}
                className="h-4 w-4 accent-forest-700"
              />
            </label>

            <button
              onClick={handleApply}
              disabled={isRefreshing}
              className="inline-flex items-center gap-2 rounded-lg bg-forest-800 px-4 py-2 text-xs font-semibold text-white hover:bg-forest-900 disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
              Apply & Re-run 10-Stage Pipeline
            </button>
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader>
            <div>
              <CardTitle className="flex items-center gap-2">
                <Server className="h-4 w-4 text-forest-700" />
                Backend & Environment Diagnostics
              </CardTitle>
              <CardSubtitle>API connectivity and satellite credential status</CardSubtitle>
            </div>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            <div className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2.5">
              <span className="text-slate-600">Configured API URL</span>
              <span className="font-mono font-semibold text-slate-800">{agroApi.baseUrl}</span>
            </div>
            <div className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2.5">
              <span className="text-slate-600">Backend Health</span>
              <Badge variant={health?.status === 'healthy' ? 'emerald' : 'red'}>
                {health ? health.status.toUpperCase() : 'UNREACHABLE'}
              </Badge>
            </div>
            <div className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2.5">
              <span className="text-slate-600">GEE Credentials</span>
              <Badge variant={health?.gee_configured ? 'emerald' : 'amber'}>
                {health?.gee_configured ? 'Configured' : 'Not Configured (Demo Mode)'}
              </Badge>
            </div>
            <div className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2.5">
              <span className="text-slate-600">Environment</span>
              <span className="font-mono text-slate-800">{health?.environment || 'unknown'}</span>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};
