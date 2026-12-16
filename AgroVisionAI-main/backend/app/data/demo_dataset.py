"""Deterministic multi-source satellite, SAR, meteorological, and field parcel demo dataset.

Generates 60 agricultural field polygons per pilot region with realistic canal-command
spatial structure (Head, Middle, Tail reaches), 16 temporal 8-day epochs of raw optical
(Sentinel-2 bands + cloud cover), C-band SAR (Sentinel-1 VV/VH backscatter), CHIRPS
rainfall, and ERA5-Land reference evapotranspiration (ET0).
"""

from __future__ import annotations

import hashlib
import math
from datetime import datetime, timedelta
from typing import Any, Dict, List, Tuple

import numpy as np
from shapely.geometry import Polygon, mapping

from app.core.config import CROP_CONFIGS, PILOT_REGIONS, RegionConfig

REGION_CROP_WEIGHTS: Dict[str, Dict[str, float]] = {
    "bardhaman_dvc": {
        "Rice/Paddy": 0.34,
        "Mustard": 0.18,
        "Wheat": 0.16,
        "Vegetables": 0.14,
        "Pulses": 0.10,
        "Maize": 0.08,
    },
    "murshidabad_mayurakshi": {
        "Rice/Paddy": 0.28,
        "Mustard": 0.22,
        "Pulses": 0.18,
        "Wheat": 0.14,
        "Maize": 0.10,
        "Vegetables": 0.08,
    },
    "hooghly_lower_gangetic": {
        "Vegetables": 0.30,
        "Rice/Paddy": 0.28,
        "Mustard": 0.15,
        "Pulses": 0.12,
        "Maize": 0.09,
        "Wheat": 0.06,
    },
}

SEASON_START_DATES: Dict[str, str] = {
    "Rabi 2025-26": "2025-11-04",
    "Kharif 2025": "2025-06-18",
    "Boro 2025-26": "2025-12-10",
}

CANAL_REACHES = ["Head Reach", "Middle Reach", "Tail Reach"]


def _seed_for(region_id: str, season: str) -> int:
    digest = hashlib.sha256(f"{region_id}:{season}".encode("utf-8")).hexdigest()
    return int(digest[:8], 16)


def _create_field_polygon(
    center_lon: float,
    center_lat: float,
    width_deg: float,
    height_deg: float,
    rng: np.random.Generator,
) -> Tuple[Dict[str, Any], float]:
    """Build an irregular agricultural parcel polygon and approximate area in hectares."""
    corners = [
        (-0.5, -0.5),
        (0.0, -0.52),
        (0.5, -0.48),
        (0.53, 0.02),
        (0.47, 0.50),
        (-0.02, 0.52),
        (-0.51, 0.47),
        (-0.53, -0.02),
    ]
    pts = []
    for dx, dy in corners:
        jx = float(rng.uniform(-0.06, 0.06))
        jy = float(rng.uniform(-0.06, 0.06))
        lon = center_lon + (dx + jx) * width_deg
        lat = center_lat + (dy + jy) * height_deg
        pts.append((round(lon, 6), round(lat, 6)))
    pts.append(pts[0])
    poly = Polygon(pts)
    # Approximate metric conversion at ~23N latitude: 1 deg lat ~ 110.7 km, 1 deg lon ~ 101.9 km
    m2 = poly.area * (110700.0 * 101900.0)
    area_ha = round(max(1.2, m2 / 10000.0), 2)
    return mapping(poly), area_ha


def _phenology_curve(progress: float, peak: float, baseline: float = 0.16) -> float:
    """Smooth asymmetric bell curve representing seasonal crop vigor."""
    if progress <= 0.0 or progress >= 1.15:
        return baseline
    if progress <= 0.55:
        # Vegetative rise
        t = progress / 0.55
        return baseline + (peak - baseline) * (math.sin(t * math.pi / 2) ** 1.25)
    # Senescence decline
    t = min(1.0, (progress - 0.55) / 0.55)
    return baseline + (peak - baseline) * (math.cos(t * math.pi / 2) ** 1.45)


def generate_raw_region_dataset(
    region_id: str = "bardhaman_dvc",
    season: str = "Rabi 2025-26",
    num_fields: int = 60,
) -> Dict[str, Any]:
    """Generate deterministic raw satellite, SAR, weather, and parcel records."""
    region: RegionConfig = PILOT_REGIONS.get(region_id, PILOT_REGIONS["bardhaman_dvc"])
    seed = _seed_for(region.id, season)
    rng = np.random.default_rng(seed)

    crop_weights = REGION_CROP_WEIGHTS.get(region.id, REGION_CROP_WEIGHTS["bardhaman_dvc"])
    crops = list(crop_weights.keys())
    probs = list(crop_weights.values())

    start_date_str = SEASON_START_DATES.get(season, "2025-11-04")
    start_dt = datetime.strptime(start_date_str, "%Y-%m-%d")
    num_epochs = 16
    epoch_dates = [(start_dt + timedelta(days=8 * i)).strftime("%Y-%m-%d") for i in range(num_epochs)]

    # Grid layout: 10 columns x 6 rows around canal command center (60 parcels)
    cols, rows = 10, 6
    lon_span = 0.075
    lat_span = 0.048
    cell_w = lon_span / cols
    cell_h = lat_span / rows

    # Regional weather series (CHIRPS rainfall + ERA5-Land ET0)
    is_kharif = "Kharif" in season
    regional_weather: List[Dict[str, Any]] = []
    for e_idx, d_str in enumerate(epoch_dates):
        if is_kharif:
            base_rain = float(rng.uniform(22.0, 68.0)) if e_idx in (2, 3, 4, 6, 7, 9, 10) else float(rng.uniform(4.0, 18.0))
            base_et0 = float(rng.uniform(24.0, 34.0))
            cloud_base = float(rng.uniform(35.0, 88.0)) if e_idx in (3, 7, 10, 13) else float(rng.uniform(12.0, 40.0))
        else:
            # Rabi / Boro: dry winter/spring with isolated western disturbance rain
            base_rain = float(rng.uniform(14.0, 28.0)) if e_idx in (4, 9) else float(rng.uniform(0.0, 4.5))
            base_et0 = float(21.0 + 1.15 * e_idx + rng.uniform(-1.5, 1.5))
            cloud_base = float(rng.uniform(55.0, 86.0)) if e_idx in (5, 11, 14) else float(rng.uniform(4.0, 26.0))

        regional_weather.append(
            {
                "epoch_index": e_idx,
                "date": d_str,
                "epoch_label": f"8D-{e_idx + 1:02d}",
                "chirps_rainfall_mm": round(base_rain, 1),
                "era5_et0_mm": round(base_et0, 1),
                "regional_cloud_pct": round(cloud_base, 1),
            }
        )

    fields_raw: List[Dict[str, Any]] = []
    prefix = region.id[:3].upper()

    for idx in range(num_fields):
        row = idx // cols
        col = idx % cols

        # West-to-East canal gradient: col 0-2 Head, 3-6 Middle, 7-9 Tail
        if col <= 2:
            canal_reach = "Head Reach"
            reach_moisture_bias = 0.05
        elif col <= 6:
            canal_reach = "Middle Reach"
            reach_moisture_bias = -0.02
        else:
            canal_reach = "Tail Reach"
            reach_moisture_bias = -0.14

        c_lon = region.center_lon - lon_span / 2 + (col + 0.5) * cell_w + float(rng.uniform(-0.0005, 0.0005))
        c_lat = region.center_lat - lat_span / 2 + (row + 0.5) * cell_h + float(rng.uniform(-0.0004, 0.0004))

        geom, area_ha = _create_field_polygon(
            c_lon,
            c_lat,
            cell_w * float(rng.uniform(0.78, 0.90)),
            cell_h * float(rng.uniform(0.76, 0.88)),
            rng,
        )

        crop = str(rng.choice(crops, p=probs))
        crop_cfg = CROP_CONFIGS[crop]
        total_duration = sum(crop_cfg.stage_duration_days.values())

        # Stagger sowing across fields so phenology spans multiple stages cleanly
        # Ensure most fields are active in vegetative/reproductive/maturity on latest epoch (day 120)
        sowing_offset_days = int(rng.integers(-12, 48))
        # Latent moisture stress factor (0 = well-watered, 1 = severely stressed)
        stress_draw = float(rng.uniform(0.0, 1.0)) - reach_moisture_bias
        if stress_draw < 0.42:
            latent_stress = float(rng.uniform(0.02, 0.14))
        elif stress_draw < 0.68:
            latent_stress = float(rng.uniform(0.22, 0.40))
        elif stress_draw < 0.87:
            latent_stress = float(rng.uniform(0.48, 0.68))
        else:
            latent_stress = float(rng.uniform(0.75, 0.94))

        # Some fields receive active canal irrigation in Head/Middle reach
        canal_irrigation_mm = 0.0
        if canal_reach == "Head Reach" and latent_stress < 0.35:
            canal_irrigation_mm = float(rng.uniform(18.0, 32.0))
        elif canal_reach == "Middle Reach" and latent_stress < 0.25:
            canal_irrigation_mm = float(rng.uniform(10.0, 22.0))

        epochs_raw: List[Dict[str, Any]] = []
        for e_idx, w in enumerate(regional_weather):
            day_of_season = e_idx * 8
            das = day_of_season - sowing_offset_days
            progress = max(0.0, das / max(1, total_duration))

            # Historical expected NDVI for this crop & progress
            hist_ndvi = _phenology_curve(progress, crop_cfg.peak_ndvi, baseline=0.17)

            # Stress intensifies during later epochs if un-irrigated
            stress_ramp = min(1.0, max(0.2, (e_idx + 2) / num_epochs))
            field_stress_t = latent_stress * stress_ramp
            ndvi_drop = field_stress_t * 0.29

            ndvi_clean = float(np.clip(hist_ndvi - ndvi_drop + rng.normal(0, 0.015), 0.11, 0.91))
            # Convert NDVI to realistic Sentinel-2 Red (B4), NIR (B8), Blue (B2), SWIR1 (B11)
            red = float(np.clip(0.22 - 0.16 * ndvi_clean + rng.normal(0, 0.008), 0.03, 0.35))
            nir = float(np.clip(red * (1.0 + ndvi_clean) / max(0.08, (1.0 - ndvi_clean)), 0.10, 0.65))
            blue = float(np.clip(red * 0.65 + rng.normal(0, 0.004), 0.02, 0.22))

            # NDWI = (NIR - SWIR1) / (NIR + SWIR1)
            target_ndwi = float(
                np.clip(
                    crop_cfg.optimal_ndwi * (ndvi_clean / max(0.3, crop_cfg.peak_ndvi))
                    - field_stress_t * 0.26
                    + rng.normal(0, 0.015),
                    -0.25,
                    0.48,
                )
            )
            swir1 = float(np.clip(nir * (1.0 - target_ndwi) / max(0.15, (1.0 + target_ndwi)), 0.05, 0.55))

            # Cloud contamination in optical observation
            cloud_pct = float(np.clip(w["regional_cloud_pct"] + rng.normal(0, 8.0), 0.0, 98.0))

            # Sentinel-1 C-band SAR backscatter (unaffected by cloud; sensitive to canopy structure & moisture)
            canopy_factor = max(0.0, (ndvi_clean - 0.15) / 0.70)
            vv_clean = float(
                np.clip(
                    -12.2 + 3.4 * canopy_factor - 1.6 * field_stress_t + rng.normal(0, 0.25),
                    -16.5,
                    -5.2,
                )
            )
            # VH increases with volume scattering of crop biomass and drops under moisture/wilting stress
            vh_vv_ratio_clean = float(
                np.clip(
                    0.22 + (crop_cfg.optimal_vh_vv_ratio - 0.20) * canopy_factor - 0.085 * field_stress_t,
                    0.15,
                    0.46,
                )
            )
            vh_clean = float(vv_clean - (10.0 * math.log10(1.0 / max(0.1, vh_vv_ratio_clean))))
            # Add realistic SAR speckle noise (raw pre-filtered)
            vv_raw = round(vv_clean + float(rng.normal(0, 0.55)), 2)
            vh_raw = round(vh_clean + float(rng.normal(0, 0.62)), 2)

            epochs_raw.append(
                {
                    "epoch_index": e_idx,
                    "date": w["date"],
                    "epoch_label": w["epoch_label"],
                    "das": das,
                    "b2_blue": round(blue, 4),
                    "b4_red": round(red, 4),
                    "b8_nir": round(nir, 4),
                    "b11_swir1": round(swir1, 4),
                    "cloud_cover_pct": round(cloud_pct, 1),
                    "qa60_cloudy": cloud_pct >= 55.0,
                    "vv_raw_db": vv_raw,
                    "vh_raw_db": vh_raw,
                    "hist_ndvi_ref": round(hist_ndvi, 4),
                    "rainfall_mm": w["chirps_rainfall_mm"],
                    "et0_mm": w["era5_et0_mm"],
                }
            )

        sowing_date = (start_dt + timedelta(days=sowing_offset_days)).strftime("%Y-%m-%d")
        fields_raw.append(
            {
                "field_id": f"{prefix}-F{idx + 1:03d}",
                "farmer_cluster": f"Cluster-{(idx // 6) + 1:02d}",
                "canal_reach": canal_reach,
                "geometry": geom,
                "centroid": [round(c_lon, 6), round(c_lat, 6)],
                "area_ha": area_ha,
                "actual_crop": crop,
                "sowing_date": sowing_date,
                "sowing_offset_days": sowing_offset_days,
                "canal_irrigation_mm": round(canal_irrigation_mm, 1),
                "epochs": epochs_raw,
            }
        )

    return {
        "region": {
            "id": region.id,
            "name": region.name,
            "district": region.district,
            "state": region.state,
            "canal_command": region.canal_command,
            "center_lat": region.center_lat,
            "center_lon": region.center_lon,
            "zoom": region.zoom,
            "soil_type": region.soil_type,
            "field_capacity_mm": region.field_capacity_mm,
            "wilting_point_mm": region.wilting_point_mm,
            "description": region.description,
        },
        "season": season,
        "weather_series": regional_weather,
        "fields": fields_raw,
    }
