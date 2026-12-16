import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowUpRight, Droplets, Radio, Satellite, Sprout } from 'lucide-react';
import {
  Line,
  LineChart,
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
import { advisoryBadgeClass, stressBadgeClass } from '@/lib/utils';
import type {
  FieldDetailResponse,
  FieldFeatureProperties,
  StressCurrentResponse,
} from '@/types/agro';

export const SatelliteExplorerPage: React.FC = () => {
  const { filters, meta, refreshNonce } = useFilters();
  const navigate = useNavigate();

  const [stressData, setStressData] = useState<StressCurrentResponse | null>(null);
  const [selectedField, setSelectedField] = useState<FieldFeatureProperties | null>(null);
  const [fieldDetail, setFieldDetail] = useState<FieldDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = () => {
    setLoading(true);
    setError(null);
    agroApi
      .getStressCurrent(filters)
      .then((res) => {
        setStressData(res);
        if (res.fields.length > 0) {
          setSelectedField((prev) =>
            prev && res.fields.some((f) => f.field_id === prev.field_id)
              ? res.fields.find((f) => f.field_id === prev.field_id) || res.fields[0]
              : res.fields[0]
          );
        }
      })
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters, refreshNonce]);

  useEffect(() => {
    if (!selectedField) return;
    agroApi
      .getFieldDetail(selectedField.field_id, filters)
      .then(setFieldDetail)
      .catch(() => {});
  }, [selectedField, filters]);

  if (loading) return <LoadingState message="Loading interactive GeoJSON parcel layers..." />;
  if (error || !stressData) return <ErrorState error={error || 'Map data unavailable'} onRetry={load} />;

  const regionObj = meta?.regions.find((r) => r.id === filters.regionId);
  const center: [number, number] = regionObj
    ? [regionObj.center_lat, regionObj.center_lon]
    : [23.245, 87.855];

  return (
    <div className="space-y-4">
      <DataModeBanner status={stressData.status} />

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        {/* Map Column */}
        <div className="xl:col-span-8">
          <InteractiveFieldMap
            geojson={stressData.geojson}
            center={center}
            zoom={13}
            initialLayer="stress"
            heightClass="h-[640px]"
            selectedFieldId={selectedField?.field_id}
            onSelectField={(f) => setSelectedField(f)}
            onInspectField={(fid) => navigate(`/app/fields/${encodeURIComponent(fid)}`)}
          />
        </div>

        {/* Selected Field Live Inspector */}
        <div className="space-y-4 xl:col-span-4">
          {selectedField ? (
            <Card>
              <CardHeader>
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <span>{selectedField.field_id}</span>
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${stressBadgeClass(
                        selectedField.stress_category
                      )}`}
                    >
                      {selectedField.stress_category}
                    </span>
                  </CardTitle>
                  <CardSubtitle>
                    {selectedField.canal_reach} · {selectedField.area_ha} ha · {selectedField.farmer_cluster}
                  </CardSubtitle>
                </div>
                <button
                  onClick={() => navigate(`/app/fields/${selectedField.field_id}`)}
                  className="inline-flex items-center gap-1 rounded-lg bg-forest-800 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-forest-900"
                >
                  Inspect
                  <ArrowUpRight className="h-3 w-3" />
                </button>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  <div className="rounded-lg bg-slate-50 p-2.5">
                    <div className="flex items-center gap-1 text-[11px] text-slate-500">
                      <Sprout className="h-3.5 w-3.5 text-forest-700" />
                      Crop & Stage
                    </div>
                    <div className="mt-1 font-bold text-slate-900">{selectedField.predicted_crop}</div>
                    <div className="text-[11px] text-slate-600">{selectedField.growth_stage}</div>
                  </div>
                  <div className="rounded-lg bg-slate-50 p-2.5">
                    <div className="flex items-center gap-1 text-[11px] text-slate-500">
                      <Droplets className="h-3.5 w-3.5 text-sky-600" />
                      Water Deficit (8D)
                    </div>
                    <div className="mt-1 font-bold text-red-700">
                      {selectedField.water_deficit_mm.toFixed(1)} mm
                    </div>
                    <div className="text-[11px] text-slate-600">
                      Rec: {selectedField.recommended_irrigation_mm.toFixed(1)} mm
                    </div>
                  </div>
                </div>

                {/* Satellite Signatures */}
                <div className="grid grid-cols-4 gap-2 text-center text-xs">
                  <div className="rounded-lg border border-slate-200 p-2">
                    <div className="text-[10px] text-slate-500">NDVI</div>
                    <div className="font-bold text-slate-900">{selectedField.ndvi.toFixed(2)}</div>
                  </div>
                  <div className="rounded-lg border border-slate-200 p-2">
                    <div className="text-[10px] text-slate-500">NDWI</div>
                    <div className="font-bold text-slate-900">{selectedField.ndwi.toFixed(2)}</div>
                  </div>
                  <div className="rounded-lg border border-slate-200 p-2">
                    <div className="text-[10px] text-slate-500">SAR VV</div>
                    <div className="font-bold text-slate-900">{selectedField.sar_vv_db.toFixed(1)}</div>
                  </div>
                  <div className="rounded-lg border border-slate-200 p-2">
                    <div className="text-[10px] text-slate-500">VH/VV</div>
                    <div className="font-bold text-slate-900">{selectedField.sar_vh_vv_ratio.toFixed(2)}</div>
                  </div>
                </div>

                {selectedField.sar_fallback_active && (
                  <div className="flex items-center gap-2 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-2 text-[11px] text-indigo-900">
                    <Radio className="h-3.5 w-3.5 shrink-0 text-indigo-600" />
                    Optical cloud cover ({selectedField.cloud_cover_pct}%) — Sentinel-1 SAR compensation active.
                  </div>
                )}

                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
                  <span
                    className={`inline-block rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${advisoryBadgeClass(
                      selectedField.advisory_category
                    )}`}
                  >
                    {selectedField.advisory_category}
                  </span>
                  <p className="mt-2 leading-relaxed text-slate-700">
                    {selectedField.advisory_explanation}
                  </p>
                </div>

                {/* Mini Trajectory Chart */}
                {fieldDetail && (
                  <div>
                    <div className="mb-1.5 flex items-center justify-between text-[11px] font-semibold text-slate-600">
                      <span className="flex items-center gap-1">
                        <Satellite className="h-3.5 w-3.5 text-forest-700" />
                        Seasonal NDVI vs Baseline
                      </span>
                      <Badge variant="slate">16 Epochs</Badge>
                    </div>
                    <div className="h-36 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={fieldDetail.timeseries}>
                          <XAxis dataKey="epoch_label" tick={{ fontSize: 9 }} />
                          <YAxis domain={[0, 1]} tick={{ fontSize: 9 }} />
                          <Tooltip />
                          <Line
                            type="monotone"
                            dataKey="ndvi"
                            name="Observed NDVI"
                            stroke="#16a34a"
                            strokeWidth={2}
                            dot={false}
                          />
                          <Line
                            type="monotone"
                            dataKey="ndvi_historical_avg"
                            name="Historical Baseline"
                            stroke="#94a3b8"
                            strokeDasharray="4 3"
                            dot={false}
                          />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          ) : null}
        </div>
      </div>
    </div>
  );
};
