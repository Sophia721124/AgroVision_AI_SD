import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, Download, Map as MapIcon } from 'lucide-react';
import { InteractiveFieldMap } from '@/components/map/InteractiveFieldMap';
import { Badge } from '@/components/ui/Badge';
import { Card, CardContent, CardHeader, CardSubtitle, CardTitle } from '@/components/ui/Card';
import { DataModeBanner, ErrorState, LoadingState } from '@/components/ui/DataStateBanner';
import { useFilters } from '@/context/FilterContext';
import { agroApi } from '@/lib/api';
import { advisoryBadgeClass } from '@/lib/utils';
import type { AdvisoryCategory, IrrigationAdvisoryResponse } from '@/types/agro';

export const IrrigationAdvisoryPage: React.FC = () => {
  const { filters, meta, refreshNonce } = useFilters();
  const [data, setData] = useState<IrrigationAdvisoryResponse | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<AdvisoryCategory | 'ALL'>('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = () => {
    setLoading(true);
    setError(null);
    agroApi
      .getIrrigationAdvisory(filters)
      .then(setData)
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters, refreshNonce]);

  if (loading) return <LoadingState message="Generating AI irrigation advisory schedules..." />;
  if (error || !data) return <ErrorState error={error || 'Advisory data unavailable'} onRetry={load} />;

  const regionObj = meta?.regions.find((r) => r.id === filters.regionId);
  const center: [number, number] = regionObj
    ? [regionObj.center_lat, regionObj.center_lon]
    : [23.245, 87.855];

  const rows =
    categoryFilter === 'ALL'
      ? data.advisories
      : data.advisories.filter((a) => a.advisory_category === categoryFilter);

  return (
    <div className="space-y-5">
      <DataModeBanner status={data.status} />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">AI Smart Irrigation Advisory</h1>
          <p className="mt-0.5 text-xs text-slate-600">
            Field-level irrigation priority classification integrating crop type, growth stage, stress severity, and 8-day deficit
          </p>
        </div>

        <div className="flex items-center gap-2">
          <a
            href={agroApi.getDownloadUrl('csv', filters)}
            download
            className="inline-flex items-center gap-1.5 rounded-lg bg-forest-800 px-3.5 py-2 text-xs font-semibold text-white hover:bg-forest-900"
          >
            <Download className="h-3.5 w-3.5" />
            Download CSV Report
          </a>
          <a
            href={agroApi.getDownloadUrl('geojson', filters)}
            download
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <MapIcon className="h-3.5 w-3.5 text-forest-700" />
            Export GeoJSON Layer
          </a>
        </div>
      </div>

      {/* Decision Support Disclaimer */}
      <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/75 px-4 py-3 text-xs text-amber-950">
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
        <div>
          <strong>Decision-Support Notice:</strong> {data.disclaimer}
        </div>
      </div>

      {/* Category Summary Filter Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {data.category_summary.map((cat) => {
          const active = categoryFilter === cat.category;
          return (
            <button
              key={cat.category}
              onClick={() =>
                setCategoryFilter(active ? 'ALL' : cat.category)
              }
              className={`rounded-xl border bg-white p-4 text-left shadow-xs transition ${
                active ? 'border-forest-700 ring-2 ring-forest-600/20' : 'border-slate-200 hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-800">{cat.category}</span>
                <span className="h-3 w-3 rounded-full" style={{ backgroundColor: cat.color }} />
              </div>
              <div className="mt-2 text-2xl font-bold text-slate-900">{cat.field_count} fields</div>
              <div className="mt-1 text-[11px] text-slate-500">
                {cat.area_ha.toFixed(1)} ha ({cat.area_pct}%) · {cat.total_volume_m3.toLocaleString()} m³
              </div>
            </button>
          );
        })}
      </div>

      {/* Priority Map */}
      <InteractiveFieldMap
        geojson={data.geojson}
        center={center}
        zoom={13}
        initialLayer="advisory"
        heightClass="h-[430px]"
      />

      {/* Advisory Table */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Prioritized Field-Level Advisory Schedule ({rows.length} fields)</CardTitle>
            <CardSubtitle>Click any category card above to filter · Provenance: {data.provenance}</CardSubtitle>
          </div>
          {categoryFilter !== 'ALL' && (
            <button
              onClick={() => setCategoryFilter('ALL')}
              className="text-xs font-semibold text-forest-700 hover:underline"
            >
              Show All Categories
            </button>
          )}
        </CardHeader>
        <CardContent className="max-h-[480px] overflow-auto p-0">
          <table className="w-full text-left text-xs">
            <thead className="sticky top-0 border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
              <tr>
                <th className="px-4 py-2.5">Field ID</th>
                <th className="px-4 py-2.5">Crop & Stage</th>
                <th className="px-4 py-2.5">Stress</th>
                <th className="px-4 py-2.5">Deficit</th>
                <th className="px-4 py-2.5">Suggested Irrigation</th>
                <th className="px-4 py-2.5">Priority / Action</th>
                <th className="px-4 py-2.5">Agronomic Explanation</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((f) => (
                <tr key={f.field_id} className="align-top hover:bg-slate-50">
                  <td className="px-4 py-3 font-semibold text-forest-800">
                    <Link to={`/app/fields/${f.field_id}`} className="hover:underline">
                      {f.field_id}
                    </Link>
                    <div className="text-[10px] font-normal text-slate-400">{f.canal_reach}</div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-800">{f.predicted_crop}</div>
                    <div className="text-[11px] text-slate-500">{f.growth_stage}</div>
                  </td>
                  <td className="px-4 py-3 font-medium">{f.stress_category}</td>
                  <td className="px-4 py-3 font-mono font-semibold">{f.water_deficit_mm.toFixed(1)} mm</td>
                  <td className="px-4 py-3 font-mono font-bold text-forest-800">
                    {f.recommended_irrigation_mm.toFixed(1)} mm
                  </td>
                  <td className="px-4 py-3">
                    <span className={`inline-block rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${advisoryBadgeClass(f.advisory_category)}`}>
                      {f.advisory_category}
                    </span>
                    <div className="mt-1">
                      <Badge variant="slate">{f.priority_level} Priority</Badge>
                    </div>
                  </td>
                  <td className="max-w-md px-4 py-3 leading-relaxed text-slate-600">
                    {f.advisory_explanation}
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
