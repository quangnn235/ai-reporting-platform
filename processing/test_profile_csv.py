import csv
import unittest

from profile_csv import profile_csv


class CsvProfileTests(unittest.TestCase):
    def test_profiles_numeric_and_missing_values(self):
        result = profile_csv("Khu vực,Doanh thu\nHà Nội,10\nHuế,20\nHuế,\n".encode())
        self.assertEqual(result["rows"], 3)
        self.assertEqual(result["columns"][0]["unique"], 2)
        self.assertEqual(result["columns"][1]["missing"], 1)
        self.assertEqual(result["columns"][1]["numeric"], {"min": 10, "max": 20, "mean": 15})

    def test_rejects_invalid_csv(self):
        for data in (b"", b"a,a\n1,2", b"a,b\n1", b"a\n", b'a\n"broken', b"a\n\xff"):
            with self.subTest(data=data), self.assertRaises((ValueError, csv.Error)):
                profile_csv(data)

    def test_excludes_non_finite_values_from_numeric_statistics(self):
        result = profile_csv(b"x\n1\nInfinity")
        self.assertIsNone(result["columns"][0]["numeric"])


if __name__ == "__main__":
    unittest.main()
