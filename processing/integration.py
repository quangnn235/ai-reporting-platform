"""Field mapping and source discovery on the existing tabular ingestion output."""
import math

import pandas as pd

from analysis import parse_dates

TRUE = {"true", "yes", "1", "có"}
FALSE = {"false", "no", "0", "không"}


class SourceError(ValueError):
    def __init__(self, code, row=None, column=None):
        super().__init__(code)
        self.code, self.row, self.column = code, row, column


def discover(headers, rows, inconsistent=False, text_fields=()):
    frame = pd.DataFrame(rows, columns=headers)
    fields = []
    for name in headers:
        values = frame[name].dropna()
        kind = "empty"
        if not values.empty:
            if name in text_fields:
                kind = "text"
            elif parse_dates(values) is not None:
                kind = "date"
            elif values.str.lower().isin(TRUE | FALSE).all() and not values.str.isdecimal().all():
                kind = "boolean"
            elif values.str.fullmatch(r"0\d+").any():
                kind = "text"
            else:
                numeric = pd.to_numeric(values, errors="coerce")
                mask = numeric.map(math.isfinite)
                kind = "number" if mask.all() else "mixed" if mask.any() else "text"
        fields.append({"name": name, "type": kind, "missing": len(frame) - len(values),
                       "possibleId": len(values) == len(frame) and len(frame) > 1 and values.is_unique})
    return {"fields": fields, "rows": [[cell[:64] if cell is not None else None for cell in row[:12]] for row in rows[:8]],
            "rowCount": len(rows), "duplicates": int(frame.duplicated().sum()), "inconsistent": bool(inconsistent)}


def text_fields(source):
    return {rule["target"] for rule in source.get("mapping", []) if rule["type"] == "text"}


def apply_mapping(headers, rows, mapping):
    if not mapping:
        return headers, rows
    rules = {rule["source"]: rule for rule in mapping}
    if len(rules) != len(mapping) or not rules.keys() <= set(headers):
        raise SourceError("mapping_fields")
    frame = pd.DataFrame(rows, columns=headers)
    new_columns = {}
    for name in headers:
        rule = rules.get(name, {"target": name, "type": "keep"})
        kind = rule["type"]
        if kind == "omit":
            continue
        target = rule["target"]
        if not target or target in new_columns or len(target) > 100:
            raise SourceError("mapping_fields", column=name)
        values = frame[name].copy()
        present = values.dropna()
        if kind == "number":
            numbers = pd.to_numeric(present, errors="coerce").astype(float)
            invalid = numbers[~numbers.map(math.isfinite)]
            if not invalid.empty:
                raise SourceError("type_conversion", int(invalid.index[0]) + 1, name)
            values.loc[present.index] = numbers.map(lambda value: format(value, ".17g"))
        elif kind == "date" and not present.empty:
            dates = parse_dates(present, strict=False)
            invalid = dates[dates.isna()]
            if not invalid.empty:
                raise SourceError("type_conversion", int(invalid.index[0]) + 1, name)
            values.loc[present.index] = dates.map(lambda date: date.isoformat())
        elif kind == "boolean":
            normalized = present.str.lower()
            invalid = normalized[~normalized.isin(TRUE | FALSE)]
            if not invalid.empty:
                raise SourceError("type_conversion", int(invalid.index[0]) + 1, name)
            values.loc[present.index] = normalized.map(lambda value: "true" if value in TRUE else "false")
        new_columns[target] = values
    if not new_columns:
        raise SourceError("mapping_fields")
    mapped = pd.DataFrame(new_columns)
    return list(mapped.columns), mapped.values.tolist()
