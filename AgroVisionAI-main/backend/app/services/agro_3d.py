"""3D Agro-Climatic, Soil, Weather, and Crop Suitability Intelligence Engine.

Provides spatially normalized 3D terrain & parcel coordinates, regional weather and
temperature regimes, soil horizon stratigraphy, multi-factor crop suitability scoring,
and actionable 'what will be better' agronomic recommendations for each place.
"""

from __future__ import annotations

import math
from typing import Any, Dict, List, Optional

from app.core.config import CROP_CONFIGS, PILOT_REGIONS


SOIL_PROFILES: Dict[str, Dict[str, Any]] = {
    "Alluvial Clay Loam": {
        "soil_type": "Alluvial Clay Loam",
        "texture_class": "Fine-loamy Fluventic Eutrudept",
        "sand_pct": 28,
        "silt_pct": 38,
        "clay_pct": 34,
        "ph_range": "6.2 – 7.1",
        "organic_carbon_pct": 0.68,
        "drainage_class": "Moderately Well Drained",
        "infiltration_mm_hr": 11.5,
        "field_capacity_mm": 145.0,
        "wilting_point_mm": 58.0,
        "water_holding_label": "High (87 mm AWC)",
        "nutrient_status": {
            "nitrogen": "Medium-Low (needs split urea / green manure)",
            "phosphorus": "Medium",
            "potassium": "Medium-High",
        },
        "characteristics": (
            "Fertile Damodar alluvial deposition balancing moisture retention for paddy "
            "with workable tilth for winter potato, wheat, and mustard."
        ),
        "soil_layers": [
            {
                "name": "Topsoil (Ap Horizon · 0–22 cm)",
                "depth_cm": "0–22 cm",
                "thickness_ratio": 0.28,
                "color": "#5c4033",
                "moisture_retentive": True,
                "description": "Dark grayish-brown clay loam rich in root biomass and seasonal organic matter.",
            },
            {
                "name": "Subsoil (Bw Horizon · 22–65 cm)",
                "depth_cm": "22–65 cm",
                "thickness_ratio": 0.40,
                "color": "#7c5836",
                "moisture_retentive": True,
                "description": "Structured silty clay loam controlling root-zone water storage and nutrient buffering.",
            },
            {
                "name": "Deep Alluvium & Capillary Zone (65–130 cm)",
                "depth_cm": "65–130 cm",
                "thickness_ratio": 0.32,
                "color": "#9a7b56",
                "moisture_retentive": False,
                "description": "Micaceous alluvial sand-silt lens feeding capillary moisture during dry spells.",
            },
        ],
    },
    "Gangetic Silty Loam": {
        "soil_type": "Gangetic Silty Loam",
        "texture_class": "Coarse-silty Typic Ustifluvent",
        "sand_pct": 34,
        "silt_pct": 48,
        "clay_pct": 18,
        "ph_range": "6.5 – 7.4",
        "organic_carbon_pct": 0.56,
        "drainage_class": "Well Drained",
        "infiltration_mm_hr": 18.0,
        "field_capacity_mm": 138.0,
        "wilting_point_mm": 52.0,
        "water_holding_label": "Moderate-High (86 mm AWC)",
        "nutrient_status": {
            "nitrogen": "Low-Medium (leaching risk in coarse lenses)",
            "phosphorus": "Medium",
            "potassium": "Medium",
        },
        "characteristics": (
            "Lighter Gangetic silt-dominated loam with rapid aeration and easy root penetration, "
            "ideal for mustard, pulses, wheat, and maize when canal turns are timely."
        ),
        "soil_layers": [
            {
                "name": "Topsoil (Ap Horizon · 0–20 cm)",
                "depth_cm": "0–20 cm",
                "thickness_ratio": 0.26,
                "color": "#6f533b",
                "moisture_retentive": True,
                "description": "Friable olive-brown silty loam with fast seedbed warming and strong aeration.",
            },
            {
                "name": "Subsoil (C1 Horizon · 20–60 cm)",
                "depth_cm": "20–60 cm",
                "thickness_ratio": 0.39,
                "color": "#8c6d4d",
                "moisture_retentive": True,
                "description": "Stratified silt loam that drains excess monsoon water quickly, limiting waterlogging.",
            },
            {
                "name": "Fine Sand-Silt Substratum (60–125 cm)",
                "depth_cm": "60–125 cm",
                "thickness_ratio": 0.35,
                "color": "#b3956e",
                "moisture_retentive": False,
                "description": "Permeable Gangetic sand-silt bed requiring mulching at tail-end reaches.",
            },
        ],
    },
    "Deltaic Silty Clay": {
        "soil_type": "Deltaic Silty Clay",
        "texture_class": "Very-fine Vertic Endoaquept",
        "sand_pct": 14,
        "silt_pct": 40,
        "clay_pct": 46,
        "ph_range": "5.8 – 6.8",
        "organic_carbon_pct": 0.79,
        "drainage_class": "Slow / Imperfectly Drained",
        "infiltration_mm_hr": 5.2,
        "field_capacity_mm": 152.0,
        "wilting_point_mm": 62.0,
        "water_holding_label": "Very High (90 mm AWC)",
        "nutrient_status": {
            "nitrogen": "Medium",
            "phosphorus": "Medium-Low (slightly acidic fixation)",
            "potassium": "High",
        },
        "characteristics": (
            "Moisture-retentive lower deltaic silty clay with high organic carbon. Holds water "
            "exceptionally well for paddy and raised-bed vegetables, but needs drainage ridges in monsoon."
        ),
        "soil_layers": [
            {
                "name": "Topsoil (Apg Horizon · 0–24 cm)",
                "depth_cm": "0–24 cm",
                "thickness_ratio": 0.30,
                "color": "#45342b",
                "moisture_retentive": True,
                "description": "Dark humic silty clay with high water-holding capacity and slow percolation.",
            },
            {
                "name": "Gleyed Clay Subsoil (Bg Horizon · 24–70 cm)",
                "depth_cm": "24–70 cm",
                "thickness_ratio": 0.42,
                "color": "#5f4c40",
                "moisture_retentive": True,
                "description": "Dense clay pan reducing deep seepage—ideal for ponded rice, risky for root rot without ridges.",
            },
            {
                "name": "Deltaic Silt-Clay Aquifer Cap (70–135 cm)",
                "depth_cm": "70–135 cm",
                "thickness_ratio": 0.28,
                "color": "#7b6c5f",
                "moisture_retentive": True,
                "description": "Shallow water-table influence sustaining residual moisture into post-monsoon.",
            },
        ],
    },
    "Sandy Loam": {
        "soil_type": "Sandy Loam",
        "texture_class": "Coarse-loamy Typic Haplustept",
        "sand_pct": 62,
        "silt_pct": 24,
        "clay_pct": 14,
        "ph_range": "6.0 – 7.0",
        "organic_carbon_pct": 0.42,
        "drainage_class": "Excessively Well Drained",
        "infiltration_mm_hr": 29.0,
        "field_capacity_mm": 110.0,
        "wilting_point_mm": 40.0,
        "water_holding_label": "Low-Moderate (70 mm AWC)",
        "nutrient_status": {
            "nitrogen": "Low",
            "phosphorus": "Low-Medium",
            "potassium": "Low-Medium",
        },
        "characteristics": (
            "Fast-draining sandy loam that warms rapidly. Poor for flooded paddy, but strong for "
            "pulses, mustard, groundnut/maize, and drip-irrigated vegetables."
        ),
        "soil_layers": [
            {
                "name": "Topsoil (0–18 cm)",
                "depth_cm": "0–18 cm",
                "thickness_ratio": 0.25,
                "color": "#8a6d4b",
                "moisture_retentive": False,
                "description": "Loose sandy loam requiring frequent light irrigation and organic mulch.",
            },
            {
                "name": "Subsoil (18–55 cm)",
                "depth_cm": "18–55 cm",
                "thickness_ratio": 0.38,
                "color": "#a8895e",
                "moisture_retentive": False,
                "description": "Permeable sandy-silt horizon with fast percolation.",
            },
            {
                "name": "Sand Bed (55–120 cm)",
                "depth_cm": "55–120 cm",
                "thickness_ratio": 0.37,
                "color": "#c7ab7c",
                "moisture_retentive": False,
                "description": "Coarse sub-stratum where deep-rooted crops outlast shallow crops.",
            },
        ],
    },
}


REGION_CLIMATE_BASELINES: Dict[str, Dict[str, Dict[str, Any]]] = {
    "bardhaman_dvc": {
        "Rabi 2025-26": {
            "temp_min_c": 13.8,
            "temp_max_c": 26.6,
            "temp_mean_c": 20.2,
            "humidity_pct": 64.0,
            "wind_kmh": 7.4,
            "solar_mj": 16.8,
            "weather_regime": "Cool & Dry Winter-Spring",
            "climate_summary": "Mild sunny days (24–27°C) and cool nights (13–15°C) with low pest pressure and occasional western disturbance showers.",
        },
        "Kharif 2025": {
            "temp_min_c": 25.4,
            "temp_max_c": 33.2,
            "temp_mean_c": 29.3,
            "humidity_pct": 84.0,
            "wind_kmh": 11.2,
            "solar_mj": 18.2,
            "weather_regime": "Warm & Humid Monsoon",
            "climate_summary": "High monsoon humidity (80–88%) and convective rainfall bursts favoring wetland rice and vigorous vegetative growth.",
        },
        "Boro 2025-26": {
            "temp_min_c": 16.5,
            "temp_max_c": 32.4,
            "temp_mean_c": 24.5,
            "humidity_pct": 68.0,
            "wind_kmh": 9.1,
            "solar_mj": 20.4,
            "weather_regime": "Warming Dry-Season Transition",
            "climate_summary": "Cool establishment rising sharply past 32°C in March–April, driving high ETc demand and canal reliance.",
        },
    },
    "murshidabad_mayurakshi": {
        "Rabi 2025-26": {
            "temp_min_c": 13.1,
            "temp_max_c": 27.4,
            "temp_mean_c": 20.3,
            "humidity_pct": 59.0,
            "wind_kmh": 8.6,
            "solar_mj": 17.3,
            "weather_regime": "Crisp & Slightly Drier Inland Winter",
            "climate_summary": "Lower relative humidity (55–63%) and crisp nights ideal for oilseeds (mustard), wheat grain filling, and pulses.",
        },
        "Kharif 2025": {
            "temp_min_c": 25.8,
            "temp_max_c": 34.4,
            "temp_mean_c": 30.1,
            "humidity_pct": 81.0,
            "wind_kmh": 10.5,
            "solar_mj": 18.7,
            "weather_regime": "Hot & Sub-Humid Monsoon",
            "climate_summary": "Slightly warmer daytime peaks (34°C+) with intermittent dry breaks demanding supplemental Mayurakshi canal turns.",
        },
        "Boro 2025-26": {
            "temp_min_c": 16.9,
            "temp_max_c": 33.8,
            "temp_mean_c": 25.4,
            "humidity_pct": 62.0,
            "wind_kmh": 9.8,
            "solar_mj": 21.1,
            "weather_regime": "High-Evaporation Pre-Summer",
            "climate_summary": "Rapid pre-monsoon warming and elevated ET0 where water-thrifty maize and pulses outperform flooded rice at tail reaches.",
        },
    },
    "hooghly_lower_gangetic": {
        "Rabi 2025-26": {
            "temp_min_c": 15.1,
            "temp_max_c": 26.8,
            "temp_mean_c": 21.0,
            "humidity_pct": 70.0,
            "wind_kmh": 7.9,
            "solar_mj": 16.4,
            "weather_regime": "Mild & Moderately Humid Deltaic Winter",
            "climate_summary": "Warmer minimum temperatures (15°C+) and morning dew buffering soil moisture for high-value vegetables and potato.",
        },
        "Kharif 2025": {
            "temp_min_c": 26.0,
            "temp_max_c": 32.6,
            "temp_mean_c": 29.3,
            "humidity_pct": 87.0,
            "wind_kmh": 12.1,
            "solar_mj": 17.6,
            "weather_regime": "Humid Coastal-Deltaic Monsoon",
            "climate_summary": "Persistent cloudiness and heavy deltaic rainfall favoring rice on lowlands and raised-bed horticulture on uplands.",
        },
        "Boro 2025-26": {
            "temp_min_c": 17.8,
            "temp_max_c": 31.9,
            "temp_mean_c": 24.9,
            "humidity_pct": 74.0,
            "wind_kmh": 10.4,
            "solar_mj": 19.8,
            "weather_regime": "Humid Deltaic Spring",
            "climate_summary": "High humidity and shallow water table supporting Boro paddy and intensive vegetable rotations with fungal monitoring.",
        },
    },
}


CROP_AGRONOMY_PROFILES: Dict[str, Dict[str, Any]] = {
    "Rice/Paddy": {
        "opt_temp_min": 21.0,
        "opt_temp_max": 32.0,
        "ideal_rain_8day_mm": 30.0,
        "water_need_mm_season": 1150,
        "expected_yield_t_ha": 5.4,
        "soil_affinity": {
            "Deltaic Silty Clay": 96,
            "Alluvial Clay Loam": 92,
            "Gangetic Silty Loam": 72,
            "Sandy Loam": 38,
        },
        "season_affinity": {"Kharif 2025": 96, "Boro 2025-26": 86, "Rabi 2025-26": 44},
        "best_practice": "Adopt Alternate Wetting & Drying (AWD) with 5 cm bunds and leaf-color chart N-splitting to save 20–25% water.",
    },
    "Wheat": {
        "opt_temp_min": 14.0,
        "opt_temp_max": 24.0,
        "ideal_rain_8day_mm": 12.0,
        "water_need_mm_season": 420,
        "expected_yield_t_ha": 4.2,
        "soil_affinity": {
            "Alluvial Clay Loam": 92,
            "Gangetic Silty Loam": 94,
            "Deltaic Silty Clay": 74,
            "Sandy Loam": 68,
        },
        "season_affinity": {"Rabi 2025-26": 96, "Boro 2025-26": 64, "Kharif 2025": 22},
        "best_practice": "Zero-till sowing after paddy harvest plus critical CRI (21 DAS) & flowering irrigations avoids terminal heat stress.",
    },
    "Maize": {
        "opt_temp_min": 18.0,
        "opt_temp_max": 30.0,
        "ideal_rain_8day_mm": 18.0,
        "water_need_mm_season": 520,
        "expected_yield_t_ha": 6.1,
        "soil_affinity": {
            "Gangetic Silty Loam": 94,
            "Alluvial Clay Loam": 89,
            "Sandy Loam": 78,
            "Deltaic Silty Clay": 68,
        },
        "season_affinity": {"Rabi 2025-26": 86, "Boro 2025-26": 90, "Kharif 2025": 84},
        "best_practice": "Ridge-and-furrow planting prevents waterlogging while cutting furrow water use by 18% during silking.",
    },
    "Mustard": {
        "opt_temp_min": 13.0,
        "opt_temp_max": 23.0,
        "ideal_rain_8day_mm": 8.0,
        "water_need_mm_season": 280,
        "expected_yield_t_ha": 1.9,
        "soil_affinity": {
            "Gangetic Silty Loam": 95,
            "Alluvial Clay Loam": 88,
            "Sandy Loam": 84,
            "Deltaic Silty Clay": 64,
        },
        "season_affinity": {"Rabi 2025-26": 97, "Boro 2025-26": 56, "Kharif 2025": 24},
        "best_practice": "Ideal low-water Rabi oilseed for Tail Reach plots; add 20 kg/ha Sulphur and irrigate once at pre-flowering.",
    },
    "Pulses": {
        "opt_temp_min": 16.0,
        "opt_temp_max": 27.0,
        "ideal_rain_8day_mm": 9.0,
        "water_need_mm_season": 260,
        "expected_yield_t_ha": 1.6,
        "soil_affinity": {
            "Gangetic Silty Loam": 93,
            "Sandy Loam": 88,
            "Alluvial Clay Loam": 85,
            "Deltaic Silty Clay": 66,
        },
        "season_affinity": {"Rabi 2025-26": 91, "Boro 2025-26": 80, "Kharif 2025": 58},
        "best_practice": "Rhizobium seed inoculation + rice-fallow relay cropping fixes 35–45 kg N/ha and thrives in water-scarce Tail Reaches.",
    },
    "Vegetables": {
        "opt_temp_min": 17.0,
        "opt_temp_max": 29.0,
        "ideal_rain_8day_mm": 20.0,
        "water_need_mm_season": 480,
        "expected_yield_t_ha": 18.5,
        "soil_affinity": {
            "Deltaic Silty Clay": 86,
            "Alluvial Clay Loam": 94,
            "Gangetic Silty Loam": 92,
            "Sandy Loam": 82,
        },
        "season_affinity": {"Rabi 2025-26": 93, "Boro 2025-26": 84, "Kharif 2025": 76},
        "best_practice": "Raised beds with plastic/straw mulch and micro-drip fertigation stabilize root moisture and boost marketable yield 22%.",
    },
}


def _score_temperature(temp_mean_c: float, opt_min: float, opt_max: float) -> float:
    if opt_min <= temp_mean_c <= opt_max:
        center = 0.5 * (opt_min + opt_max)
        half = max(1.0, 0.5 * (opt_max - opt_min))
        return round(100.0 - 8.0 * abs(temp_mean_c - center) / half, 1)
    dist = opt_min - temp_mean_c if temp_mean_c < opt_min else temp_mean_c - opt_max
    return round(max(18.0, 92.0 - dist * 7.5), 1)


def _score_water(
    mean_rain_8d: float,
    ideal_rain_8d: float,
    canal_reach: str,
    crop_name: str,
) -> float:
    reach_bonus = {"Head Reach": 12.0, "Middle Reach": 4.0, "Tail Reach": -10.0}.get(
        canal_reach, 0.0
    )
    if crop_name in ("Mustard", "Pulses") and canal_reach == "Tail Reach":
        # Drought-tolerant low-water crops gain relative advantage at Tail Reach
        reach_bonus = 10.0
    diff = abs(mean_rain_8d - ideal_rain_8d)
    base = 92.0 - min(48.0, diff * 1.4) + reach_bonus
    return round(max(25.0, min(99.0, base)), 1)


def _suitability_grade(score: float) -> str:
    if score >= 82.0:
        return "Optimal"
    if score >= 68.0:
        return "Good"
    if score >= 52.0:
        return "Moderate"
    return "Low"


def _score_crops_for_conditions(
    season: str,
    temp_mean_c: float,
    mean_rain_8d: float,
    soil_type: str,
    canal_reach: str = "Middle Reach",
) -> List[Dict[str, Any]]:
    ranked: List[Dict[str, Any]] = []
    for crop_name in CROP_CONFIGS:
        prof = CROP_AGRONOMY_PROFILES[crop_name]
        t_score = _score_temperature(temp_mean_c, prof["opt_temp_min"], prof["opt_temp_max"])
        s_score = float(prof["soil_affinity"].get(soil_type, 75))
        w_score = _score_water(mean_rain_8d, prof["ideal_rain_8day_mm"], canal_reach, crop_name)
        seas_score = float(prof["season_affinity"].get(season, 75))

        overall = round(0.32 * t_score + 0.28 * s_score + 0.22 * w_score + 0.18 * seas_score, 1)

        if t_score >= 85 and s_score >= 85:
            why = (
                f"Temperature ({temp_mean_c:.1f}°C) sits inside {crop_name}'s {prof['opt_temp_min']:.0f}–{prof['opt_temp_max']:.0f}°C "
                f"sweet spot and {soil_type} provides strong root-zone support."
            )
        elif s_score < 65:
            why = (
                f"{soil_type} texture limits ideal drainage/retention for {crop_name} despite {temp_mean_c:.1f}°C thermal conditions."
            )
        elif t_score < 65:
            why = (
                f"Mean temperature ({temp_mean_c:.1f}°C) diverges from {crop_name}'s optimal {prof['opt_temp_min']:.0f}–{prof['opt_temp_max']:.0f}°C window."
            )
        else:
            why = (
                f"Balanced fit for {season} ({temp_mean_c:.1f}°C) in {soil_type} under {canal_reach} moisture dynamics."
            )

        ranked.append(
            {
                "crop_type": crop_name,
                "suitability_score": overall,
                "suitability_grade": _suitability_grade(overall),
                "temp_match_score": t_score,
                "soil_match_score": round(s_score, 1),
                "water_match_score": w_score,
                "season_match_score": round(seas_score, 1),
                "optimal_temp_range_c": f"{prof['opt_temp_min']:.0f}–{prof['opt_temp_max']:.0f}°C",
                "expected_yield_t_ha": prof["expected_yield_t_ha"],
                "water_requirement_mm": prof["water_need_mm_season"],
                "why_it_fits": why,
                "improvement_action": prof["best_practice"],
            }
        )

    ranked.sort(key=lambda x: x["suitability_score"], reverse=True)
    return ranked


def _build_weather_profile(
    region_id: str,
    season: str,
    weather_series: List[Dict[str, Any]],
    temp_offset_c: float = 0.0,
    rain_multiplier: float = 1.0,
) -> Dict[str, Any]:
    reg_clim = REGION_CLIMATE_BASELINES.get(region_id, REGION_CLIMATE_BASELINES["bardhaman_dvc"])
    base = reg_clim.get(season, reg_clim["Rabi 2025-26"])

    temp_min = round(base["temp_min_c"] + temp_offset_c, 1)
    temp_max = round(base["temp_max_c"] + temp_offset_c, 1)
    temp_mean = round(base["temp_mean_c"] + temp_offset_c, 1)

    total_rain = round(
        sum(float(w["chirps_rainfall_mm"]) for w in weather_series) * rain_multiplier, 1
    )
    mean_rain_8d = round(total_rain / max(1, len(weather_series)), 1)
    mean_et0 = round(
        (sum(float(w["era5_et0_mm"]) for w in weather_series) / max(1, len(weather_series)))
        * max(0.75, 1.0 + temp_offset_c * 0.03),
        1,
    )
    mean_cloud = round(
        sum(float(w["regional_cloud_pct"]) for w in weather_series) / max(1, len(weather_series)),
        1,
    )

    humidity = round(
        max(32.0, min(95.0, base["humidity_pct"] + (rain_multiplier - 1.0) * 10.0 - temp_offset_c * 1.4)),
        1,
    )

    # Enrich 16-epoch series with temperature curve for 3D timeline scrubbing / charts
    n = max(1, len(weather_series))
    enriched_epochs = []
    for i, w in enumerate(weather_series):
        progress = i / max(1, n - 1)
        if "Rabi" in season:
            # Cool dip mid-season, warming at harvest
            wave = -2.2 * math.sin(progress * math.pi) + 2.8 * progress
        elif "Boro" in season:
            # Steady spring warming
            wave = -3.0 + 7.2 * progress
        else:
            # Kharif slight mid-monsoon cooling under clouds
            wave = -1.2 * math.sin(progress * math.pi)

        ep_mean = round(temp_mean + wave, 1)
        ep_min = round(temp_min + wave * 0.85, 1)
        ep_max = round(temp_max + wave * 1.05, 1)
        enriched_epochs.append(
            {
                "epoch_index": w["epoch_index"],
                "date": w["date"],
                "epoch_label": w["epoch_label"],
                "temp_mean_c": ep_mean,
                "temp_min_c": ep_min,
                "temp_max_c": ep_max,
                "rainfall_mm": round(float(w["chirps_rainfall_mm"]) * rain_multiplier, 1),
                "et0_mm": round(float(w["era5_et0_mm"]) * max(0.75, 1.0 + temp_offset_c * 0.03), 1),
                "cloud_cover_pct": w["regional_cloud_pct"],
            }
        )

    return {
        "weather_regime": base["weather_regime"],
        "climate_summary": base["climate_summary"],
        "temp_min_c": temp_min,
        "temp_max_c": temp_max,
        "temp_mean_c": temp_mean,
        "humidity_pct": humidity,
        "wind_kmh": base["wind_kmh"],
        "solar_mj": base["solar_mj"],
        "total_rainfall_mm": total_rain,
        "mean_rainfall_8day_mm": mean_rain_8d,
        "mean_et0_8day_mm": mean_et0,
        "mean_cloud_cover_pct": mean_cloud,
        "epochs": enriched_epochs,
    }


def _polygon_centroid(geometry: Dict[str, Any]) -> tuple[float, float]:
    coords = geometry.get("coordinates", [[]])[0]
    if not coords:
        return (0.0, 0.0)
    lons = [pt[0] for pt in coords]
    lats = [pt[1] for pt in coords]
    return (sum(lons) / len(lons), sum(lats) / len(lats))


def _build_recommendations(
    region_name: str,
    soil_type: str,
    weather: Dict[str, Any],
    top_crop: Dict[str, Any],
    fields: List[Dict[str, Any]],
) -> List[Dict[str, str]]:
    severe_count = sum(1 for f in fields if f["stress_category"] in ("Severe Stress", "Moderate Stress"))
    tail_deficit = [f["water_deficit_mm"] for f in fields if f["canal_reach"] == "Tail Reach"]
    avg_tail_def = sum(tail_deficit) / max(1, len(tail_deficit))

    recs: List[Dict[str, str]] = [
        {
            "category": "Best Crop Choice",
            "title": f"Prioritize {top_crop['crop_type']} ({top_crop['suitability_score']:.0f}% fit)",
            "impact": f"Up to {top_crop['expected_yield_t_ha']} t/ha potential",
            "detail": top_crop["why_it_fits"],
        },
        {
            "category": "Soil Improvement",
            "title": (
                "Apply organic compost + gypsum/lime buffering"
                if "Clay" in soil_type
                else "Mulch & enrich organic carbon (FYM / green manure)"
            ),
            "impact": "+10–15% available moisture retention",
            "detail": (
                f"{soil_type} responds strongly to 10–12 t/ha compost and conservation tillage, "
                f"raising infiltration and cutting surface evaporation under {weather['temp_max_c']}°C peaks."
            ),
        },
        {
            "category": "Irrigation Optimization",
            "title": (
                "Rebalance Tail Reach turns & adopt AWD / micro-irrigation"
                if avg_tail_def > 10.0
                else "Maintain stage-triggered canal scheduling"
            ),
            "impact": f"{severe_count} stressed plots mitigated · ~22% water saved",
            "detail": (
                f"Tail Reach parcels in {region_name} average {avg_tail_def:.1f} mm 8-day deficit. "
                "Shifting tail plots to low-water Mustard/Pulses or drip-mulched Vegetables prevents crop stress."
            ),
        },
        {
            "category": "Weather & Thermal Resilience",
            "title": (
                "Heat-stress night irrigation & mulching"
                if weather["temp_max_c"] >= 31.0
                else "Sub-surface drainage & fungal scouting"
                if weather["humidity_pct"] >= 80.0
                else "Synchronize sowing with cool-window peak"
            ),
            "impact": "Protects flowering & grain-filling stages",
            "detail": top_crop["improvement_action"],
        },
    ]
    return recs


def build_agro_3d_insights(
    pipeline_result: Dict[str, Any],
    temp_offset_c: float = 0.0,
    rain_multiplier: float = 1.0,
    soil_override: Optional[str] = None,
) -> Dict[str, Any]:
    """Assemble full 3D digital twin payload from pipeline state + agro-climatic models."""
    region_meta = pipeline_result["region"]
    region_id = region_meta["id"]
    season = pipeline_result["season"]
    active_soil_name = (
        soil_override
        if soil_override and soil_override in SOIL_PROFILES
        else region_meta["soil_type"]
    )
    soil_profile = SOIL_PROFILES.get(active_soil_name, SOIL_PROFILES["Alluvial Clay Loam"])

    weather = _build_weather_profile(
        region_id=region_id,
        season=season,
        weather_series=pipeline_result["weather_series"],
        temp_offset_c=temp_offset_c,
        rain_multiplier=rain_multiplier,
    )

    # Regional overall crop suitability (Middle Reach representative)
    crop_suitability = _score_crops_for_conditions(
        season=season,
        temp_mean_c=weather["temp_mean_c"],
        mean_rain_8d=weather["mean_rainfall_8day_mm"],
        soil_type=active_soil_name,
        canal_reach="Middle Reach",
    )
    top_crop = crop_suitability[0]

    # Pre-compute reach-specific crop rankings so each 3D parcel knows best crop for its reach
    reach_rankings = {
        reach: _score_crops_for_conditions(
            season=season,
            temp_mean_c=weather["temp_mean_c"],
            mean_rain_8d=weather["mean_rainfall_8day_mm"],
            soil_type=active_soil_name,
            canal_reach=reach,
        )
        for reach in ("Head Reach", "Middle Reach", "Tail Reach")
    }

    # Normalize field coordinates into a 3D world space centered at (0, 0)
    raw_by_id = {rf["field_id"]: rf for rf in pipeline_result["raw_fields"]}
    centroids = {
        fid: _polygon_centroid(rf["geometry"]) for fid, rf in raw_by_id.items()
    }
    if centroids:
        lons = [c[0] for c in centroids.values()]
        lats = [c[1] for c in centroids.values()]
        min_lon, max_lon = min(lons), max(lons)
        min_lat, max_lat = min(lats), max(lats)
    else:
        min_lon, max_lon, min_lat, max_lat = 0.0, 1.0, 0.0, 1.0

    lon_span = max(1e-5, max_lon - min_lon)
    lat_span = max(1e-5, max_lat - min_lat)

    parcels_3d: List[Dict[str, Any]] = []
    for f in pipeline_result["fields"]:
        fid = f["field_id"]
        lon, lat = centroids.get(fid, (region_meta["center_lon"], region_meta["center_lat"]))
        # World space X in [-18, 18], Z in [-11, 11]
        norm_x = ((lon - min_lon) / lon_span - 0.5) * 34.0
        norm_z = -((lat - min_lat) / lat_span - 0.5) * 21.0

        # Gentle slope from Head Reach (west, higher elevation) down to Tail Reach (east)
        reach = f["canal_reach"]
        reach_elev = {"Head Reach": 1.35, "Middle Reach": 0.78, "Tail Reach": 0.35}.get(reach, 0.7)
        elevation_m = round(reach_elev + 0.15 * math.sin(norm_x * 0.25 + norm_z * 0.35), 2)

        # Microclimate temperature adjustment across elevation/canopy moisture
        local_temp_c = round(
            weather["temp_mean_c"] + (0.45 if reach == "Tail Reach" else -0.25 if reach == "Head Reach" else 0.0),
            1,
        )

        rankings_for_reach = reach_rankings.get(reach, crop_suitability)
        best_for_parcel = rankings_for_reach[0]
        current_crop_score = next(
            (r["suitability_score"] for r in rankings_for_reach if r["crop_type"] == f["predicted_crop"]),
            70.0,
        )
        suitability_gain = round(best_for_parcel["suitability_score"] - current_crop_score, 1)

        if f["stress_category"] == "Severe Stress":
            parcel_action = (
                f"Urgent {f['recommended_irrigation_mm']:.0f} mm irrigation + mulch; consider "
                f"{best_for_parcel['crop_type']} next cycle."
            )
        elif suitability_gain >= 8.0 and best_for_parcel["crop_type"] != f["predicted_crop"]:
            parcel_action = (
                f"Switch next rotation to {best_for_parcel['crop_type']} (+{suitability_gain:.0f}% "
                f"suitability for {active_soil_name} at {local_temp_c:.1f}°C)."
            )
        else:
            parcel_action = best_for_parcel["improvement_action"]

        parcels_3d.append(
            {
                "field_id": fid,
                "canal_reach": reach,
                "area_ha": f["area_ha"],
                "x": round(norm_x, 2),
                "z": round(norm_z, 2),
                "elevation_y": elevation_m,
                "current_crop": f["predicted_crop"],
                "growth_stage": f["growth_stage"],
                "ndvi": f["ndvi"],
                "ndwi": f["ndwi"],
                "stress_category": f["stress_category"],
                "stress_color": f["stress_color"],
                "water_deficit_mm": f["water_deficit_mm"],
                "soil_water_available_mm": f["soil_water_available_mm"],
                "recommended_irrigation_mm": f["recommended_irrigation_mm"],
                "local_temp_c": local_temp_c,
                "soil_type": active_soil_name,
                "current_crop_suitability": current_crop_score,
                "best_crop": best_for_parcel["crop_type"],
                "best_crop_score": best_for_parcel["suitability_score"],
                "suitability_gain": suitability_gain,
                "what_will_be_better": parcel_action,
            }
        )

    # Side-by-side comparison across all 3 places so users can immediately see
    # "in which place which weather/temperature, soil, and crop is better"
    all_places_summary: List[Dict[str, Any]] = []
    for rid, rcfg in PILOT_REGIONS.items():
        r_clim = REGION_CLIMATE_BASELINES[rid].get(season, REGION_CLIMATE_BASELINES[rid]["Rabi 2025-26"])
        r_mean_temp = round(r_clim["temp_mean_c"] + temp_offset_c, 1)
        r_rain = 24.0 * rain_multiplier if "Kharif" in season else 5.5 * rain_multiplier
        r_crops = _score_crops_for_conditions(
            season=season,
            temp_mean_c=r_mean_temp,
            mean_rain_8d=r_rain,
            soil_type=rcfg.soil_type,
            canal_reach="Middle Reach",
        )
        all_places_summary.append(
            {
                "region_id": rid,
                "name": rcfg.name,
                "district": rcfg.district,
                "soil_type": rcfg.soil_type,
                "weather_regime": r_clim["weather_regime"],
                "temp_range_c": f"{r_clim['temp_min_c'] + temp_offset_c:.1f}–{r_clim['temp_max_c'] + temp_offset_c:.1f}°C",
                "temp_mean_c": r_mean_temp,
                "humidity_pct": r_clim["humidity_pct"],
                "best_crop": r_crops[0]["crop_type"],
                "best_crop_score": r_crops[0]["suitability_score"],
                "runner_up_crop": r_crops[1]["crop_type"],
                "runner_up_score": r_crops[1]["suitability_score"],
                "key_advantage": SOIL_PROFILES[rcfg.soil_type]["characteristics"],
            }
        )

    recommendations = _build_recommendations(
        region_name=region_meta["name"],
        soil_type=active_soil_name,
        weather=weather,
        top_crop=top_crop,
        fields=pipeline_result["fields"],
    )

    return {
        "status": pipeline_result["status"],
        "region": region_meta,
        "season": season,
        "simulation": {
            "temp_offset_c": temp_offset_c,
            "rain_multiplier": rain_multiplier,
            "soil_override": soil_override,
        },
        "weather": weather,
        "soil": soil_profile,
        "available_soils": list(SOIL_PROFILES.keys()),
        "crop_suitability": crop_suitability,
        "best_overall_crop": top_crop,
        "what_will_be_better": recommendations,
        "all_places_summary": all_places_summary,
        "parcels_3d": parcels_3d,
    }
