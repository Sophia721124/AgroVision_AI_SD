import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Info } from 'lucide-react';
import {
  Bar,
  BarChart,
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
import type { WaterDeficitResponse } from '@/types/agro';

export const WaterDeficitPage: React.FC = () => {
  const { filters, refreshNonce, updateFilter } = useFilters();
  const [data, setData] = useState<WaterDeficitResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = () => {
    setLoading(true);
    setError(null);
    agroApi
      .getWaterDeficit(filters)
      .then(setData)
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters, refreshNonce]);

  if (loading) return <LoadingState message="Calculating 8-day crop water balance..." />;
  if (error || !data) return <ErrorState error={error || 'Water deficit data unavailable'} onRetry={load} />;

  const sum = data.command_area_summary;

  return (
    <div className="space-y-5">
      <DataModeBanner status={data.status} />

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">8-Day Crop Water Deficit Estimation</h1>
          <p className="mt-0.5 font-mono text-xs text-forest-800">{data.formula}</p>
        </div>

        <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs">
          <span className="font-semibold text-slate-700">Kc Calibration Multiplier:</span>
          <input
            type="range"
            min="0.80"
            max="1.20"
            step="0.05"
            value={filters.kcAdjustment}
            onChange={(e) => updateFilter('kcAdjustment', parseFloat(e.target.value))}
            className="accent-forest-700"
          />
          <span className="font-mono font-bold text-forest-800">{filters.kcAdjustment.toFixed(2)}×</span>
        </div>
      </div>

      {/* Command Area Summary Cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <Card>
          <CardContent className="p-4">
            <div className="text-xs text-slate-500">Mean 8-Day ETc</div>
            <div className="mt-1 text-2xl font-bold text-slate-900">{sum.mean_etc_mm_8day} mm</div>
            <div className="text-[11px] text-slate-500">Crop water demand</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-xs text-slate-500">Effective Rainfall</div>
            <div className="mt-1 text-2xl font-bold text-sky-700">{sum.mean_effective_rain_mm} mm</div>
            <div className="text-[11px] text-slate-500">CHIRPS 8-day supply</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-xs text-slate-500">Mean Water Deficit</div>
            <div className="mt-1 text-2xl font-bold text-red-700">{sum.mean_water_deficit_mm} mm</div>
            <div className="text-[11px] text-slate-500">Clamped &ge; 0 mm</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-xs text-slate-500">Est. Irrigation Volume</div>
            <div className="mt-1 text-2xl font-bold text-forest-800">
              {sum.total_irrigation_volume_m3.toLocaleString()} m³
            </div>
            <div className="text-[11px] text-slate-500">Across {sum.total_area_ha} ha</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-xs text-slate-500">Fields in Deficit</div>
            <div className="mt-1 text-2xl font-bold text-slate-900">{sum.fields_with_positive_deficit}</div>
            <div className="text-[11px] text-slate-500">Positive net requirement</div>
          </CardContent>
        </Card>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div>
              <CardTitle>8-Day Demand vs Effective Supply</CardTitle>
              <CardSubtitle>Crop ETc, effective rainfall, and net water deficit (mm)</CardSubtitle>
            </div>
            <Badge variant="slate">{data.provenance}</Badge>
          </CardHeader>
          <CardContent>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.timeseries}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="period_label" tick={{ fontSize: 11 }} />
                  <YAxis unit=" mm" tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="etc_mm" name="Crop ETc (mm)" fill="#1d5139" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="effective_rainfall_mm" name="Eff. Rain (mm)" fill="#0284c7" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="water_deficit_mm" name="Water Deficit (mm)" fill="#dc2626" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <CardTitle>Root-Zone Soil Moisture & Irrigation Demand</CardTitle>
              <CardSubtitle>Simulated soil water storage (mm) vs 8-day irrigation requirement</CardSubtitle>
            </div>
          </CardHeader>
          <CardContent>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={data.timeseries}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="period_label" tick={{ fontSize: 11 }} />
                  <YAxis unit=" mm" tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Legend />
                  <Line type="monotone" dataKey="soil_moisture_mm" name="Available Soil Water (mm)" stroke="#0d9488" strokeWidth={2.2} />
                  <Line type="monotone" dataKey="irrigation_req_mm" name="Irrigation Req. (mm)" stroke="#ea580c" strokeWidth={2.2} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Assumptions & Limitations */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Info className="h-4 w-4 text-forest-700" />
              Water-Balance Model Assumptions
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="list-disc space-y-1.5 pl-4 text-xs text-slate-600">
              {data.assumptions.map((a, idx) => (
                <li key={idx}>{a}</li>
              ))}
            </ul>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Info className="h-4 w-4 text-amber-600" />
              Model Limitations & Field Caveats
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="list-disc space-y-1.5 pl-4 text-xs text-slate-600">
              {data.limitations.map((l, idx) => (
                <li key={idx}>{l}</li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>

      {/* Field-wise Table */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Field-Wise 8-Day Water Balance Table</CardTitle>
            <CardSubtitle>Sorted by highest 8-day water deficit (mm)</CardSubtitle>
          </div>
        </CardHeader>
        <CardContent className="max-h-96 overflow-auto p-0">
          <table className="w-full text-left text-xs">
            <thead className="sticky top-0 border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
              <tr>
                <th className="px-4 py-2.5">Field ID</th>
                <th className="px-4 py-2.5">Reach</th>
                <th className="px-4 py-2.5">Crop (Stage)</th>
                <th className="px-4 py-2.5">Kc</th>
                <th className="px-4 py-2.5">ET0</th>
                <th className="px-4 py-2.5">ETc</th>
                <th className="px-4 py-2.5">Eff. Rain</th>
                <th className="px-4 py-2.5">Soil Water</th>
                <th className="px-4 py-2.5">Deficit</th>
                <th className="px-4 py-2.5">Volume</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.field_deficits.slice(0, 35).map((f) => (
                <tr key={f.field_id} className="hover:bg-slate-50">
                  <td className="px-4 py-2.5 font-semibold text-forest-800">
                    <Link to={`/app/fields/${f.field_id}`} className="hover:underline">
                      {f.field_id}
                    </Link>
                  </td>
                  <td className="px-4 py-2.5">{f.canal_reach}</td>
                  <td className="px-4 py-2.5">{f.predicted_crop}</td>
                  <td className="px-4 py-2.5 font-mono">{f.kc.toFixed(2)}</td>
                  <td className="px-4 py-2.5 font-mono">{f.et0_mm_8day} mm</td>
                  <td className="px-4 py-2.5 font-mono">{f.etc_mm_8day} mm</td>
                  <td className="px-4 py-2.5 font-mono">{f.effective_rainfall_mm_8day} mm</td>
                  <td className="px-4 py-2.5 font-mono">{f.soil_water_available_mm} mm</td>
                  <td className="px-4 py-2.5 font-mono font-bold text-red-700">
                    {f.water_deficit_mm} mm
                  </td>
                  <td className="px-4 py-2.5 font-mono">{f.volume_m3.toLocaleString()} m³</td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
};
