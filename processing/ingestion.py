"""Convert bounded tabular input into a common representation."""
import csv
import io
import json
import math
from datetime import date, datetime, time
from zipfile import BadZipFile, ZipFile

from defusedxml.common import DefusedXmlException
from openpyxl import load_workbook
from openpyxl.utils.cell import range_boundaries
from openpyxl.utils.exceptions import InvalidFileException
from xml.etree.ElementTree import ParseError

MAX_BYTES = 2 * 1024 * 1024
MAX_ROWS = 25_000
MAX_COLUMNS = 30
MAX_CELL_LENGTH = 20_000
MAX_WORKBOOK_BYTES = 16 * 1024 * 1024


def csv_rows(data):
    reader = csv.reader(io.StringIO(data.decode("utf-8-sig"), newline=""), strict=True)
    headers = next(reader, [])
    return headers, (row for row in reader if row)


def json_pairs(pairs):
    result = dict(pairs)
    if len(result) != len(pairs):
        raise ValueError("duplicate_json_key")
    return result


def json_rows(data):
    records = json.loads(data.decode("utf-8-sig"), object_pairs_hook=json_pairs)
    if not isinstance(records, list) or not records or len(records) > MAX_ROWS:
        raise ValueError("json_records")
    headers = {}
    for record in records:
        if not isinstance(record, dict) or any(isinstance(value, (list, dict)) for value in record.values()):
            raise ValueError("json_object")
        headers.update(dict.fromkeys(record))
        if len(headers) > MAX_COLUMNS:
            raise ValueError("headers")
    return list(headers), ([record.get(name) for name in headers] for record in records)


def xlsx_rows(data, sheet_name=None, cell_range=None):
    try:
        with ZipFile(io.BytesIO(data)) as archive:
            entries = archive.infolist()
            if len(entries) > 128 or sum(item.file_size for item in entries) > MAX_WORKBOOK_BYTES:
                raise ValueError("workbook_size")
        workbook = load_workbook(io.BytesIO(data), read_only=True, keep_links=False)
        try:
            if not workbook.worksheets:
                raise ValueError("workbook_empty")
            sheet = workbook[sheet_name] if sheet_name else workbook.worksheets[0]
            sheet.reset_dimensions()
            bounds = {}
            if cell_range:
                left, top, right, bottom = range_boundaries(cell_range)
                if (not all((left, top, right, bottom)) or left > right or top > bottom
                    or right > 16_384 or bottom > 1_048_576 or right - left >= MAX_COLUMNS or bottom - top > MAX_ROWS):
                    raise ValueError("workbook_range")
                bounds = {"min_col": left, "max_col": right, "min_row": top, "max_row": bottom}
            headers = None
            rows = []
            for index, cells in enumerate(sheet.iter_rows(**bounds)):
                if index > MAX_ROWS or len(cells) > MAX_COLUMNS:
                    raise ValueError("workbook_dimensions")
                if any(cell.data_type in {"f", "e"} for cell in cells):
                    raise ValueError("workbook_formula_or_error")
                row = [cell.value for cell in cells]
                if headers is None:
                    headers = row
                    continue
                if not any(value is not None for value in row):
                    continue
                if len(row) > len(headers):
                    raise ValueError("workbook_columns")
                rows.append(row + [None] * (len(headers) - len(row)))
            return headers or [], rows
        finally:
            workbook.close()
    except (BadZipFile, DefusedXmlException, InvalidFileException, KeyError, OSError, ParseError, RuntimeError, TypeError) as error:
        raise ValueError("invalid_workbook") from error


def cell_value(value):
    if value is None:
        return None
    if isinstance(value, (date, datetime, time)):
        value = value.isoformat()
    if isinstance(value, float) and not math.isfinite(value):
        raise ValueError("nonfinite_cell")
    text = str(value).strip()
    if len(text) > MAX_CELL_LENGTH or "\x00" in text:
        raise ValueError("cells")
    return text or None


def read_table(data, source_format, sheet=None, cell_range=None, warnings=None):
    if not 0 < len(data) <= MAX_BYTES:
        raise ValueError("size")
    parser = {"csv": csv_rows, "json": json_rows, "xlsx": xlsx_rows}.get(source_format)
    if parser is None:
        raise ValueError("format")
    if source_format == "json" and warnings is not None:
        decoded = json.loads(data.decode("utf-8-sig"), object_pairs_hook=json_pairs)
        if isinstance(decoded, list) and decoded and all(isinstance(row, dict) for row in decoded):
            warnings["inconsistent"] = any(row.keys() != decoded[0].keys() for row in decoded[1:])
    fields, records = parser(data, sheet, cell_range) if source_format == "xlsx" else parser(data)
    headers = [str(field).strip() if field is not None else "" for field in fields]
    if (
        not 1 <= len(headers) <= MAX_COLUMNS
        or any(not name or len(name) > 100 or "\x00" in name for name in headers)
        or len(set(headers)) != len(headers)
    ):
        raise ValueError("headers")

    rows = []
    for record in records:
        if len(rows) >= MAX_ROWS or len(record) != len(headers):
            raise ValueError("rows")
        rows.append([cell_value(value) for value in record])
    if not rows:
        raise ValueError("empty")
    return headers, rows
