import React, { useEffect, useState } from 'react';
import { CloudRain, Database, Layers, Satellite } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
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
import type { DataModeStatus, RegionInfo, SatelliteObservationMeta } from '@/types/agro';

interface ObservationsPayload {
  status: DataModeStatus;
  region: RegionInfo;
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
  observations: SatelliteObservationMeta[];
}

export const DataSourcesPage: React.FC = () => {
  const { filters, refreshNonce } = useFilters();
  const [data, setData] = useState<ObservationsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = () => {
    setLoading(true);
    setError(null);
    agroApi
      .getSatelliteObservations(filters)
      .then(setData)
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters, refreshNonce]);

  if (loading) return <LoadingState message="Loading satellite & meteorological catalog..." />;
  if (error || !data) return <ErrorState error={error || 'Catalog unavailable'} onRetry={load} />;

  return (
    <div className="space-y-5">
      <DataModeBanner status={data.status} />

      <div>
        <h1 className="text-xl font-bold text-slate-900">Satellite & Meteorological Data Sources</h1>
        <p className="mt-0.5 text-xs text-slate-600">
          Multi-sensor acquisition inventory, cloud masking cadence, and 10-stage processing pipeline status
        </p>
      </div>

      {/* Weather Series Chart */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle className="flex items-center gap-2">
              <CloudRain className="h-4 w-4 text-sky-600" />
              CHIRPS Rainfall, ERA5-Land ET0 & Regional Cloud Cover
            </CardTitle>
            <CardSubtitle>
              {data.region.name} · {data.season}
            </CardSubtitle>
          </div>
          <Badge variant="slate">8-Day Composites</Badge>
        </CardHeader>
        <CardContent>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.weather_series}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="chirps_rainfall_mm" name="CHIRPS Rain (mm)" fill="#0284c7" radius={[4, 4, 0, 0]} />
                <Bar dataKey="era5_et0_mm" name="ERA5-Land ET0 (mm)" fill="#1d5139" radius={[4, 4, 0, 0]} />
                <Bar dataKey="regional_cloud_pct" name="Cloud Cover (%)" fill="#94a3b8" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      {/* Observations Table + Pipeline Stages */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader>
            <div>
              <CardTitle className="flex items-center gap-2">
                <Satellite className="h-4 w-4 text-forest-700" />
                Satellite Acquisition Metadata
              </CardTitle>
              <CardSubtitle>Sentinel-2 MSI & Sentinel-1 SAR overpass inventory</CardSubtitle>
            </div>
          </CardHeader>
          <CardContent className="overflow-x-auto p-0">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                <tr>
                  <th className="px-4 py-2.5">Scene ID</th>
                  <th className="px-4 py-2.5">Sensor</th>
                  <th className="px-4 py-2.5">Date</th>
                  <th className="px-4 py-2.5">Res.</th>
                  <th className="px-4 py-2.5">Cloud / Pol</th>
                  <th className="px-4 py-2.5">Provenance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.observations.map((obs) => (
                  <tr key={obs.observation_id} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5 font-mono text-[11px] font-semibold text-slate-800">
                      {obs.observation_id}
                    </td>
                    <td className="px-4 py-2.5">{obs.sensor}</td>
                    <td className="px-4 py-2.5 font-mono">{obs.acquisition_date}</td>
                    <td className="px-4 py-2.5">{obs.spatial_resolution_m} m</td>
                    <td className="px-4 py-2.5">
                      {obs.polarization ? (
                        <Badge variant="forest">{obs.polarization}</Badge>
                      ) : (
                        <Badge variant={obs.sar_gap_filled ? 'amber' : 'emerald'}>
                          {obs.cloud_cover_pct}% {obs.sar_gap_filled ? '(SAR filled)' : ''}
                        </Badge>
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-slate-600">{obs.provenance}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader>
            <div>
              <CardTitle className="flex items-center gap-2">
                <Layers className="h-4 w-4 text-forest-700" />
                Executed Pipeline Stages
              </CardTitle>
              <CardSubtitle>Modular backend processing architecture</CardSubtitle>
            </div>
            <Database className="h-4 w-4 text-slate-400" />
          </CardHeader>
          <CardContent className="space-y-2">
            {data.status.pipeline_stages_completed.map((stage) => (
              <div
                key={stage}
                className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
              >
                <span className="font-medium text-slate-800">{stage}</span>
                <Badge variant="emerald">Active</Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};
