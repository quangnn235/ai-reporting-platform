"""Run configured KPI operations on the cleaned dataset."""
import math

import pandas as pd

from analysis import compare_periods, finite, numeric_scale, parse_dates
from domain_config import DOMAINS
from domain_detection import detect_domain, resolve_fields


def total(values):
    scale = numeric_scale(values)
    return math.fsum(values / scale) * scale


def mean(values):
    scale = numeric_scale(values)
    return (math.fsum(values / scale) / len(values)) * scale


def period_metric(operation, values, dates):
    if dates is None:
        return None
    role = "unknown" if operation in {"mean_growth", "period_delta"} else "revenue"
    trend = compare_periods(dates, values, role)
    if trend is None:
        return None
    if operation == "period_delta":
        return finite(trend["currentValue"] - trend["previousValue"])
    return trend["percentChange"]


def compute(kpi, parts, dates):
    operation = kpi.operation
    values = parts[0]
    if operation == "distinct":
        return float(values.nunique()), []
    if operation in {"growth", "mean_growth", "period_delta"}:
        return period_metric(operation, values, dates), []
    if operation == "p95":
        scale = numeric_scale(values)
        return finite(float((values / scale).quantile(0.95)) * scale), []
    if operation in {"sum", "mean"}:
        return finite(total(values) if operation == "sum" else mean(values)), []

    aligned = pd.concat([item.rename(index) for index, item in enumerate(parts)], axis=1).dropna()
    if aligned.empty:
        return None, []
    if operation == "groups":
        scale = numeric_scale(aligned[1])
        grouped = (aligned[1] / scale).groupby(aligned[0]).sum() * scale
        grouped = grouped.replace([float("inf"), float("-inf")], float("nan")).dropna()
        if grouped.empty:
            return None, []
        return None, [{"label": str(label)[:60], "value": float(value)} for label, value in grouped.nlargest(4).items()]

    first = total(aligned[0])
    second = mean(aligned[1]) if operation == "turnover" else total(aligned[1])
    if not math.isfinite(first) or not math.isfinite(second):
        return None, []
    if operation == "difference":
        return finite(first - second), []
    if second <= 0:
        return None, []
    ratio = first / second
    return finite((ratio - 1 if operation == "relative_difference" else ratio) * 100), []


def analyze_domain(frame, requested, date_column):
    if requested == "general":
        return "general", None
    if requested == "auto":
        selection = detect_domain(frame)
        if selection is None:
            raise ValueError("domain_selection_required")
        domain, fields = selection
    else:
        domain = requested
        fields = resolve_fields(frame, DOMAINS[domain])

    dates = parse_dates(frame.iloc[:, date_column].dropna()) if date_column is not None else None
    available, unavailable = [], []
    for kpi in DOMAINS[domain].kpis:
        metric = {"id": kpi.key, "label": kpi.label, "unit": kpi.unit, "formula": kpi.formula}
        missing = [field for field in kpi.fields if field not in fields]
        value, groups = (None, []) if missing else compute(kpi, [fields[field] for field in kpi.fields], dates)
        if value is None and not groups:
            unavailable.append({"id": kpi.key, "label": kpi.label, "reason": "insufficient_data"})
            continue
        available.append({
            **metric, "value": value, "groups": groups,
            "warning": "threshold_exceeded" if value is not None and kpi.warn_above is not None and value > kpi.warn_above else None,
        })
    return domain, {
        "version": 1, "selection": "automatic" if requested == "auto" else "manual",
        "domain": domain, "metrics": available, "unavailable": unavailable,
    }
