import unittest

from profile_csv import process_dataset


def analysis(csv, domain="auto"):
    return process_dataset(csv.encode(), domain=domain)["processing"]["domainAnalysis"]


class DomainTests(unittest.TestCase):
    def test_detects_each_domain_with_typed_evidence(self):
        cases = {
            "seo": "Date,Organic Traffic,Clicks,Impressions,Average Position,Keyword\n2026-01-01,100,8,50,7,search\n2026-02-01,150,12,100,4,search",
            "marketing": "Campaign,Leads,Conversions,Visits,Ad Spend,Attributed Revenue\nA,8,4,100,20,50\nB,10,8,200,40,70",
            "business": "Date,Doanh thu,Đơn hàng,Nhóm,Profit\n2026-01-01,100,5,A,15\n2026-02-02,120,6,B,20",
            "finance": "Income,Expenses,Budget,Actual Spend\n100,50,30,40",
            "hr": "Date,Headcount,Hires,Departures,Applications\n2026-01-01,100,10,2,50\n2026-02-01,100,5,3,20",
            "technology": "API Requests,Errors,Response Time (ms),CPU %\n200,6,120,55\n300,4,220,60",
        }
        expected = {
            "seo": ("organic_growth", 50), "marketing": ("roi", 100),
            "business": ("revenue_growth", 20), "finance": ("budget_variance", 10),
            "hr": ("turnover", 5), "technology": ("error_rate", 2),
        }
        for domain, csv in cases.items():
            with self.subTest(domain=domain):
                result = analysis(csv)
                self.assertEqual(result["domain"], domain)
                self.assertEqual(result["selection"], "automatic")
                metrics = {item["id"]: item for item in result["metrics"]}
                key, value = expected[domain]
                self.assertAlmostEqual(metrics[key]["value"], value)
                if domain == "finance":
                    self.assertEqual(metrics[key]["warning"], "threshold_exceeded")

    def test_ambiguous_incomplete_and_invalid_evidence_requires_selection(self):
        for csv in (
            "Date,Value\n2026-01-01,10", "Income\n12",
            "Income,Expenses,Headcount,Hires\n100,60,12,4",
            "Campaign,Leads\nAlpha,not a number",
        ):
            with self.subTest(csv=csv), self.assertRaisesRegex(ValueError, "domain_selection_required"):
                analysis(csv)

    def test_organic_segment_uses_channel_values_without_including_paid_traffic(self):
        result = analysis("Date,Channel,Sessions\n2026-01-01,Organic Search,100\n2026-02-01,Organic Search,150\n2026-02-01,Paid Search,900")
        self.assertEqual(result["domain"], "seo")
        metrics = {item["id"]: item["value"] for item in result["metrics"]}
        self.assertEqual(metrics["organic"], 250)
        self.assertAlmostEqual(metrics["organic_growth"], 50)

    def test_manual_selection_works_and_keeps_unavailable_kpis_separate(self):
        result = analysis("Clicks,Impressions\n5,0", "seo")
        self.assertEqual(result["selection"], "manual")
        self.assertIn("ctr", {item["id"] for item in result["unavailable"]})
        self.assertIn("backlinks", {item["id"] for item in result["unavailable"]})
        self.assertEqual({item["id"] for item in result["metrics"]}, {"clicks", "impressions"})

    def test_ratios_pair_rows_and_groups_use_the_real_values(self):
        result = analysis("Keyword,Clicks,Impressions\na,4,10\na,2,\nb,1,30", "seo")
        metrics = {item["id"]: item for item in result["metrics"]}
        self.assertEqual(metrics["ctr"]["value"], 12.5)
        self.assertEqual(metrics["keyword_clicks"]["groups"], [
            {"label": "a", "value": 6}, {"label": "b", "value": 1},
        ])

    def test_runs_with_no_ai_and_preserves_general_reports(self):
        self.assertIsNone(analysis("Other,Value\nA,123", "general"))
        result = analysis("Campaign,Leads\nA,8\nB,10", "marketing")
        self.assertEqual(next(item for item in result["metrics"] if item["id"] == "leads")["value"], 18)
