import React, { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Activity,
  BarChart3,
  Box,
  Cpu,
  Database,
  Download,
  Droplets,
  Gauge,
  Globe,
  Layers,
  LayoutDashboard,
  Map as MapIcon,
  Menu,
  RefreshCw,
  Satellite,
  Search,
  Settings,
  Sprout,
  X,
} from 'lucide-react';
import { useFilters } from '@/context/FilterContext';
import { agroApi } from '@/lib/api';

const NAV_ITEMS = [
  { to: '/app/overview', label: 'Overview', icon: LayoutDashboard },
  { to: '/app/3d-model', label: '3D Agro-Climate Twin', icon: Box },
  { to: '/app/explorer', label: 'Satellite Explorer', icon: MapIcon },
  { to: '/app/classification', label: 'Crop Classification', icon: Layers },
  { to: '/app/phenology', label: 'Growth Monitoring', icon: Sprout },
  { to: '/app/stress', label: 'Moisture Stress', icon: Activity },
  { to: '/app/water-deficit', label: 'Water Deficit', icon: Droplets },
  { to: '/app/advisory', label: 'Irrigation Advisory', icon: Gauge },
  { to: '/app/models', label: 'Model Performance', icon: Cpu },
  { to: '/app/data-sources', label: 'Data Sources', icon: Database },
  { to: '/app/settings', label: 'Settings', icon: Settings },
];

export const AppShell: React.FC = () => {
  const { filters, meta, isRefreshing, updateFilter, setSeasonWithDates, triggerRefresh } =
    useFilters();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [fieldQuery, setFieldQuery] = useState('');
  const navigate = useNavigate();

  const handleFieldSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = fieldQuery.trim().toUpperCase();
    if (!cleaned) return;
    navigate(`/app/fields/${encodeURIComponent(cleaned)}`);
    setFieldQuery('');
  };

  const regions = meta?.regions || [
    { id: 'bardhaman_dvc', name: 'Bardhaman — Damodar Valley Command' },
    { id: 'murshidabad_mayurakshi', name: 'Murshidabad — Mayurakshi Command' },
    { id: 'hooghly_lower_gangetic', name: 'Hooghly — Lower Gangetic Command' },
  ];
  const seasons = meta?.seasons || ['Rabi 2025-26', 'Kharif 2025', 'Boro 2025-26'];
  const crops = meta?.crops || [
    'All Crops',
    'Rice/Paddy',
    'Wheat',
    'Maize',
    'Mustard',
    'Pulses',
    'Vegetables',
  ];
  const sources = meta?.satellite_sources || [
    'Multi-Source Fusion (Sentinel-2 + Sentinel-1 SAR + CHIRPS + ERA5-Land)',
    'Sentinel-2 Optical (MSI 10m)',
    'Sentinel-1 Microwave SAR (C-Band VV/VH)',
    'Landsat 8/9 + MODIS Phenology',
  ];

  return (
    <div className="flex min-h-screen bg-[#f6f8f7] text-slate-900">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/40 backdrop-blur-xs lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-forest-900/15 bg-forest-950 text-slate-100 transition-transform duration-200 lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <NavLink to="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-500/20 text-emerald-400 ring-1 ring-emerald-400/30">
              <Satellite className="h-5 w-5" />
            </div>
            <div>
              <div className="text-sm font-bold tracking-tight text-white">AgroVision AI</div>
              <div className="text-[10px] font-medium uppercase tracking-wider text-emerald-300/80">
                Geo-Agri Intelligence
              </div>
            </div>
          </NavLink>
          <button
            onClick={() => setSidebarOpen(false)}
            className="rounded-md p-1 text-slate-400 hover:bg-white/10 hover:text-white lg:hidden"
            aria-label="Close navigation"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Field ID Quick Search */}
        <form onSubmit={handleFieldSearch} className="border-b border-white/10 px-4 py-3">
          <label className="mb-1.5 block text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Field ID Lookup
          </label>
          <div className="flex items-center rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 focus-within:border-emerald-400/60">
            <Search className="mr-2 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              value={fieldQuery}
              onChange={(e) => setFieldQuery(e.target.value)}
              placeholder="e.g. BAR-F012"
              className="w-full bg-transparent text-xs text-white placeholder-slate-400 focus:outline-none"
            />
          </div>
        </form>

        {/* Navigation Links */}
        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2.5 text-xs font-medium transition-colors ${
                  isActive
                    ? 'bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-400/25'
                    : 'text-slate-300 hover:bg-white/5 hover:text-white'
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        {/* Sidebar Footer */}
        <div className="border-t border-white/10 px-4 py-3 text-[11px] text-slate-400">
          <div className="flex items-center justify-between">
            <span>Pipeline Engine</span>
            <span className="inline-flex items-center gap-1 text-emerald-400">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              10 Stages Ready
            </span>
          </div>
          <NavLink
            to="/"
            className="mt-2 inline-flex items-center gap-1.5 text-[11px] text-slate-300 hover:text-white"
          >
            <Globe className="h-3 w-3" />
            Back to Landing Page
          </NavLink>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Global Filter Toolbar */}
        <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur-sm lg:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setSidebarOpen(true)}
                className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 lg:hidden"
                aria-label="Open navigation"
              >
                <Menu className="h-4 w-4" />
              </button>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:flex lg:flex-wrap lg:items-center">
                <select
                  aria-label="Region selector"
                  value={filters.regionId}
                  onChange={(e) => updateFilter('regionId', e.target.value)}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:border-forest-600 focus:outline-none"
                >
                  {regions.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Season selector"
                  value={filters.season}
                  onChange={(e) => setSeasonWithDates(e.target.value)}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:border-forest-600 focus:outline-none"
                >
                  {seasons.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Crop selector"
                  value={filters.cropFilter}
                  onChange={(e) => updateFilter('cropFilter', e.target.value)}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:border-forest-600 focus:outline-none"
                >
                  {crops.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>

                <div className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-xs">
                  <input
                    type="date"
                    aria-label="Date start"
                    value={filters.dateStart}
                    onChange={(e) => updateFilter('dateStart', e.target.value)}
                    className="bg-transparent text-xs text-slate-700 focus:outline-none"
                  />
                  <span className="text-slate-400">→</span>
                  <input
                    type="date"
                    aria-label="Date end"
                    value={filters.dateEnd}
                    onChange={(e) => updateFilter('dateEnd', e.target.value)}
                    className="bg-transparent text-xs text-slate-700 focus:outline-none"
                  />
                </div>

                <select
                  aria-label="Satellite data source"
                  value={filters.satelliteSource}
                  onChange={(e) => updateFilter('satelliteSource', e.target.value)}
                  className="max-w-[230px] truncate rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:border-forest-600 focus:outline-none"
                >
                  {sources.map((src) => (
                    <option key={src} value={src}>
                      {src}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex items-center gap-2">
              <button
                onClick={triggerRefresh}
                disabled={isRefreshing}
                className="inline-flex items-center gap-1.5 rounded-lg bg-forest-700 px-3 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:bg-forest-800 disabled:opacity-60"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
                {isRefreshing ? 'Running...' : 'Refresh Analysis'}
              </button>

              <a
                href={agroApi.getDownloadUrl('csv', filters)}
                download
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <Download className="h-3.5 w-3.5 text-forest-700" />
                CSV
              </a>

              <a
                href={agroApi.getDownloadUrl('geojson', filters)}
                download
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <BarChart3 className="h-3.5 w-3.5 text-forest-700" />
                GeoJSON
              </a>
            </div>
          </div>
        </header>

        {/* Page Body */}
        <main className="flex-1 p-4 lg:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
};
