"""Process CSV, XLSX or JSON with the shared Pandas pipeline."""
import argparse
import csv
import json
import math
import sys

import pandas as pd

from analysis import analyze_frame, finite, numeric_scale, parse_dates, role_for
from domain_analysis import analyze_domain
from domains import DOMAIN_PROCESSORS, SUPPORTED_DOMAINS
from ingestion import MAX_BYTES, read_table


def measure(values):
    if values.empty:
        return None
    scale = numeric_scale(values)
    return {
        "min": float(values.min()), "max": float(values.max()),
        "mean": finite(float((values / scale).mean()) * scale),
        "sum": finite(float((values / scale).sum()) * scale),
    }


def numeric_series(series):
    return pd.to_numeric(series, errors="coerce").astype(float).where(lambda v: v.map(math.isfinite))


def group_statistics(frame, group_by, summary, warnings):
    if group_by is None:
        return None
    if group_by not in frame.columns:
        raise ValueError("group_column")
    if role_for(group_by) in {"identifier", "sensitive"}:
        raise ValueError("group_column")
    metric = next((name for name, kind in zip(frame.columns, summary["details"])
                   if name != group_by and kind["kind"] == "number"), None)
    labels = frame[group_by]
    values = numeric_series(frame[metric]) if metric is not None else None
    groups = labels.dropna().value_counts().nlargest(10)
    if labels.nunique() > len(groups):
        warnings.add("groups_limited")
    buckets = [("value", str(label)[:80], labels.eq(label)) for label in groups.index]
    if labels.isna().any():
        buckets.append(("missing", None, labels.isna()))
    if labels.nunique() > len(groups):
        buckets.append(("other", None, labels.notna() & ~labels.isin(groups.index)))
    results = []
    for kind, label, mask in buckets:
        count = int(mask.sum())
        results.append({
            "kind": kind, "label": label, "count": count, "percent": count / len(frame) * 100,
            "numeric": measure(values[mask].dropna()) if values is not None else None,
        })
    return {"column": group_by, "metric": metric, "groups": results}


def process_dataset(data, source_format="csv", cleaning="keep", group_by=None, domain="general"):
    if cleaning not in {"keep", "deduplicate", "complete"} or domain not in SUPPORTED_DOMAINS:
        raise ValueError("options")
    headers, rows = read_table(data, source_format)
    frame = pd.DataFrame(rows, columns=headers)

    for column in headers:
        if role_for(column) in {"identifier", "sensitive"}:
            continue
        dates = parse_dates(frame[column].dropna())
        if dates is not None:
            frame.loc[dates.index, column] = dates.map(lambda value: value.isoformat())

    input_rows = len(frame)
    duplicate_rows = int(frame.duplicated().sum())
    missing_cells = int(frame.isna().sum().sum())
    if cleaning == "complete":
        frame = frame.dropna()
    incomplete_removed = input_rows - len(frame)
    if cleaning != "keep":
        frame = frame.drop_duplicates()
    duplicates_removed = input_rows - incomplete_removed - len(frame)
    if frame.empty:
        raise ValueError("cleaning_empty")

    analysis = analyze_frame(frame)
    columns, aggregates, warnings, invalid = [], [], set(), []
    if missing_cells:
        warnings.add("missing")
    if duplicate_rows:
        warnings.add("duplicates")
    for name, detail in zip(headers, analysis["details"]):
        series = frame[name]
        present = series.dropna()
        numbers = numeric_series(present).dropna()
        measures = measure(numbers) if len(present) == len(numbers) and detail["kind"] == "number" else None
        expected_number = detail["role"] in {"revenue", "cost", "quantity", "rate"} or (
            detail["role"] == "unknown" and len(present) >= 3 and len(numbers) > len(present) / 2
        )
        if expected_number and len(present) > len(numbers):
            invalid.append({"column": name, "expected": "number", "count": len(present) - len(numbers)})
            warnings.add("invalid_types")
        if detail["role"] == "time" and detail["kind"] != "date" and not present.empty:
            dates = parse_dates(present, strict=False)
            invalid.append({"column": name, "expected": "date", "count": int(dates.isna().sum())})
            warnings.add("invalid_types")
        if detail["outliers"]:
            warnings.add("outliers")
        columns.append({
            "name": name, "missing": len(frame) - len(present), "unique": int(present.nunique()),
            "numeric": {key: measures[key] for key in ("min", "max", "mean")} if measures and measures["mean"] is not None else None,
        })
        aggregates.append({
            "column": name, "count": len(present), "percentPresent": len(present) / len(frame) * 100,
            "sum": measures["sum"] if measures else None,
        })

    grouped = group_statistics(frame, group_by, analysis, warnings)
    domain, domain_analysis = analyze_domain(frame, domain, analysis["dateColumn"])
    processor = DOMAIN_PROCESSORS.get(domain)
    return {
        "rows": len(frame), "columns": columns, "analysis": analysis,
        "processing": {
            "version": 1,
            "metadata": {"format": source_format, "bytes": len(data), "domain": domain, "cleaning": cleaning},
            "quality": {
                "inputRows": input_rows, "missingCells": missing_cells, "duplicateRows": duplicate_rows,
                "incompleteRemoved": incomplete_removed, "duplicatesRemoved": duplicates_removed,
                "invalidTypes": invalid,
            },
            "aggregates": aggregates,
            "grouping": grouped,
            "warnings": sorted(warnings),
            "domainAnalysis": domain_analysis,
            "domainMetrics": dict(processor.analyze(frame.copy())) if processor else {},
        },
    }


def profile_csv(data: bytes) -> dict:
    return process_dataset(data)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--format", default="csv")
    parser.add_argument("--cleaning", default="keep")
    parser.add_argument("--group-by")
    parser.add_argument("--domain", default="general")
    options = parser.parse_args()
    try:
        result = process_dataset(sys.stdin.buffer.read(MAX_BYTES + 1), options.format, options.cleaning,
                                 options.group_by, options.domain)
        encoded = json.dumps(result, allow_nan=False, ensure_ascii=False, separators=(",", ":"))
        if len(encoded.encode("utf-8")) > 28_000:
            sys.exit(4)
        print(encoded)
    except (ValueError, csv.Error, RecursionError) as error:
        if str(error) == "domain_selection_required":
            sys.exit(5)
        sys.exit(3 if str(error) in {"cleaning_empty", "group_column"} else 2)
