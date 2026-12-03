"""Resolve domain fields using unambiguous aliases and actual column values."""
import re
import unicodedata

import numpy as np
import pandas as pd

from domain_config import DOMAINS, TEXT_FIELDS


def normalize_header(value):
    plain = unicodedata.normalize("NFKD", value.lower().replace("đ", "d"))
    plain = "".join(char for char in plain if not unicodedata.combining(char)).replace("%", " percent ")
    return re.sub(r"[^a-z0-9]+", " ", plain).strip()


def resolve_fields(frame, config):
    headers = {}
    for column in frame.columns:
        headers.setdefault(normalize_header(column), []).append(column)

    resolved = {}
    for key, aliases in config.fields.items():
        for alias in aliases.split("|"):
            candidates = headers.get(alias, [])
            if len(candidates) != 1:
                continue
            name = candidates[0]
            series = frame[name].dropna()
            if series.empty:
                continue
            if key not in TEXT_FIELDS:
                series = pd.to_numeric(series, errors="coerce").astype(float)
                if not np.isfinite(series).all():
                    continue
            resolved[key] = series
            break
    for target, segment, metric, labels in config.segments:
        if target in resolved or segment not in resolved or metric not in resolved:
            continue
        categories = resolved[segment].map(normalize_header)
        included = resolved[metric].loc[resolved[metric].index.intersection(categories[categories.isin(labels)].index)]
        if not included.empty:
            resolved[target] = included
    return resolved


def detect_domain(frame):
    candidates = []
    for name, config in DOMAINS.items():
        if name == "sales":  # Alias of Business; one set of evidence.
            continue
        fields = resolve_fields(frame, config)
        anchors = len(config.anchors.intersection(fields))
        usable = len(set(fields).intersection(field for kpi in config.kpis for field in kpi.fields))
        if anchors and (usable >= 2 or any(target in fields and segment in fields and metric in fields
                                         for target, segment, metric, _ in config.segments)):
            candidates.append((max(usable, 2) + 2 * anchors, name, fields))
    candidates.sort(key=lambda candidate: candidate[0], reverse=True)
    if not candidates or (len(candidates) > 1 and candidates[0][0] - candidates[1][0] < 2):
        return None
    _, name, fields = candidates[0]
    return name, fields
