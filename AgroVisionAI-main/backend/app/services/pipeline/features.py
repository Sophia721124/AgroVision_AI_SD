"""Stage 5: Multi-Temporal Optical & Microwave SAR Feature Extraction."""

from __future__ import annotations

from typing import Any, Dict, List
import numpy as np


def _safe_ndvi(nir: float, red: float) -> float:
    denom = nir + red
    return float(np.clip((nir - red) / denom, -0.2, 0.95)) if denom > 1e-6 else 0.0


def _safe_evi(nir: float, red: float, blue: float) -> float:
    denom = nir + 6.0 * red - 7.5 * blue + 1.0
    if abs(denom) < 1e-6:
        return 0.0
    return float(np.clip(2.5 * (nir - red) / denom, -0.2, 0.95))


def _safe_ndwi(nir: float, swir1: float) -> float:
    denom = nir + swir1
    return float(np.clip((nir - swir1) / denom, -0.5, 0.7)) if denom > 1e-6 else 0.0


def extract_features(composited_dataset: Dict[str, Any]) -> Dict[str, Any]:
    """Compute per-epoch spectral/SAR indices and seasonal summary features per field."""
    enriched_fields: List[Dict[str, Any]] = []

    for field in composited_dataset["fields"]:
        epochs_feat: List[Dict[str, Any]] = []
        ndvi_hist_list: List[float] = []
        ndvi_series: List[float] = []
        evi_series: List[float] = []
        ndwi_series: List[float] = []
        vv_series: List[float] = []
        vh_series: List[float] = []
        ratio_series: List[float] = []

        for ep in field["epochs"]:
            ndvi = _safe_ndvi(ep["b8_comp"], ep["b4_comp"])
            evi = _safe_evi(ep["b8_comp"], ep["b4_comp"], ep["b2_comp"])
            ndwi = _safe_ndwi(ep["b8_comp"], ep["b11_comp"])

            vv_db = ep["vv_filtered_db"]
            vh_db = ep["vh_filtered_db"]
            # Linear ratio VH/VV from dB: 10^((VH - VV)/10)
            vh_vv_ratio = float(np.clip(10.0 ** ((vh_db - vv_db) / 10.0), 0.1, 0.65))

            ndvi_hist_list.append(ndvi)
            ndvi_series.append(ndvi)
            evi_series.append(evi)
            ndwi_series.append(ndwi)
            vv_series.append(vv_db)
            vh_series.append(vh_db)
            ratio_series.append(vh_vv_ratio)

            ep_out = dict(ep)
            ep_out["ndvi"] = round(ndvi, 4)
            ep_out["evi"] = round(evi, 4)
            ep_out["ndwi"] = round(ndwi, 4)
            ep_out["vh_vv_ratio"] = round(vh_vv_ratio, 4)
            epochs_feat.append(ep_out)

        # Compute VCI per epoch using seasonal min/max bounds across field trajectory
        ndvi_min = max(0.10, min(ndvi_series) - 0.04)
        ndvi_max = min(0.90, max(max(ndvi_series), 0.65) + 0.05)
        for ep_out in epochs_feat:
            vci = 100.0 * (ep_out["ndvi"] - ndvi_min) / max(0.15, ndvi_max - ndvi_min)
            ep_out["vci"] = round(float(np.clip(vci, 5.0, 100.0)), 1)
            ep_out["ndvi_anomaly"] = round(ep_out["ndvi"] - ep_out["hist_ndvi_ref"], 4)
            ep_out["evi_anomaly"] = round((ep_out["ndvi"] - ep_out["hist_ndvi_ref"]) * 0.85, 4)

        # Temporal feature vector for ML crop classification
        peak_idx = int(np.argmax(ndvi_series))
        half_n = max(1, len(ndvi_series) // 2)
        early_ndvi_mean = float(np.mean(ndvi_series[:half_n]))
        late_ndvi_mean = float(np.mean(ndvi_series[half_n:]))
        sar_temporal_delta = round(vv_series[-1] - vv_series[max(0, len(vv_series) - 3)], 3)

        ml_features = {
            "ndvi_max": round(float(np.max(ndvi_series)), 4),
            "ndvi_mean": round(float(np.mean(ndvi_series)), 4),
            "ndvi_std": round(float(np.std(ndvi_series)), 4),
            "ndvi_amp": round(float(np.max(ndvi_series) - np.min(ndvi_series)), 4),
            "evi_max": round(float(np.max(evi_series)), 4),
            "evi_mean": round(float(np.mean(evi_series)), 4),
            "ndwi_mean": round(float(np.mean(ndwi_series)), 4),
            "ndwi_max": round(float(np.max(ndwi_series)), 4),
            "vv_mean_db": round(float(np.mean(vv_series)), 3),
            "vh_mean_db": round(float(np.mean(vh_series)), 3),
            "vh_vv_ratio_mean": round(float(np.mean(ratio_series)), 4),
            "vh_vv_ratio_max": round(float(np.max(ratio_series)), 4),
            "peak_epoch_norm": round(peak_idx / max(1, len(ndvi_series) - 1), 3),
            "early_to_late_ndvi_diff": round(late_ndvi_mean - early_ndvi_mean, 4),
        }

        new_field = dict(field)
        new_field["epochs"] = epochs_feat
        new_field["ml_features"] = ml_features
        new_field["sar_temporal_delta_db"] = sar_temporal_delta
        enriched_fields.append(new_field)

    out = dict(composited_dataset)
    out["fields"] = enriched_fields
    return out
