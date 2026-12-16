import React from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  Cpu,
  Droplets,
  Gauge,
  Layers,
  MapPin,
  Radio,
  Satellite,
  Sprout,
} from 'lucide-react';

const CAPABILITIES = [
  {
    icon: Layers,
    title: 'Automated Crop Classification',
    desc: 'Multi-temporal Sentinel-2 optical and Sentinel-1 C-band SAR signatures classified via Random Forest & XGBoost.',
  },
  {
    icon: Sprout,
    title: 'Phenology & Growth Monitoring',
    desc: 'Tracks sowing, vegetative, flowering, maturity, and harvest phases with Start-of-Season and peak vigor metrics.',
  },
  {
    icon: Activity,
    title: 'Stage-Aware Moisture Stress',
    desc: 'Fuses NDVI/EVI/NDWI/VCI anomalies with microwave VH/VV backscatter to detect stress even under cloud cover.',
  },
  {
    icon: Droplets,
    title: '8-Day Water Deficit Modeling',
    desc: 'Transparent FAO-56 water balance (ETc = Kc × ET0) integrating CHIRPS rainfall, ERA5-Land ET0, and soil water storage.',
  },
  {
    icon: Gauge,
    title: 'Smart Irrigation Advisory Maps',
    desc: 'Field-level priority prescriptions and downloadable CSV/GeoJSON schedules for canal command areas.',
  },
];

const TECH_STACK = [
  'React + TypeScript + Vite',
  'Tailwind CSS + Leaflet GIS',
  'Recharts Analytics',
  'FastAPI + Pydantic',
  'Scikit-learn & XGBoost',
  'Sentinel-2 + Sentinel-1 SAR',
  'CHIRPS + ERA5-Land',
  'Google Earth Engine Ready',
];

export const LandingPage: React.FC = () => {
  return (
    <div className="min-h-screen bg-[#f6f8f7] text-slate-900">
      {/* Navbar */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-forest-800 text-emerald-300">
              <Satellite className="h-5 w-5" />
            </div>
            <div>
              <span className="text-base font-bold tracking-tight text-slate-900">
                AgroVision AI
              </span>
              <span className="ml-2 hidden rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-forest-700 sm:inline-block">
                Geo-Agri Intelligence
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <a
              href="#methodology"
              className="hidden text-xs font-semibold text-slate-600 hover:text-forest-800 sm:inline-block"
            >
              Methodology
            </a>
            <Link
              to="/app/3d-model"
              className="hidden rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-forest-800 hover:bg-emerald-100 sm:inline-block"
            >
              3D Climate & Crop Twin
            </Link>
            <Link
              to="/app/explorer"
              className="hidden rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 sm:inline-block"
            >
              Satellite Explorer
            </Link>
            <Link
              to="/app/overview"
              className="inline-flex items-center gap-1.5 rounded-lg bg-forest-800 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-forest-900"
            >
              Launch Dashboard
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-slate-200 bg-white">
        <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-10 px-4 py-14 sm:px-6 lg:grid-cols-12 lg:py-20">
          <div className="lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50/70 px-3 py-1 text-xs font-semibold text-forest-800">
              <Radio className="h-3.5 w-3.5 text-emerald-600" />
              West Bengal Canal Command Prototype · Optical + SAR Fusion
            </div>

            <h1 className="mt-4 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl lg:text-5xl">
              From Satellite Intelligence to Smarter Irrigation.
            </h1>

            <p className="mt-3 text-base font-medium text-forest-700">
              Intelligent Agriculture. Smarter Irrigation. Sustainable Future.
            </p>

            <p className="mt-4 max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-base">
              AgroVision AI fuses multi-temporal Sentinel-2 optical imagery, cloud-penetrating
              Sentinel-1 C-band SAR observations, and ERA5-Land/CHIRPS agro-meteorology to classify
              crops, track phenology, detect stage-aware moisture stress, and quantify 8-day
              irrigation water deficits across canal command fields.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link
                to="/app/overview"
                className="inline-flex items-center gap-2 rounded-xl bg-forest-800 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-forest-900"
              >
                Launch Dashboard
                <ArrowRight className="h-4 w-4" />
              </Link>
              <a
                href="#methodology"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                Explore Methodology
              </a>
            </div>

            {/* Key Project Metrics */}
            <div className="mt-10 grid grid-cols-2 gap-4 border-t border-slate-100 pt-6 sm:grid-cols-4">
              <div>
                <div className="text-2xl font-bold text-forest-800">60+</div>
                <div className="text-xs text-slate-500">Command Fields / Region</div>
              </div>
              <div>
                <div className="text-2xl font-bold text-forest-800">10 Stages</div>
                <div className="text-xs text-slate-500">Modular Geo-ML Pipeline</div>
              </div>
              <div>
                <div className="text-2xl font-bold text-forest-800">8-Day</div>
                <div className="text-xs text-slate-500">ETc Water Balance Cycle</div>
              </div>
              <div>
                <div className="text-2xl font-bold text-forest-800">3 Regions</div>
                <div className="text-xs text-slate-500">West Bengal Canal Belts</div>
              </div>
            </div>
          </div>

          {/* Animated Geospatial Visual */}
          <div className="lg:col-span-5">
            <div className="relative rounded-2xl border border-forest-900/15 bg-forest-950 p-6 text-white shadow-xl">
              <div className="mb-4 flex items-center justify-between border-b border-white/10 pb-3">
                <span className="flex items-center gap-2 text-xs font-semibold text-emerald-300">
                  <MapPin className="h-3.5 w-3.5" />
                  Purba Bardhaman · DVC Canal Command
                </span>
                <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                  S2 + S1 SAR
                </span>
              </div>

              {/* Vector Satellite Orbit & Parcel Grid Visualization */}
              <div className="relative flex h-64 items-center justify-center overflow-hidden rounded-xl border border-white/10 bg-gradient-to-br from-forest-900 to-slate-950 p-4">
                <svg viewBox="0 0 360 220" className="h-full w-full">
                  {/* Parcel mosaic */}
                  <g opacity="0.88" stroke="#0f172a" strokeWidth="1.5">
                    <polygon points="40,115 95,105 105,145 48,155" fill="#16a34a" />
                    <polygon points="98,105 158,98 165,138 107,145" fill="#16a34a" />
                    <polygon points="161,98 220,104 216,142 167,138" fill="#eab308" />
                    <polygon points="223,104 282,110 274,148 218,142" fill="#f97316" />
                    <polygon points="285,110 330,116 320,152 276,148" fill="#dc2626" />
                    <polygon points="48,158 108,148 118,188 58,195" fill="#16a34a" />
                    <polygon points="111,148 170,141 178,184 120,188" fill="#eab308" />
                    <polygon points="173,141 226,145 224,186 180,184" fill="#f97316" />
                    <polygon points="229,145 288,151 280,192 226,186" fill="#dc2626" />
                  </g>
                  {/* Canal polyline */}
                  <path
                    d="M 20,92 Q 180,75 342,98"
                    fill="none"
                    stroke="#38bdf8"
                    strokeWidth="2.5"
                    strokeDasharray="4 3"
                  />
                  {/* Orbital scan swath */}
                  <ellipse
                    cx="180"
                    cy="48"
                    rx="130"
                    ry="24"
                    fill="none"
                    stroke="#34d399"
                    strokeOpacity="0.45"
                    strokeDasharray="4 4"
                  />
                  <polygon
                    points="180,36 125,118 235,118"
                    fill="#34d399"
                    fillOpacity="0.12"
                    className="animate-orbit-pulse"
                  />
                  <circle cx="180" cy="34" r="6" fill="#34d399" />
                  <rect x="164" y="31" width="10" height="6" rx="1" fill="#a7f3d0" />
                  <rect x="186" y="31" width="10" height="6" rx="1" fill="#a7f3d0" />
                </svg>
              </div>

              <div className="mt-4 grid grid-cols-3 gap-2 text-center text-[11px]">
                <div className="rounded-lg bg-white/5 px-2 py-2">
                  <div className="font-semibold text-emerald-300">NDVI / NDWI</div>
                  <div className="text-slate-400">10m Optical</div>
                </div>
                <div className="rounded-lg bg-white/5 px-2 py-2">
                  <div className="font-semibold text-sky-300">VV / VH SAR</div>
                  <div className="text-slate-400">Cloud-Free Radar</div>
                </div>
                <div className="rounded-lg bg-white/5 px-2 py-2">
                  <div className="font-semibold text-amber-300">ETc = Kc·ET0</div>
                  <div className="text-slate-400">8-Day Deficit</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Capabilities */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <div className="mb-8 max-w-2xl">
          <h2 className="text-xl font-bold text-slate-900 sm:text-2xl">
            End-to-End Agricultural Remote Sensing Capabilities
          </h2>
          <p className="mt-2 text-sm text-slate-600">
            Designed for canal command managers, agronomists, and precision irrigation planners.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {CAPABILITIES.map(({ icon: Icon, title, desc }) => (
            <div
              key={title}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-forest-300 hover:shadow-sm"
            >
              <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg bg-forest-50 text-forest-700">
                <Icon className="h-5 w-5" />
              </div>
              <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Methodology & Pipeline */}
      <section id="methodology" className="border-t border-slate-200 bg-white py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold text-slate-900 sm:text-2xl">
                10-Stage Processing Architecture
              </h2>
              <p className="mt-1.5 text-sm text-slate-600">
                Each stage runs as an independent, testable backend service module with clear
                provenance between observed data, ML inference, and demonstration datasets.
              </p>
            </div>
            <Link
              to="/app/models"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-forest-700 hover:text-forest-900"
            >
              <Cpu className="h-4 w-4" />
              Inspect Model Validation Metrics
            </Link>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {[
              '1. Satellite Acquisition (S2/S1/CHIRPS)',
              '2. Optical & SAR Preprocessing',
              '3. Cloud Masking & Speckle Filter',
              '4. 8-Day Temporal Compositing',
              '5. Spectral & SAR Feature Extraction',
              '6. Crop Classification (RF / XGBoost)',
              '7. Phenology & Stage Detection',
              '8. Stage-Aware Stress Fusion',
              '9. 8-Day Water Balance (Kc×ET0)',
              '10. Irrigation Advisory & GeoJSON',
            ].map((step) => (
              <div
                key={step}
                className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-3 text-xs font-medium text-slate-800"
              >
                {step}
              </div>
            ))}
          </div>

          {/* Tech Stack */}
          <div className="mt-10 border-t border-slate-100 pt-8">
            <div className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
              Platform Technology Stack
            </div>
            <div className="flex flex-wrap gap-2">
              {TECH_STACK.map((t) => (
                <span
                  key={t}
                  className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-700"
                >
                  {t}
                </span>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
