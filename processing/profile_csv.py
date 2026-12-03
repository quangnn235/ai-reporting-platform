"""Validate and summarize a UTF-8 CSV received on standard input."""
import csv
import io
import json
import math
import sys

import pandas as pd

from analysis import analyze_frame

MAX_BYTES = 2 * 1024 * 1024
MAX_ROWS = 25_000
MAX_COLUMNS = 30
MAX_CELL_LENGTH = 20_000


def profile_csv(data: bytes) -> dict:
    if not data or len(data) > MAX_BYTES:
        raise ValueError("size")
    reader = csv.reader(io.StringIO(data.decode("utf-8-sig"), newline=""), strict=True)
    headers = [column.strip() for column in next(reader, [])]
    if (
        not 1 <= len(headers) <= MAX_COLUMNS
        or any(not name or len(name) > 100 or "\x00" in name for name in headers)
        or len(set(headers)) != len(headers)
    ):
        raise ValueError("headers")
    rows = []
    for row in reader:
        if not row:
            continue
        if len(rows) >= MAX_ROWS or len(row) != len(headers):
            raise ValueError("rows")
        if any(len(cell) > MAX_CELL_LENGTH or "\x00" in cell for cell in row):
            raise ValueError("cells")
        rows.append([cell.strip() or None for cell in row])
    if not rows:
        raise ValueError("empty")

    frame = pd.DataFrame(rows, columns=headers)
    columns = []
    for name in headers:
        present = frame[name].dropna()
        numeric = pd.to_numeric(present, errors="coerce")
        finite = len(present) > 0 and numeric.map(math.isfinite).all()
        stats = None
        if finite:
            low, high = float(numeric.min()), float(numeric.max())
            mean = float((numeric.astype(float) / len(numeric)).sum())
            if math.isfinite(mean):
                stats = {"min": low, "max": high, "mean": mean}
        columns.append({
            "name": name,
            "missing": len(frame) - len(present),
            "unique": int(present.nunique()),
            "numeric": stats,
        })
    return {"rows": len(frame), "columns": columns, "analysis": analyze_frame(frame)}


if __name__ == "__main__":
    try:
        print(json.dumps(profile_csv(sys.stdin.buffer.read(MAX_BYTES + 1)), allow_nan=False, ensure_ascii=False, separators=(",", ":")))
    except (ValueError, csv.Error):
        sys.exit(2)
