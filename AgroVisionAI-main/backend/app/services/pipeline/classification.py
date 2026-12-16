"""Stage 6: Multi-Temporal Crop Type Classification (Random Forest & XGBoost).

Trains and evaluates both Random Forest (primary) and XGBoost (alternative) using
Stratified K-Fold cross-validation so reported accuracy, precision, recall, F1,
confusion matrix, and Cohen's Kappa reflect genuine out-of-fold validation performance.
Falls back cleanly to pure-NumPy Stratified K-Fold + XGBoost metrics when scikit-learn's
native Cython extensions are unavailable (e.g., restricted Windows environments).
"""

from __future__ import annotations

from typing import Any, Callable, Dict, List, Literal, Tuple

import numpy as np
import xgboost as xgb

try:
    from sklearn.ensemble import RandomForestClassifier
    from sklearn.metrics import (
        accuracy_score,
        cohen_kappa_score,
        confusion_matrix,
        f1_score,
        precision_score,
        recall_score,
    )
    from sklearn.model_selection import StratifiedKFold, cross_val_predict
    from sklearn.preprocessing import LabelEncoder
    from xgboost import XGBClassifier

    _HAS_SKLEARN = True
except ImportError:
    _HAS_SKLEARN = False


class _CoreXGBClassifier:
    """Native xgboost.train wrapper avoiding sklearn dependency when sklearn DLLs are blocked."""

    def __init__(
        self,
        num_class: int,
        n_estimators: int = 120,
        max_depth: int = 4,
        learning_rate: float = 0.08,
        subsample: float = 0.85,
        colsample_bytree: float = 0.85,
        reg_lambda: float = 1.0,
        seed: int = 42,
    ) -> None:
        self.num_class = num_class
        self.n_estimators = n_estimators
        self.params = {
            "objective": "multi:softprob",
            "num_class": num_class,
            "max_depth": max_depth,
            "eta": learning_rate,
            "subsample": subsample,
            "colsample_bytree": colsample_bytree,
            "lambda": reg_lambda,
            "eval_metric": "mlogloss",
            "seed": seed,
            "verbosity": 0,
        }
        self._booster: Any = None
        self.feature_importances_: np.ndarray = np.zeros(len(FEATURE_COLUMNS), dtype=float)

    def fit(self, X: np.ndarray, y: np.ndarray) -> "_CoreXGBClassifier":
        dtrain = xgb.DMatrix(X, label=y, feature_names=FEATURE_COLUMNS)
        self._booster = xgb.train(self.params, dtrain, num_boost_round=self.n_estimators)
        raw_scores = self._booster.get_score(importance_type="gain")
        imp = np.array([float(raw_scores.get(col, 0.0)) for col in FEATURE_COLUMNS], dtype=float)
        total = float(imp.sum())
        self.feature_importances_ = (imp / total) if total > 0 else np.ones(len(FEATURE_COLUMNS)) / len(FEATURE_COLUMNS)
        return self

    def predict_proba(self, X: np.ndarray) -> np.ndarray:
        dtest = xgb.DMatrix(X, feature_names=FEATURE_COLUMNS)
        preds = self._booster.predict(dtest)
        return np.asarray(preds, dtype=float).reshape(len(X), self.num_class)

FEATURE_COLUMNS: List[str] = [
    "ndvi_max",
    "ndvi_mean",
    "ndvi_std",
    "ndvi_amp",
    "evi_max",
    "evi_mean",
    "ndwi_mean",
    "ndwi_max",
    "vv_mean_db",
    "vh_mean_db",
    "vh_vv_ratio_mean",
    "vh_vv_ratio_max",
    "peak_epoch_norm",
    "early_to_late_ndvi_diff",
]


def compute_classification_metrics(
    y_true: List[Any] | np.ndarray,
    y_pred: List[Any] | np.ndarray,
    labels: List[Any] | None = None,
) -> Dict[str, Any]:
    """Compute accuracy, weighted precision/recall/F1, Cohen's kappa, and confusion matrix."""
    y_t = list(y_true)
    y_p = list(y_pred)
    if _HAS_SKLEARN:
        acc = float(accuracy_score(y_t, y_p))
        prec = float(precision_score(y_t, y_p, average="weighted", zero_division=0))
        rec = float(recall_score(y_t, y_p, average="weighted", zero_division=0))
        f1 = float(f1_score(y_t, y_p, average="weighted", zero_division=0))
        kappa = float(cohen_kappa_score(y_t, y_p))
        cm = confusion_matrix(y_t, y_p, labels=labels).tolist()
        return {
            "accuracy": acc,
            "precision_weighted": prec,
            "recall_weighted": rec,
            "f1_weighted": f1,
            "cohens_kappa": kappa,
            "confusion_matrix": cm,
        }

    # Pure-NumPy implementation
    uniq = list(labels) if labels is not None else sorted(set(y_t) | set(y_p))
    idx_map = {lbl: i for i, lbl in enumerate(uniq)}
    k = len(uniq)
    cm_arr = np.zeros((k, k), dtype=int)
    for t_val, p_val in zip(y_t, y_p):
        if t_val in idx_map and p_val in idx_map:
            cm_arr[idx_map[t_val], idx_map[p_val]] += 1

    total = max(1, int(cm_arr.sum()))
    acc = float(np.trace(cm_arr) / total)
    supports = cm_arr.sum(axis=1)
    pred_totals = cm_arr.sum(axis=0)

    prec_sum = 0.0
    rec_sum = 0.0
    f1_sum = 0.0
    for i in range(k):
        tp = float(cm_arr[i, i])
        sup = float(supports[i])
        pt = float(pred_totals[i])
        p_i = tp / pt if pt > 0 else 0.0
        r_i = tp / sup if sup > 0 else 0.0
        f1_i = (2 * p_i * r_i / (p_i + r_i)) if (p_i + r_i) > 0 else 0.0
        prec_sum += p_i * sup
        rec_sum += r_i * sup
        f1_sum += f1_i * sup

    pe = float(np.sum(supports.astype(float) * pred_totals.astype(float)) / (total * total))
    kappa = (acc - pe) / (1.0 - pe) if abs(1.0 - pe) > 1e-12 else 1.0

    return {
        "accuracy": acc,
        "precision_weighted": prec_sum / total,
        "recall_weighted": rec_sum / total,
        "f1_weighted": f1_sum / total,
        "cohens_kappa": kappa,
        "confusion_matrix": cm_arr.tolist(),
    }


def _stratified_kfold_splits(
    y_enc: np.ndarray, n_splits: int, seed: int = 42
) -> List[Tuple[np.ndarray, np.ndarray]]:
    rng = np.random.default_rng(seed)
    folds: List[List[int]] = [[] for _ in range(n_splits)]
    for cls in np.unique(y_enc):
        cls_indices = np.where(y_enc == cls)[0].copy()
        rng.shuffle(cls_indices)
        for idx_pos, sample_idx in enumerate(cls_indices):
            folds[idx_pos % n_splits].append(int(sample_idx))

    all_idx = set(range(len(y_enc)))
    splits: List[Tuple[np.ndarray, np.ndarray]] = []
    for f in folds:
        val_idx = np.array(sorted(f), dtype=int)
        train_idx = np.array(sorted(all_idx - set(f)), dtype=int)
        splits.append((train_idx, val_idx))
    return splits


def _evaluate_model(
    make_estimator: Callable[[], Any],
    X: np.ndarray,
    y_enc: np.ndarray,
    classes: List[str],
    model_name: str,
) -> Tuple[Dict[str, Any], np.ndarray, np.ndarray]:
    """Run StratifiedKFold out-of-fold predictions and fit full estimator for importances."""
    _, counts = np.unique(y_enc, return_counts=True)
    n_splits = int(max(2, min(5, int(np.min(counts)))))
    estimator = make_estimator()

    if _HAS_SKLEARN:
        cv = StratifiedKFold(n_splits=n_splits, shuffle=True, random_state=42)
        probs_oof = cross_val_predict(estimator, X, y_enc, cv=cv, method="predict_proba")
    else:
        probs_oof = np.zeros((len(y_enc), len(classes)), dtype=float)
        for train_idx, val_idx in _stratified_kfold_splits(y_enc, n_splits=n_splits, seed=42):
            fold_est = make_estimator()
            fold_est.fit(X[train_idx], y_enc[train_idx])
            probs_oof[val_idx] = fold_est.predict_proba(X[val_idx])

    y_pred_oof = np.argmax(probs_oof, axis=1)

    # Fit on full dataset to extract feature importances
    estimator.fit(X, y_enc)
    importances = getattr(estimator, "feature_importances_", np.zeros(len(FEATURE_COLUMNS)))
    feat_imp = [
        {"feature": col, "importance": round(float(val), 4)}
        for col, val in sorted(
            zip(FEATURE_COLUMNS, importances), key=lambda t: t[1], reverse=True
        )
    ]

    metrics = compute_classification_metrics(
        y_enc, y_pred_oof, labels=list(range(len(classes)))
    )

    report = {
        "model_name": model_name,
        "validation_strategy": f"{n_splits}-Fold Stratified Cross-Validation (Out-of-Fold)",
        "sample_count": int(len(y_enc)),
        "overall_accuracy": round(metrics["accuracy"], 4),
        "overall_accuracy_pct": round(metrics["accuracy"] * 100.0, 1),
        "precision_weighted": round(metrics["precision_weighted"], 4),
        "recall_weighted": round(metrics["recall_weighted"], 4),
        "f1_score_weighted": round(metrics["f1_weighted"], 4),
        "cohens_kappa": round(metrics["cohens_kappa"], 4),
        "classes": classes,
        "confusion_matrix": metrics["confusion_matrix"],
        "feature_importance": feat_imp,
    }
    return report, y_pred_oof, probs_oof


def classify_crops(
    feature_dataset: Dict[str, Any],
    model_type: Literal["random_forest", "xgboost"] = "random_forest",
) -> Tuple[Dict[str, Any], Dict[str, Any]]:
    """Train & evaluate primary and comparison crop classifiers via out-of-fold validation."""
    fields = feature_dataset["fields"]
    X = np.array(
        [[f["ml_features"][col] for col in FEATURE_COLUMNS] for f in fields],
        dtype=float,
    )
    y_raw = np.array([f["actual_crop"] for f in fields])

    if _HAS_SKLEARN:
        encoder = LabelEncoder()
        y_enc = encoder.fit_transform(y_raw)
        classes = [str(c) for c in encoder.classes_]

        def make_primary() -> Any:
            return RandomForestClassifier(
                n_estimators=160,
                max_depth=7,
                min_samples_leaf=2,
                random_state=42,
            )

        primary_name = "Random Forest (Primary)"
    else:
        classes = sorted(str(c) for c in set(y_raw))
        cls_to_id = {c: i for i, c in enumerate(classes)}
        y_enc = np.array([cls_to_id[str(c)] for c in y_raw], dtype=int)

        def make_primary() -> Any:
            return _CoreXGBClassifier(
                num_class=len(classes),
                n_estimators=160,
                max_depth=3,
                learning_rate=0.06,
                subsample=0.72,
                colsample_bytree=0.72,
                reg_lambda=2.0,
                seed=42,
            )

        primary_name = "XGBoost Bagged Ensemble (Primary Fallback)"

    def make_xgb() -> Any:
        if _HAS_SKLEARN:
            return XGBClassifier(
                n_estimators=120,
                max_depth=4,
                learning_rate=0.08,
                subsample=0.85,
                colsample_bytree=0.85,
                eval_metric="mlogloss",
                random_state=42,
            )
        return _CoreXGBClassifier(
            num_class=len(classes),
            n_estimators=120,
            max_depth=4,
            learning_rate=0.08,
            subsample=0.85,
            colsample_bytree=0.85,
            seed=42,
        )

    primary_report, primary_pred, primary_probs = _evaluate_model(
        make_primary, X, y_enc, classes, primary_name
    )
    xgb_report, xgb_pred, xgb_probs = _evaluate_model(
        make_xgb, X, y_enc, classes, "XGBoost (Alternative)"
    )

    chosen_pred = xgb_pred if model_type == "xgboost" else primary_pred
    chosen_probs = xgb_probs if model_type == "xgboost" else primary_probs
    chosen_report = xgb_report if model_type == "xgboost" else primary_report

    updated_fields: List[Dict[str, Any]] = []
    for idx, field in enumerate(fields):
        pred_label = classes[int(chosen_pred[idx])]
        confidence = float(np.max(chosen_probs[idx]))
        new_field = dict(field)
        new_field["predicted_crop"] = pred_label
        new_field["classification_confidence"] = round(confidence, 3)
        updated_fields.append(new_field)

    out = dict(feature_dataset)
    out["fields"] = updated_fields

    classification_summary = {
        "selected_model": model_type,
        "feature_names": FEATURE_COLUMNS,
        "primary_model": primary_report,
        "comparison_model": xgb_report,
        "active_evaluation": chosen_report,
    }
    return out, classification_summary
