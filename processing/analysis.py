"""Derive report-level facts locally from the complete validated data frame."""
import math
import re
import unicodedata

import numpy as np
import pandas as pd

ROLES = {
    "time": r"\b(date|time|timestamp|month|ngay|thang|thoi gian)\b",
    "identifier": r"\b(id|identifier|ma|sku|uuid|code)\b",
    "sensitive": r"\b(email|phone|address|password|token|ssn|cccd|sdt|dien thoai|dia chi|mat khau|ho ten)\b",
    "revenue": r"\b(revenue|sales|doanh thu|doanh so)\b",
    "cost": r"\b(cost|expense|chi phi)\b",
    "quantity": r"\b(quantity|units|count|orders|so luong|don hang)\b",
    "rate": r"\b(rate|ratio|percent|ty le|ti le)\b",
}


def role_for(name):
    normalized = unicodedata.normalize("NFKD", name.lower().replace("đ", "d"))
    normalized = "".join(char for char in normalized if not unicodedata.combining(char))
    normalized = re.sub(r"[^a-z0-9]+", " ", normalized)
    if "%" in name:
        normalized += " percent"
    for role in ("sensitive", "identifier", "time", "revenue", "cost", "quantity", "rate"):
        if re.search(ROLES[role], normalized):
            return role
    return "unknown"


def parse_dates(present, strict=True):
    if present.empty:
        return None
    formats = (
        (r"\d{4}-\d{2}-\d{2}(?:[T ].+)?", "ISO8601"),
        (r"\d{1,2}/\d{1,2}/\d{4}", "%d/%m/%Y"),
        (r"\d{4}-\d{2}", "%Y-%m"),
    )
    parsed = pd.Series(pd.NaT, index=present.index, dtype="datetime64[ns, UTC]")
    for pattern, date_format in formats:
        matching = present[present.str.fullmatch(pattern)]
        if not matching.empty:
            parsed.loc[matching.index] = pd.to_datetime(matching, format=date_format, errors="coerce", utc=True)
    return None if strict and not parsed.notna().all() else parsed


def finite(value):
    return float(value) if math.isfinite(value) else None


def numeric_scale(values):
    # Scaling by a power of two avoids adding rounding error to ordinary values.
    _, exponent = math.frexp(float(values.abs().max()))
    return math.ldexp(1.0, max(0, exponent - 1))


def numeric_details(values, role):
    scale = numeric_scale(values)
    scaled = values / scale
    q1, median, q3 = scaled.quantile([0.25, 0.5, 0.75])
    iqr = q3 - q1
    outliers = int(((scaled < q1 - 1.5 * iqr) | (scaled > q3 + 1.5 * iqr)).sum()) if len(values) >= 4 else None
    total = None
    if role in {"revenue", "cost", "quantity"}:
        total = finite(float(scaled.sum()) * scale)
    return finite(median * scale), total, outliers


def compare_periods(dates, values, role):
    combined = pd.concat([dates.rename("date"), values.rename("value")], axis=1).dropna()
    if len(combined) < 2:
        return None
    dates = combined["date"].dt.tz_convert(None)
    granularity = "month" if dates.dt.to_period("M").nunique() >= 2 else "day"
    frequency = "M" if granularity == "month" else "D"
    scale = numeric_scale(combined["value"])
    grouped = (combined["value"] / scale).groupby(dates.dt.to_period(frequency))
    additive = role in {"revenue", "cost", "quantity"}
    periods = grouped.sum() if additive else grouped.mean()
    if len(periods) < 2:
        return None
    previous, current = periods.iloc[-2:]
    previous_value, current_value = finite(previous * scale), finite(current * scale)
    if previous_value is None or current_value is None:
        return None

    offsets = np.array([period.ordinal - periods.index[0].ordinal for period in periods.index], dtype=float)
    normalized_offsets = offsets / offsets[-1]
    slope = np.polyfit(normalized_offsets, periods.to_numpy(), 1)[0]
    tolerance = max(1e-12, float(periods.abs().max()) * 0.01)
    direction = "up" if slope > tolerance else "down" if slope < -tolerance else "flat"
    percent_change = finite((current - previous) / abs(previous) * 100) if previous != 0 else None
    return {
        "unit": granularity, "aggregation": "sum" if additive else "mean", "periods": len(periods),
        "direction": direction, "previous": str(periods.index[-2]), "current": str(periods.index[-1]),
        "previousValue": previous_value, "currentValue": current_value, "percentChange": percent_change,
    }


def analyze_frame(frame, forced_text=()):
    details, numeric_columns, date_columns = [], {}, {}
    for column in frame.columns:
        present = frame[column].dropna()
        role = role_for(column)
        dates = parse_dates(present) if role not in {"identifier", "sensitive"} else None
        numbers = pd.to_numeric(present, errors="coerce").astype(float)
        if present.empty:
            kind = "empty"
        elif role == "sensitive" or column in forced_text:
            kind = "text"
        elif role == "identifier" or present.str.fullmatch(r"0\d+").any():
            kind, role = "text", "identifier"
        elif dates is not None:
            kind, role = "date", "time"
            date_columns[column] = dates
        elif present.str.lower().isin({"true", "false", "yes", "no", "có", "không"}).all():
            kind = "boolean"
        elif np.isfinite(numbers).all():
            kind = "number"
            numeric_columns[column] = numbers
        else:
            kind = "category" if present.nunique() <= min(30, max(2, len(present) // 2)) else "text"
        entry = {"kind": kind, "role": role, "median": None, "total": None, "outliers": None, "trend": None}
        if kind == "number":
            entry["median"], entry["total"], entry["outliers"] = numeric_details(numbers, role)
        details.append(entry)

    date_column = max(date_columns, key=lambda name: (date_columns[name].nunique(), len(date_columns[name])), default=None)
    if date_column is not None:
        for column, entry in zip(frame.columns, details):
            if column in numeric_columns:
                entry["trend"] = compare_periods(date_columns[date_column], numeric_columns[column], entry["role"])
    return {
        "duplicateRows": int(frame.duplicated().sum()),
        "dateColumn": list(frame.columns).index(date_column) if date_column is not None else None,
        "details": details,
    }
