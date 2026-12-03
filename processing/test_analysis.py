import unittest

from profile_csv import profile_csv


class AnalysisTests(unittest.TestCase):
    def test_recognizes_types_and_roles_and_compares_periods(self):
        data = """Ngày,Doanh thu,Mã khách,Hoạt động,Khu vực
01/01/2026,10,001,true,Hà Nội
15/01/2026,20,002,false,Hà Nội
01/02/2026,80,003,true,Huế
10/02/2026,100,004,false,Huế
10/02/2026,100,004,false,Huế
""".encode()
        result = profile_csv(data)["analysis"]
        self.assertEqual(result["dateColumn"], 0)
        self.assertEqual(result["duplicateRows"], 1)
        columns = result["details"]
        self.assertEqual([c["kind"] for c in columns], ["date", "number", "text", "boolean", "category"])
        self.assertEqual(columns[1]["role"], "revenue")
        self.assertAlmostEqual(columns[1]["median"], 80)
        self.assertAlmostEqual(columns[1]["total"], 310)
        trend = columns[1]["trend"]
        self.assertEqual((trend["direction"], trend["aggregation"], trend["unit"]), ("up", "sum", "month"))
        self.assertAlmostEqual(trend["previousValue"], 30)
        self.assertAlmostEqual(trend["currentValue"], 280)
        self.assertAlmostEqual(trend["percentChange"], 833.3333333, places=5)

    def test_flags_outliers_and_preserves_zero_base_without_dividing(self):
        data = b"date,quantity,phone\n2026-01-01,0,123\n2026-01-01,0,123\n2026-01-02,0,123\n2026-01-02,0,123\n2026-01-02,100,123\n"
        result = profile_csv(data)["analysis"]["details"]
        self.assertEqual(result[1]["outliers"], 1)
        self.assertIsNone(result[1]["trend"]["percentChange"])
        self.assertEqual(result[2]["role"], "sensitive")
        self.assertIsNone(result[2]["trend"])

    def test_declines_trend_without_time_and_ignores_missing_in_median(self):
        result = profile_csv(b"units,label\n1,a\n,b\n3,c")["analysis"]
        self.assertIsNone(result["dateColumn"])
        self.assertIsNone(result["details"][0]["trend"])
        self.assertAlmostEqual(result["details"][0]["median"], 2)
