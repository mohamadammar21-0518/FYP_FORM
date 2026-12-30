"""Reproducible, offline research demonstration. Never promotes a model to live advising."""
import argparse
import csv
import json
from pathlib import Path
import numpy as np
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LogisticRegression
from sklearn.ensemble import HistGradientBoostingClassifier
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.metrics import average_precision_score, brier_score_loss, precision_score, recall_score
import sklearn

FEATURES = ["prior_gpa", "gpa_change", "previous_failed_courses", "registered_credits", "repeat_courses", "attendance"]
RANGES = [(0, 4), (-4, 4), (0, 50), (0, 60), (0, 10), (0, 100)]

def generate(path, count=1200, seed=42):
    rng = np.random.default_rng(seed)
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", newline="", encoding="utf-8") as file:
        writer = csv.DictWriter(file, fieldnames=["student_id", "term", "source", *FEATURES, "failed_any_course"])
        writer.writeheader()
        for i in range(count):
            gpa = float(np.clip(rng.normal(2.9, .65), 0, 4))
            change = float(np.clip(rng.normal(0, .35), -.9, .9))
            failures, repeats = int(rng.poisson(.45)), int(rng.binomial(2, .15))
            credits, attendance = int(rng.choice([9, 12, 15, 18, 21])), float(np.clip(rng.normal(87, 12), 0, 100))
            # Deliberately constructed relationship, not an empirical university model.
            logit = -1.6 + 1.1*(2.5-gpa) - .7*change + .35*failures + .3*repeats + .04*(credits-15) + .025*(80-attendance)
            label = int(rng.random() < 1 / (1 + np.exp(-logit)))
            values = [round(gpa, 2), round(change, 2), failures, credits, repeats, round(attendance, 1)]
            if rng.random() < .3: values[-1] = ""
            if rng.random() < .12: values[0] = values[1] = ""
            writer.writerow(dict(student_id=f"DEMO-{i:05d}", term=1+i*3//count, source="synthetic", **dict(zip(FEATURES, values)), failed_any_course=label))

def load(path):
    with path.open(encoding="utf-8-sig", newline="") as file:
        rows = list(csv.DictReader(file))
    if len(rows) < 60: raise ValueError("At least 60 rows are required for this demonstration, not a claim of statistical sufficiency.")
    seen = set()
    for row in rows:
        if row["student_id"] in seen: raise ValueError("This prototype requires one checkpoint per student to prevent overlap across splits.")
        seen.add(row["student_id"])
        if row["failed_any_course"] not in ("0", "1"): raise ValueError("Outcome must be 0 or 1.")
        for field, (low, high) in zip(FEATURES, RANGES):
            if row[field] != "" and (not np.isfinite(float(row[field])) or not low <= float(row[field]) <= high): raise ValueError(f"Invalid {field}")
    rows.sort(key=lambda r: int(r["term"]))
    terms = sorted({int(r["term"]) for r in rows})
    if len(terms) < 3: raise ValueError("Provide at least three ordered terms: training, validation and testing.")
    x = np.array([[float(r[k]) if r[k] != "" else np.nan for k in FEATURES] for r in rows])
    y = np.array([int(r["failed_any_course"]) for r in rows])
    t = np.array([int(r["term"]) for r in rows])
    masks = [t < terms[-2], t == terms[-2], t == terms[-1]]
    if any(len(np.unique(y[m])) != 2 for m in masks): raise ValueError("Every split must contain both outcome classes.")
    return rows, x, y, masks

def metrics(y, probability, threshold):
    predicted = probability >= threshold
    return {"pr_auc_average_precision": float(average_precision_score(y, probability)),
            "brier_score": float(brier_score_loss(y, probability)),
            "precision": float(precision_score(y, predicted, zero_division=0)),
            "recall": float(recall_score(y, predicted, zero_division=0)),
            "alerts": int(predicted.sum()), "threshold": float(threshold)}

def run(path, out):
    rows, x, y, (train, validation, test) = load(path)
    out.mkdir(parents=True, exist_ok=True)
    candidates = {
        "academic_history_logistic": ([0, 1, 2], LogisticRegression(max_iter=1000, random_state=42)),
        "history_workload_logistic": ([0, 1, 2, 3, 4], LogisticRegression(max_iter=1000, random_state=42)),
        "combined_logistic": (list(range(6)), LogisticRegression(max_iter=1000, random_state=42)),
        "combined_trees": (list(range(6)), HistGradientBoostingClassifier(max_iter=80, max_leaf_nodes=8, random_state=42)),
    }
    results, predictions = {}, {}
    for name, (columns, estimator) in candidates.items():
        model = make_pipeline(SimpleImputer(strategy="median", add_indicator=True, keep_empty_features=True), StandardScaler(), estimator)
        model.fit(x[train][:, columns], y[train])
        val = model.predict_proba(x[validation][:, columns])[:, 1]
        # Capacity target set before test evaluation; ties can exceed it and are reported.
        threshold = float(np.quantile(val, .8))
        probability = model.predict_proba(x[test][:, columns])[:, 1]
        results[name] = {"validation": metrics(y[validation], val, threshold), "test": metrics(y[test], probability, threshold)}
        predictions[name] = probability
    # Missing attendance yields no rule alert, never zero attendance.
    attendance_alert = np.isfinite(x[test, 5]) & (x[test, 5] < 80)
    results["attendance_rule"] = {"precision": float(precision_score(y[test], attendance_alert, zero_division=0)), "recall": float(recall_score(y[test], attendance_alert, zero_division=0)), "alerts": int(attendance_alert.sum()), "coverage": float(np.isfinite(x[test, 5]).mean())}
    chosen = max(candidates, key=lambda n: results[n]["validation"]["pr_auc_average_precision"])
    report = {"status": "research_only_not_for_live_advising", "source": sorted({r["source"] for r in rows}), "seed": 42,
              "sklearn_version": sklearn.__version__, "selected_by_validation": chosen,
              "target": "Any final course failure, using features available at a fixed early-semester checkpoint",
              "split_sizes": {"train": int(train.sum()), "validation": int(validation.sum()), "test": int(test.sum())},
              "test_prevalence": float(y[test].mean()), "results": results,
              "limitations": ["Synthetic outcomes follow a constructed formula; metrics are not AIU accuracy.", "Self-reported records are not institution-verified.", "No causal intervention effectiveness established.", "No model is installed into the live portal.", "Real records require approval, cutoff/provenance checks, local validation and subgroup review."]}
    (out / "report.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
    test_rows = [r for r, keep in zip(rows, test) if keep]
    with (out / "demo_predictions.csv").open("w", newline="", encoding="utf-8") as file:
        writer = csv.writer(file); writer.writerow(["student_id", "research_probability", "model", "status"])
        for row, probability in zip(test_rows, predictions[chosen]): writer.writerow([row["student_id"], float(probability), chosen, "RESEARCH_ONLY"])
    return report

if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--data", type=Path, default=Path(__file__).parent / "output" / "synthetic.csv")
    parser.add_argument("--output", type=Path, default=Path(__file__).parent / "output")
    parser.add_argument("--generate", action="store_true", help="Generate explicitly synthetic demonstration records")
    args = parser.parse_args()
    if args.generate: generate(args.data)
    report = run(args.data, args.output)
    print(f"Research report saved to {args.output / 'report.json'}. Selected: {report['selected_by_validation']}. NOT AIU-validated.")
