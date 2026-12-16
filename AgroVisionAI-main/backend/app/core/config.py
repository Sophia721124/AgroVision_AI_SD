"""Application configuration, pilot regions, crop parameters, and GEE availability detection."""

from __future__ import annotations

import os
from dataclasses import dataclass
from typing import Dict, List, Optional
from dotenv import load_dotenv

load_dotenv()


@dataclass(frozen=True)
class RegionConfig:
    id: str
    name: str
    district: str
    state: str
    canal_command: str
    center_lat: float
    center_lon: float
    zoom: int
    total_command_area_ha: float
    soil_type: str
    field_capacity_mm: float
    wilting_point_mm: float
    description: str


@dataclass(frozen=True)
class CropConfig:
    name: str
    kc_stages: Dict[str, float]
    stage_duration_days: Dict[str, int]
    peak_ndvi: float
    optimal_ndwi: float
    optimal_vh_vv_ratio: float
    root_depth_m: float
    depletion_fraction: float


PILOT_REGIONS: Dict[str, RegionConfig] = {
    "bardhaman_dvc": RegionConfig(
        id="bardhaman_dvc",
        name="Bardhaman — Damodar Valley Command",
        district="Purba Bardhaman",
        state="West Bengal, India",
        canal_command="DVC Left Bank Main Canal (LBMC)",
        center_lat=23.245,
        center_lon=87.855,
        zoom=13,
        total_command_area_ha=1420.0,
        soil_type="Alluvial Clay Loam",
        field_capacity_mm=145.0,
        wilting_point_mm=58.0,
        description=(
            "Intensive paddy-mustard-potato-wheat canal command area fed by the Damodar "
            "Valley Corporation Left Bank Main Canal distributaries."
        ),
    ),
    "murshidabad_mayurakshi": RegionConfig(
        id="murshidabad_mayurakshi",
        name="Murshidabad — Mayurakshi Command",
        district="Murshidabad",
        state="West Bengal, India",
        canal_command="Mayurakshi-Dwarka Canal System",
        center_lat=24.085,
        center_lon=88.248,
        zoom=13,
        total_command_area_ha=1180.0,
        soil_type="Gangetic Silty Loam",
        field_capacity_mm=138.0,
        wilting_point_mm=52.0,
        description=(
            "Multi-crop command zone dominated by Boro rice, mustard, pulses, and maize "
            "with distinct tail-end canal water deficits."
        ),
    ),
    "hooghly_lower_gangetic": RegionConfig(
        id="hooghly_lower_gangetic",
        name="Hooghly — Lower Gangetic Command",
        district="Hooghly",
        state="West Bengal, India",
        canal_command="Damodar-Eden Canal Distributary",
        center_lat=22.905,
        center_lon=88.240,
        zoom=13,
        total_command_area_ha=980.0,
        soil_type="Deltaic Silty Clay",
        field_capacity_mm=152.0,
        wilting_point_mm=62.0,
        description=(
            "High-value vegetable, rice, and oilseed belt in the Lower Gangetic plain "
            "requiring stage-sensitive moisture monitoring."
        ),
    ),
}

CROP_CONFIGS: Dict[str, CropConfig] = {
    "Rice/Paddy": CropConfig(
        name="Rice/Paddy",
        kc_stages={
            "Sowing/Emergence": 1.05,
            "Vegetative Growth": 1.15,
            "Reproductive/Flowering": 1.22,
            "Maturity": 0.90,
            "Harvest": 0.65,
        },
        stage_duration_days={
            "Sowing/Emergence": 20,
            "Vegetative Growth": 35,
            "Reproductive/Flowering": 32,
            "Maturity": 25,
            "Harvest": 12,
        },
        peak_ndvi=0.82,
        optimal_ndwi=0.34,
        optimal_vh_vv_ratio=0.36,
        root_depth_m=0.55,
        depletion_fraction=0.25,
    ),
    "Wheat": CropConfig(
        name="Wheat",
        kc_stages={
            "Sowing/Emergence": 0.45,
            "Vegetative Growth": 0.85,
            "Reproductive/Flowering": 1.15,
            "Maturity": 0.72,
            "Harvest": 0.35,
        },
        stage_duration_days={
            "Sowing/Emergence": 18,
            "Vegetative Growth": 32,
            "Reproductive/Flowering": 34,
            "Maturity": 24,
            "Harvest": 12,
        },
        peak_ndvi=0.76,
        optimal_ndwi=0.24,
        optimal_vh_vv_ratio=0.31,
        root_depth_m=1.0,
        depletion_fraction=0.50,
    ),
    "Maize": CropConfig(
        name="Maize",
        kc_stages={
            "Sowing/Emergence": 0.42,
            "Vegetative Growth": 0.88,
            "Reproductive/Flowering": 1.18,
            "Maturity": 0.78,
            "Harvest": 0.48,
        },
        stage_duration_days={
            "Sowing/Emergence": 16,
            "Vegetative Growth": 30,
            "Reproductive/Flowering": 30,
            "Maturity": 22,
            "Harvest": 10,
        },
        peak_ndvi=0.79,
        optimal_ndwi=0.26,
        optimal_vh_vv_ratio=0.34,
        root_depth_m=1.1,
        depletion_fraction=0.50,
    ),
    "Mustard": CropConfig(
        name="Mustard",
        kc_stages={
            "Sowing/Emergence": 0.40,
            "Vegetative Growth": 0.80,
            "Reproductive/Flowering": 1.08,
            "Maturity": 0.65,
            "Harvest": 0.32,
        },
        stage_duration_days={
            "Sowing/Emergence": 15,
            "Vegetative Growth": 28,
            "Reproductive/Flowering": 28,
            "Maturity": 22,
            "Harvest": 10,
        },
        peak_ndvi=0.72,
        optimal_ndwi=0.20,
        optimal_vh_vv_ratio=0.29,
        root_depth_m=0.9,
        depletion_fraction=0.45,
    ),
    "Pulses": CropConfig(
        name="Pulses",
        kc_stages={
            "Sowing/Emergence": 0.40,
            "Vegetative Growth": 0.78,
            "Reproductive/Flowering": 1.04,
            "Maturity": 0.60,
            "Harvest": 0.30,
        },
        stage_duration_days={
            "Sowing/Emergence": 14,
            "Vegetative Growth": 26,
            "Reproductive/Flowering": 26,
            "Maturity": 20,
            "Harvest": 10,
        },
        peak_ndvi=0.68,
        optimal_ndwi=0.18,
        optimal_vh_vv_ratio=0.28,
        root_depth_m=0.8,
        depletion_fraction=0.45,
    ),
    "Vegetables": CropConfig(
        name="Vegetables",
        kc_stages={
            "Sowing/Emergence": 0.52,
            "Vegetative Growth": 0.88,
            "Reproductive/Flowering": 1.06,
            "Maturity": 0.85,
            "Harvest": 0.72,
        },
        stage_duration_days={
            "Sowing/Emergence": 14,
            "Vegetative Growth": 24,
            "Reproductive/Flowering": 25,
            "Maturity": 20,
            "Harvest": 12,
        },
        peak_ndvi=0.74,
        optimal_ndwi=0.28,
        optimal_vh_vv_ratio=0.32,
        root_depth_m=0.6,
        depletion_fraction=0.35,
    ),
}

SEASONS = ["Rabi 2025-26", "Kharif 2025", "Boro 2025-26"]

SATELLITE_SOURCES = [
    "Multi-Source Fusion (Sentinel-2 + Sentinel-1 SAR + CHIRPS + ERA5-Land)",
    "Sentinel-2 Optical (MSI 10m)",
    "Sentinel-1 Microwave SAR (C-Band VV/VH)",
    "Landsat 8/9 + MODIS Phenology",
]

DEFAULT_STRESS_THRESHOLDS = {
    "mild_ndvi_anomaly": -0.06,
    "moderate_ndvi_anomaly": -0.14,
    "severe_ndvi_anomaly": -0.24,
    "mild_ndwi_min": 0.14,
    "moderate_ndwi_min": 0.05,
    "severe_ndwi_min": -0.03,
    "sar_vh_vv_drop_threshold": -0.045,
}


class Settings:
    """Runtime settings parsed from environment variables."""

    def __init__(self) -> None:
        self.app_env: str = os.getenv("APP_ENV", "development")
        self.api_host: str = os.getenv("API_HOST", "0.0.0.0")
        self.api_port: int = int(os.getenv("API_PORT", "8000"))
        raw_origins = os.getenv(
            "CORS_ORIGINS",
            "http://localhost:5173,http://127.0.0.1:5173",
        )
        self.cors_origins: List[str] = [
            o.strip() for o in raw_origins.split(",") if o.strip()
        ]
        self.default_data_mode: str = os.getenv("DEFAULT_DATA_MODE", "demo").lower()
        self.gee_service_account: Optional[str] = os.getenv("GEE_SERVICE_ACCOUNT") or None
        self.gee_private_key_json: Optional[str] = os.getenv("GEE_PRIVATE_KEY_JSON") or None
        self.gee_project_id: Optional[str] = os.getenv("GEE_PROJECT_ID") or None
        self.openweather_api_key: Optional[str] = os.getenv("OPENWEATHER_API_KEY") or None
        self.copernicus_client_id: Optional[str] = os.getenv("COPERNICUS_CLIENT_ID") or None
        self.copernicus_client_secret: Optional[str] = os.getenv("COPERNICUS_CLIENT_SECRET") or None

    def is_gee_configured(self) -> bool:
        """Check whether valid GEE credentials exist in environment."""
        return bool(
            self.gee_project_id
            and (self.gee_service_account or self.gee_private_key_json)
        )


settings = Settings()
