import csv
import tempfile
import unittest
from pathlib import Path
from pipeline import generate, load, run

class PipelineTests(unittest.TestCase):
    def test_reproducible_missingness_and_temporal_split(self):
        with tempfile.TemporaryDirectory() as directory:
            a, b = Path(directory)/"a.csv", Path(directory)/"b.csv"
            generate(a, 300); generate(b, 300)
            self.assertEqual(a.read_bytes(), b.read_bytes())
            rows, x, y, masks = load(a)
            self.assertEqual([int(mask.sum()) for mask in masks], [100, 100, 100])
            self.assertTrue(any(row["attendance"] == "" for row in rows))
            sets = [{row["student_id"] for row, keep in zip(rows, mask) if keep} for mask in masks]
            self.assertFalse(sets[0] & sets[2])

    def test_duplicate_students_rejected(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory)/"data.csv"; generate(path, 300)
            with path.open(newline="") as file: rows = list(csv.DictReader(file))
            rows[1]["student_id"] = rows[0]["student_id"]
            with path.open("w", newline="") as file:
                writer = csv.DictWriter(file, fieldnames=rows[0]); writer.writeheader(); writer.writerows(rows)
            with self.assertRaises(ValueError): load(path)

    def test_demo_cannot_claim_live_validation(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory)/"data.csv"; generate(path, 300)
            report = run(path, Path(directory)/"output")
            self.assertEqual(report["source"], ["synthetic"])
            self.assertEqual(report["status"], "research_only_not_for_live_advising")
            self.assertIn("attendance_rule", report["results"])

if __name__ == "__main__": unittest.main()
