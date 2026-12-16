import React from 'react';
import { AlertTriangle, Database, Loader2, Radio, RefreshCw } from 'lucide-react';
import type { DataModeStatus } from '@/types/agro';

export const DataModeBanner: React.FC<{ status?: DataModeStatus }> = ({ status }) => {
  if (!status) return null;
  const isLive = status.data_mode === 'LIVE SATELLITE DATA';

  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-xs ${
        isLive
          ? 'border-emerald-200 bg-emerald-50/80 text-emerald-900'
          : 'border-amber-200 bg-amber-50/75 text-amber-950'
      }`}
    >
      <div className="flex items-center gap-2.5">
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-semibold tracking-wide ${
            isLive ? 'bg-emerald-600 text-white' : 'bg-amber-600 text-white'
          }`}
        >
          {isLive ? <Radio className="h-3 w-3" /> : <Database className="h-3 w-3" />}
          {status.data_mode}
        </span>
        <span className="text-slate-700">{status.reason}</span>
      </div>
      <span className="font-mono text-[11px] text-slate-500">
        Processed: {new Date(status.last_updated).toLocaleString()}
      </span>
    </div>
  );
};

export const LoadingState: React.FC<{ message?: string }> = ({
  message = 'Running multi-source satellite & agro-meteorological pipeline...',
}) => (
  <div className="flex min-h-[320px] flex-col items-center justify-center gap-3 rounded-xl border border-slate-200 bg-white p-8 text-center">
    <Loader2 className="h-8 w-8 animate-spin text-forest-700" />
    <p className="text-sm font-medium text-slate-700">{message}</p>
    <p className="text-xs text-slate-400">
      Fusing Sentinel-2 optical, Sentinel-1 SAR, CHIRPS rainfall & ERA5-Land ET0
    </p>
  </div>
);

export const ErrorState: React.FC<{ error: string; onRetry?: () => void }> = ({
  error,
  onRetry,
}) => (
  <div className="flex min-h-[260px] flex-col items-center justify-center gap-3 rounded-xl border border-red-200 bg-red-50/60 p-8 text-center">
    <AlertTriangle className="h-8 w-8 text-red-600" />
    <h3 className="text-sm font-semibold text-red-900">Unable to load analysis data</h3>
    <p className="max-w-lg text-xs text-red-700">{error}</p>
    {onRetry && (
      <button
        onClick={onRetry}
        className="mt-1 inline-flex items-center gap-1.5 rounded-lg bg-red-700 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-red-800"
      >
        <RefreshCw className="h-3.5 w-3.5" />
        Retry Request
      </button>
    )}
  </div>
);

export const EmptyState: React.FC<{ title: string; description: string }> = ({
  title,
  description,
}) => (
  <div className="flex min-h-[220px] flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50/60 p-8 text-center">
    <p className="text-sm font-medium text-slate-700">{title}</p>
    <p className="max-w-md text-xs text-slate-500">{description}</p>
  </div>
);
