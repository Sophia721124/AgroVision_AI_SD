"""Stages 2 & 3: Optical Cloud Masking and SAR Speckle Filtering."""

from __future__ import annotations

from typing import Any, Dict, List


def preprocess_observations(raw_dataset: Dict[str, Any]) -> Dict[str, Any]:
    """Apply QA60/SCL optical cloud masking and 1D temporal Lee-style SAR speckle filtering."""
    processed_fields: List[Dict[str, Any]] = []

    for field in raw_dataset["fields"]:
        epochs = field["epochs"]
        n = len(epochs)
        vv_vals = [e["vv_raw_db"] for e in epochs]
        vh_vals = [e["vh_raw_db"] for e in epochs]

        cleaned_epochs: List[Dict[str, Any]] = []
        for idx, ep in enumerate(epochs):
            # Temporal Lee-style weighted 3-epoch speckle filter for SAR dB
            window_indices = [i for i in (idx - 1, idx, idx + 1) if 0 <= i < n]
            weights = [0.25 if i != idx else 0.50 for i in window_indices]
            w_sum = sum(weights)
            vv_filtered = sum(vv_vals[i] * w for i, w in zip(window_indices, weights)) / w_sum
            vh_filtered = sum(vh_vals[i] * w for i, w in zip(window_indices, weights)) / w_sum

            # Cloud masking: mark optical bands masked if cloud_cover_pct >= 55%
            optical_masked = ep["cloud_cover_pct"] >= 55.0

            cleaned_ep = dict(ep)
            cleaned_ep["optical_masked"] = optical_masked
            cleaned_ep["vv_filtered_db"] = round(vv_filtered, 3)
            cleaned_ep["vh_filtered_db"] = round(vh_filtered, 3)
            cleaned_epochs.append(cleaned_ep)

        new_field = dict(field)
        new_field["epochs"] = cleaned_epochs
        processed_fields.append(new_field)

    out = dict(raw_dataset)
    out["fields"] = processed_fields
    return out
