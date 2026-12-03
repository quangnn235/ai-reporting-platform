import io
import json
import unittest
from datetime import datetime
from zipfile import ZIP_DEFLATED, ZipFile

from openpyxl import Workbook

from ingestion import MAX_BYTES, MAX_WORKBOOK_BYTES
from profile_csv import process_dataset


def workbook(rows):
    book = Workbook()
    for row in rows:
        book.active.append(row)
    stream = io.BytesIO()
    book.save(stream)
    book.close()
    return stream.getvalue()


class ProcessingTests(unittest.TestCase):
    def test_csv_cleaning_removes_missing_and_duplicate_rows_before_aggregation(self):
        result = process_dataset(
            b"region,revenue\n North ,10\nNorth,10\nSouth,30\nSouth,\n",
            cleaning="complete", group_by="region", domain="sales",
        )
        self.assertEqual(result["rows"], 2)
        output = result["processing"]
        self.assertEqual(output["metadata"]["format"], "csv")
        self.assertEqual(output["quality"], {
            "inputRows": 4, "missingCells": 1, "duplicateRows": 1,
            "incompleteRemoved": 1, "duplicatesRemoved": 1, "invalidTypes": [],
        })
        self.assertEqual(result["columns"][1]["numeric"], {"min": 10, "max": 30, "mean": 20})
        self.assertEqual(output["aggregates"][1]["sum"], 40)
        self.assertEqual(sum(item["percent"] for item in output["grouping"]["groups"]), 100)

    def test_xlsx_dates_and_rows_go_through_the_same_statistics(self):
        data = workbook([["Date", "Revenue"], [datetime(2026, 1, 1), 12], [datetime(2026, 2, 1), 30]])
        profile = process_dataset(data, "xlsx")
        self.assertEqual(profile["processing"]["metadata"]["format"], "xlsx")
        self.assertEqual(profile["analysis"]["dateColumn"], 0)
        self.assertEqual(profile["analysis"]["details"][1]["trend"]["currentValue"], 30)

    def test_json_accepts_flat_records_with_different_key_order_and_missing_values(self):
        data = json.dumps([
            {"team": "B", "cost": 20}, {"cost": 10, "team": "A"}, {"team": "B"},
        ]).encode()
        profile = process_dataset(data, "json", group_by="team")
        self.assertEqual(profile["columns"][1]["missing"], 1)
        self.assertAlmostEqual(profile["processing"]["aggregates"][1]["percentPresent"], 200 / 3)
        self.assertEqual(profile["processing"]["grouping"]["groups"][0]["numeric"]["sum"], 20)

    def test_reports_type_mismatches_and_preserves_invalid_values_by_default(self):
        profile = process_dataset(b"quantity\n10\n15\nunknown\n")
        self.assertEqual(profile["rows"], 3)
        self.assertIsNone(profile["columns"][0]["numeric"])
        self.assertEqual(profile["processing"]["quality"]["invalidTypes"], [{"column": "quantity", "expected": "number", "count": 1}])

    def test_normalizes_supported_date_formats_and_reports_invalid_dates(self):
        profile = process_dataset(b"date,cost\n2026-01-01,2\n01/01/2026,2\n", cleaning="deduplicate")
        self.assertEqual(profile["rows"], 1)
        invalid = process_dataset(b"date,cost\n2026-01-01,1\n2026-02-31,2\n")
        self.assertEqual(invalid["processing"]["quality"]["invalidTypes"], [
            {"column": "date", "expected": "date", "count": 1},
        ])

    def test_preserves_group_totals_when_collapsing_rare_or_missing_labels(self):
        data = ("team,orders\n" + "".join(f"group-{i},2\n" for i in range(12)) + ",3\n").encode()
        profile = process_dataset(data, group_by="team")
        groups = profile["processing"]["grouping"]["groups"]
        self.assertEqual(len(groups), 12)
        self.assertEqual(sum(group["count"] for group in groups), 13)
        self.assertEqual(groups[-1]["kind"], "other")
        self.assertEqual(groups[-1]["numeric"]["sum"], 4)

    def test_rejects_malformed_empty_and_oversized_uploads(self):
        invalid = [
            (b"", "csv"), (b"one,two\n1", "csv"), (b"x" * (MAX_BYTES + 1), "csv"),
            (b"[]", "json"), (b'{"team":"a"}', "json"), (b'[{"team":["a"]}]', "json"),
            (b'[{"key":1,"key":2}]', "json"), (b'[{"number":1e999}]', "json"),
            (b"not a workbook", "xlsx"), (workbook([["total"], ["=2+2"]]), "xlsx"),
        ]
        for data, kind in invalid:
            with self.subTest(kind=kind, size=len(data)), self.assertRaises(ValueError):
                process_dataset(data, kind)

    def test_limits_expansion_of_excel_archives(self):
        raw = io.BytesIO()
        with ZipFile(raw, "w", ZIP_DEFLATED) as archive:
            archive.writestr("large.xml", b"x" * (MAX_WORKBOOK_BYTES + 1))
        with self.assertRaisesRegex(ValueError, "workbook_size"):
            process_dataset(raw.getvalue(), "xlsx")

    def test_rejects_unavailable_groups_or_cleaning_that_removes_all_rows(self):
        with self.assertRaisesRegex(ValueError, "group_column"):
            process_dataset(b"Email,total\nprivate@example.test,1\n", group_by="Email")
        with self.assertRaisesRegex(ValueError, "cleaning_empty"):
            process_dataset(b"group,total\nA,\n", cleaning="complete")
