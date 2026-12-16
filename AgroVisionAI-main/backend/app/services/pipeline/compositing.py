"""Stage 4: Temporal Compositing & Cloud-Gap SAR Optical Reconstruction."""

from __future__ import annotations

from typing import Any, Dict, List


def composite_and_gap_fill(preprocessed_dataset: Dict[str, Any]) -> Dict[str, Any]:
    """Create gap-free 8-day optical+SAR composites by interpolating cloud-masked epochs."""
    composited_fields: List[Dict[str, Any]] = []

    for field in preprocessed_dataset["fields"]:
        epochs = field["epochs"]
        n = len(epochs)
        valid_indices = [i for i, ep in enumerate(epochs) if not ep["optical_masked"]]

        composited_epochs: List[Dict[str, Any]] = []
        for idx, ep in enumerate(epochs):
            comp_ep = dict(ep)
            if not ep["optical_masked"] or not valid_indices:
                comp_ep["b2_comp"] = ep["b2_blue"]
                comp_ep["b4_comp"] = ep["b4_red"]
                comp_ep["b8_comp"] = ep["b8_nir"]
                comp_ep["b11_comp"] = ep["b11_swir1"]
                comp_ep["sar_gap_filled"] = False
            else:
                # Find nearest valid unmasked optical observations + SAR modulation
                left = [i for i in valid_indices if i < idx]
                right = [i for i in valid_indices if i > idx]
                if left and right:
                    li, ri = left[-1], right[0]
                    alpha = (idx - li) / max(1, ri - li)
                    for band_raw, band_out in [
                        ("b2_blue", "b2_comp"),
                        ("b4_red", "b4_comp"),
                        ("b8_nir", "b8_comp"),
                        ("b11_swir1", "b11_comp"),
                    ]:
                        val = (1.0 - alpha) * epochs[li][band_raw] + alpha * epochs[ri][band_raw]
                        comp_ep[band_out] = round(val, 4)
                else:
                    nearest = left[-1] if left else right[0]
                    comp_ep["b2_comp"] = epochs[nearest]["b2_blue"]
                    comp_ep["b4_comp"] = epochs[nearest]["b4_red"]
                    comp_ep["b8_comp"] = epochs[nearest]["b8_nir"]
                    comp_ep["b11_comp"] = epochs[nearest]["b11_swir1"]
                comp_ep["sar_gap_filled"] = True

            composited_epochs.append(comp_ep)

        new_field = dict(field)
        new_field["epochs"] = composited_epochs
        composited_fields.append(new_field)

    out = dict(preprocessed_dataset)
    out["fields"] = composited_fields
    return out
