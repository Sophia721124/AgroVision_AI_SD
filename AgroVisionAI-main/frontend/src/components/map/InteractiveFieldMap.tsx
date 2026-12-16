import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import { Layers, Minus, Plus, Satellite } from 'lucide-react';
import {
  ADVISORY_COLOR_MAP,
  CROP_COLORS,
  STRESS_COLOR_MAP,
} from '@/lib/utils';
import type { FieldFeatureProperties, GeoJSONCollection } from '@/types/agro';

export type BasemapType = 'satellite' | 'terrain' | 'osm';
export type MapOverlayLayer =
  | 'stress'
  | 'crop'
  | 'ndvi'
  | 'ndwi'
  | 'sar'
  | 'advisory'
  | 'boundaries';

interface InteractiveFieldMapProps {
  geojson: GeoJSONCollection;
  center: [number, number];
  zoom?: number;
  initialLayer?: MapOverlayLayer;
  heightClass?: string;
  selectedFieldId?: string | null;
  onSelectField?: (field: FieldFeatureProperties) => void;
  onInspectField?: (fieldId: string) => void;
}

const LAYER_LABELS: Record<MapOverlayLayer, string> = {
  stress: 'Moisture Stress',
  crop: 'Crop Classification',
  ndvi: 'NDVI (Optical Vigor)',
  ndwi: 'NDWI (Canopy Water)',
  sar: 'SAR VH/VV Backscatter',
  advisory: 'Irrigation Advisory',
  boundaries: 'Field Boundaries Only',
};

function ndviColor(v: number): string {
  if (v >= 0.72) return '#14532d';
  if (v >= 0.58) return '#16a34a';
  if (v >= 0.42) return '#84cc16';
  if (v >= 0.28) return '#eab308';
  return '#dc2626';
}

function ndwiColor(v: number): string {
  if (v >= 0.28) return '#0369a1';
  if (v >= 0.16) return '#0ea5e9';
  if (v >= 0.05) return '#38bdf8';
  if (v >= -0.04) return '#f59e0b';
  return '#dc2626';
}

function sarColor(vhVv: number): string {
  if (vhVv >= 0.34) return '#4f46e5';
  if (vhVv >= 0.28) return '#6366f1';
  if (vhVv >= 0.23) return '#a855f7';
  return '#ec4899';
}

function getFeatureFill(props: FieldFeatureProperties, layer: MapOverlayLayer): string {
  switch (layer) {
    case 'crop':
      return CROP_COLORS[props.predicted_crop] || '#64748b';
    case 'ndvi':
      return ndviColor(props.ndvi);
    case 'ndwi':
      return ndwiColor(props.ndwi);
    case 'sar':
      return sarColor(props.sar_vh_vv_ratio);
    case 'advisory':
      return ADVISORY_COLOR_MAP[props.advisory_category] || '#64748b';
    case 'stress':
      return STRESS_COLOR_MAP[props.stress_category] || '#16a34a';
    case 'boundaries':
    default:
      return '#10b981';
  }
}

export const InteractiveFieldMap: React.FC<InteractiveFieldMapProps> = ({
  geojson,
  center,
  zoom = 13,
  initialLayer = 'stress',
  heightClass = 'h-[580px]',
  selectedFieldId,
  onSelectField,
  onInspectField,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const baseLayerRef = useRef<L.TileLayer | null>(null);
  const geoLayerRef = useRef<L.GeoJSON | null>(null);

  const [basemap, setBasemap] = useState<BasemapType>('satellite');
  const [activeLayer, setActiveLayer] = useState<MapOverlayLayer>(initialLayer);
  const [showBoundaries, setShowBoundaries] = useState(true);
  const [panelOpen, setPanelOpen] = useState(true);

  useEffect(() => {
    setActiveLayer(initialLayer);
  }, [initialLayer]);

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current, {
      center,
      zoom,
      zoomControl: false,
    });
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Re-center when region changes
  useEffect(() => {
    if (!mapRef.current) return;
    mapRef.current.setView(center, zoom, { animate: true });
  }, [center, zoom]);

  // Switch Basemap
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (baseLayerRef.current) {
      map.removeLayer(baseLayerRef.current);
    }

    let url =
      'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
    let attribution = 'Imagery © Esri World Imagery';

    if (basemap === 'terrain') {
      url = 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png';
      attribution = 'Terrain © OpenTopoMap (CC-BY-SA)';
    } else if (basemap === 'osm') {
      url = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
      attribution = 'Map © OpenStreetMap contributors';
    }

    baseLayerRef.current = L.tileLayer(url, { attribution, maxZoom: 18 }).addTo(map);
  }, [basemap]);

  // Render GeoJSON Parcels
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !geojson?.features) return;

    if (geoLayerRef.current) {
      map.removeLayer(geoLayerRef.current);
    }

    const layer = L.geoJSON(geojson as unknown as GeoJSON.GeoJsonObject, {
      style: (feature) => {
        const props = feature?.properties as FieldFeatureProperties;
        const isSelected = selectedFieldId && props.field_id === selectedFieldId;
        const fillColor = getFeatureFill(props, activeLayer);
        return {
          color: isSelected ? '#ffffff' : showBoundaries ? '#0f172a' : fillColor,
          weight: isSelected ? 3 : showBoundaries ? 1.2 : 0.4,
          opacity: isSelected ? 1 : 0.85,
          fillColor,
          fillOpacity: activeLayer === 'boundaries' ? 0.14 : 0.68,
        };
      },
      onEachFeature: (feature, leafletLayer) => {
        const props = feature.properties as FieldFeatureProperties;

        const popupHtml = `
          <div style="padding:12px 14px; font-family:Inter,sans-serif; min-width:270px;">
            <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #e2e8f0; padding-bottom:8px; margin-bottom:8px;">
              <div>
                <div style="font-size:13px; font-weight:700; color:#0f172a;">${props.field_id}</div>
                <div style="font-size:11px; color:#64748b;">${props.canal_reach} · ${props.area_ha} ha</div>
              </div>
              <span style="font-size:10px; font-weight:600; padding:2px 8px; border-radius:999px; background:${props.stress_color}22; color:${props.stress_color}; border:1px solid ${props.stress_color}55;">
                ${props.stress_category}
              </span>
            </div>
            <div style="display:grid; grid-template-columns:1fr 1fr; gap:6px; font-size:11px; color:#334155;">
              <div><span style="color:#64748b;">Crop:</span> <b>${props.predicted_crop}</b></div>
              <div><span style="color:#64748b;">Stage:</span> <b>${props.growth_stage}</b></div>
              <div><span style="color:#64748b;">NDVI:</span> <b>${props.ndvi.toFixed(2)}</b></div>
              <div><span style="color:#64748b;">NDWI:</span> <b>${props.ndwi.toFixed(2)}</b></div>
              <div><span style="color:#64748b;">SAR VV/VH:</span> <b>${props.sar_vv_db.toFixed(1)} / ${props.sar_vh_db.toFixed(1)} dB</b></div>
              <div><span style="color:#64748b;">Water Deficit:</span> <b style="color:#b91c1c;">${props.water_deficit_mm.toFixed(1)} mm</b></div>
            </div>
            <div style="margin-top:8px; padding:7px 9px; border-radius:8px; background:#f8fafc; border:1px solid #e2e8f0; font-size:11px;">
              <div style="font-weight:600; color:#14532d;">${props.advisory_category} (${props.recommended_irrigation_mm.toFixed(1)} mm)</div>
            </div>
            <button data-inspect-field="${props.field_id}" style="margin-top:8px; width:100%; background:#1d5139; color:#fff; border:none; border-radius:6px; padding:6px 10px; font-size:11px; font-weight:600; cursor:pointer;">
              Open Full Field Analysis →
            </button>
          </div>
        `;

        leafletLayer.bindPopup(popupHtml);
        leafletLayer.on('click', () => {
          onSelectField?.(props);
        });
        leafletLayer.on('popupopen', (e) => {
          const el = e.popup.getElement();
          const btn = el?.querySelector(`[data-inspect-field="${props.field_id}"]`);
          btn?.addEventListener('click', () => {
            onInspectField?.(props.field_id);
          });
        });
      },
    }).addTo(map);

    geoLayerRef.current = layer;
  }, [geojson, activeLayer, showBoundaries, selectedFieldId, onSelectField, onInspectField]);

  const legendItems = useMemo(() => {
    if (activeLayer === 'stress') {
      return [
        { label: 'Healthy', color: '#16a34a' },
        { label: 'Mild Stress', color: '#eab308' },
        { label: 'Moderate Stress', color: '#f97316' },
        { label: 'Severe Stress', color: '#dc2626' },
      ];
    }
    if (activeLayer === 'advisory') {
      return [
        { label: 'No Irrigation Required', color: '#16a34a' },
        { label: 'Monitoring Required', color: '#eab308' },
        { label: 'Irrigation Recommended', color: '#f97316' },
        { label: 'Urgent Irrigation', color: '#dc2626' },
      ];
    }
    if (activeLayer === 'crop') {
      return Object.entries(CROP_COLORS)
        .filter(([k]) => k !== 'Other crops')
        .map(([label, color]) => ({ label, color }));
    }
    if (activeLayer === 'ndvi') {
      return [
        { label: 'Dense Canopy (≥0.72)', color: '#14532d' },
        { label: 'Healthy (0.58–0.71)', color: '#16a34a' },
        { label: 'Moderate (0.42–0.57)', color: '#84cc16' },
        { label: 'Sparse (0.28–0.41)', color: '#eab308' },
        { label: 'Low/Stressed (<0.28)', color: '#dc2626' },
      ];
    }
    if (activeLayer === 'ndwi') {
      return [
        { label: 'High Canopy Moisture (≥0.28)', color: '#0369a1' },
        { label: 'Adequate (0.16–0.27)', color: '#0ea5e9' },
        { label: 'Moderate (0.05–0.15)', color: '#38bdf8' },
        { label: 'Dry (-0.04–0.04)', color: '#f59e0b' },
        { label: 'Moisture Deficit (<-0.04)', color: '#dc2626' },
      ];
    }
    if (activeLayer === 'sar') {
      return [
        { label: 'High Volume Scatter (VH/VV ≥0.34)', color: '#4f46e5' },
        { label: 'Moderate Biomass (0.28–0.33)', color: '#6366f1' },
        { label: 'Low Biomass (0.23–0.27)', color: '#a855f7' },
        { label: 'Dry / Sparse (<0.23)', color: '#ec4899' },
      ];
    }
    return [{ label: 'Cadastral Field Boundary', color: '#10b981' }];
  }, [activeLayer]);

  return (
    <div className={`relative w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-900 ${heightClass}`}>
      <div ref={containerRef} className="h-full w-full" />

      {/* Custom Zoom & Layer Toggle Controls */}
      <div className="pointer-events-none absolute top-3 right-3 z-[400] flex flex-col gap-2">
        <div className="pointer-events-auto flex flex-col overflow-hidden rounded-lg border border-slate-200 bg-white/95 shadow-md backdrop-blur-sm">
          <button
            onClick={() => mapRef.current?.zoomIn()}
            className="border-b border-slate-200 p-2 text-slate-700 hover:bg-slate-50"
            title="Zoom in"
          >
            <Plus className="h-4 w-4" />
          </button>
          <button
            onClick={() => mapRef.current?.zoomOut()}
            className="p-2 text-slate-700 hover:bg-slate-50"
            title="Zoom out"
          >
            <Minus className="h-4 w-4" />
          </button>
        </div>

        <button
          onClick={() => setPanelOpen((v) => !v)}
          className="pointer-events-auto flex items-center justify-center rounded-lg border border-slate-200 bg-white/95 p-2 text-slate-700 shadow-md hover:bg-slate-50"
          title="Toggle layer panel"
        >
          <Layers className="h-4 w-4" />
        </button>
      </div>

      {/* Layer Selection Panel */}
      {panelOpen && (
        <div className="absolute top-3 left-3 z-[400] w-64 rounded-xl border border-slate-200 bg-white/95 p-3.5 shadow-lg backdrop-blur-sm">
          <div className="mb-2.5 flex items-center justify-between border-b border-slate-100 pb-2">
            <span className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
              <Satellite className="h-3.5 w-3.5 text-forest-700" />
              Map Layers & Basemap
            </span>
          </div>

          <div className="mb-3">
            <div className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              Basemap
            </div>
            <div className="grid grid-cols-3 gap-1">
              {(['satellite', 'terrain', 'osm'] as BasemapType[]).map((b) => (
                <button
                  key={b}
                  onClick={() => setBasemap(b)}
                  className={`rounded-md px-2 py-1 text-[11px] font-medium capitalize transition ${
                    basemap === b
                      ? 'bg-forest-700 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {b === 'osm' ? 'Streets' : b}
                </button>
              ))}
            </div>
          </div>

          <div className="mb-2.5">
            <div className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              Analytical Overlay
            </div>
            <div className="space-y-1">
              {(Object.keys(LAYER_LABELS) as MapOverlayLayer[]).map((lKey) => (
                <button
                  key={lKey}
                  onClick={() => setActiveLayer(lKey)}
                  className={`flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-left text-[11px] font-medium transition ${
                    activeLayer === lKey
                      ? 'bg-emerald-50 text-forest-800 ring-1 ring-forest-600/30'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <span>{LAYER_LABELS[lKey]}</span>
                  {activeLayer === lKey && (
                    <span className="h-2 w-2 rounded-full bg-forest-600" />
                  )}
                </button>
              ))}
            </div>
          </div>

          <label className="flex cursor-pointer items-center justify-between border-t border-slate-100 pt-2 text-[11px] font-medium text-slate-700">
            <span>Field Boundary Overlay</span>
            <input
              type="checkbox"
              checked={showBoundaries}
              onChange={(e) => setShowBoundaries(e.target.checked)}
              className="h-3.5 w-3.5 accent-forest-700"
            />
          </label>
        </div>
      )}

      {/* Legend */}
      <div className="absolute bottom-3 left-3 z-[400] rounded-xl border border-slate-200 bg-white/95 px-3.5 py-2.5 shadow-md backdrop-blur-sm">
        <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-600">
          {LAYER_LABELS[activeLayer]}
        </div>
        <div className="flex flex-wrap gap-x-3 gap-y-1">
          {legendItems.map((item) => (
            <div key={item.label} className="flex items-center gap-1.5 text-[11px] text-slate-700">
              <span
                className="h-2.5 w-2.5 rounded-xs border border-black/15"
                style={{ backgroundColor: item.color }}
              />
              <span>{item.label}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
