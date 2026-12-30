"""Reproducible demo. The label is simulated, never an institutional outcome."""
import json
from pathlib import Path

import numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import average_precision_score, brier_score_loss, f1_score, roc_auc_score
from sklearn.tree import DecisionTreeClassifier

SEED = 7612
rng = np.random.default_rng(SEED)


def cohort(size):
    features, outcomes = [], []
    for _ in range(size):
        gpa = np.clip(rng.normal(3.15, .49), 0, 4)
        pressure = rng.normal()
        drift = rng.normal(0, .075)
        weeks = np.clip(.84 - .095 * pressure + drift * np.arange(12) / 11 +
                        rng.normal(0, .055, 12), 0, 1)
        # The label uses the full term. Features use only the reported prefix.
        mark = 58 + 12 * (gpa - 3) + 72 * (weeks.mean() - .8) + rng.normal(0, 8)
        for k in range(1, 13):
            features.append([gpa, weeks[k-1], weeks[max(0, k-3):k].mean(), weeks[:k].mean()])
            outcomes.append(int(mark < 50))
    return np.array(features), np.array(outcomes)


def main():
    train, valid, test = cohort(1200), cohort(300), cohort(300)
    model = LogisticRegression(max_iter=1000).fit(*train)
    tree = DecisionTreeClassifier(max_depth=4, random_state=SEED).fit(*train)
    scores = model.predict_proba(valid[0])[:, 1]
    threshold = max(np.arange(.15, .81, .01), key=lambda x: f1_score(valid[1], scores >= x))
    p = model.predict_proba(test[0])[:, 1]
    metrics = dict(roc_auc=roc_auc_score(test[1], p), pr_auc=average_precision_score(test[1], p),
                   brier=brier_score_loss(test[1], p), f1=f1_score(test[1], p >= threshold),
                   tree_auc=roc_auc_score(test[1], tree.predict_proba(test[0])[:, 1]))
    result = dict(version="weekly-synthetic-v1", seed=SEED, students=[1200, 300, 300],
                  features=["prior_gpa", "current_week", "recent_mean", "term_mean"],
                  coefficients=model.coef_[0].tolist(), intercept=model.intercept_[0],
                  threshold=float(threshold), metrics=metrics,
                  example=dict(inputs=test[0][0].tolist(), probability=p[0]))
    path = Path(__file__).resolve().parents[1] / "shared" / "weekly-model.json"
    path.write_text(json.dumps(result, indent=2) + "\n", encoding="utf8")
    print(metrics)


if __name__ == "__main__":
    main()
