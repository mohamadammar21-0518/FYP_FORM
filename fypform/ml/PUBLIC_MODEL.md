# Public academic completion model

Source: Realinho, V., Vieira Martins, M., Machado, J., & Baptista, L. (2021). Predict Students’ Dropout and Academic Success. UCI Machine Learning Repository. https://doi.org/10.24432/C5MC89. License: CC BY 4.0. Original source: https://archive.ics.uci.edu/dataset/697/predict

## Reproduce

```
python ml/download_public.py
python ml/train_public.py
npm run check
npm test
```

Python trains the model. The server evaluates the exported logistic equation (JSON coefficients and training scaling), not an executable pickle, so a separate Python inference server is unnecessary. Automated parity fixtures verify the same probabilities to 12 decimal places. Keep ml/public_model/model.json with the deployment; run the server from the fypform root. The full public CSV is ignored by Git. Public model artifacts and parity fixtures are versionable; evaluation.csv is research output.

## Target and eligibility

This adapts the dataset to predict whether second-semester approved units are fewer than enrolled units, from first-semester enrolled unit count and approved fraction. It does NOT train on the original eventual dropout label. Incomplete units are not necessarily failed exams. Excludes zero-enrolment and inconsistent counts. Raw 4,424; eligible 4,244. Exact duplicate full rows removed before deterministic stratified random 60/20/20 train/validation/test splitting. No semester-two predictors or protected/demographic features. No cohort dates or persistent person identifiers are available; independent-student and temporal generalisation cannot be established beyond the supplied rows.

A standardised logistic model is compared with constant training-prevalence prediction. Validation selects a threshold aimed at the upper quarter of validation probabilities; ties mean actual alert volume can exceed 25%. The test set is not used to select the threshold. Only this prespecified model is fitted; no claim that it is the best algorithm. Counts, prevalence, Brier score, average precision, ROC-AUC, precision and recall are in model.json. The probability is uncalibrated for AIU; Brier assessment is not calibration fitting. No confidence intervals or subgroup evaluation are included yet.

## Portal integration

Live completion predictions use only the real UCI artifact. Weekly synthetic simulations remain separate.

Students run the estimate on their own authenticated records. Advisors can run it only for their assigned student's linked record. Both must confirm the complete first-semester sheet includes every enrolled course and final outcome. Applies ONLY to current Semester 2 with exactly one Semester 1 result. A/B/C/C+ and explicit P/PASS map to approved; F/F*/FAIL map to not approved. C-, D variants and other ambiguous grades cause abstention rather than an assumed local equivalence. Counts represent subjects, not credit hours. Outside training ranges causes abstention. Later-semester students continue using transparent support guides, not this model.

The public institution's definition of approved units and AIU's course outcomes may differ even where grade mapping appears straightforward. This is a clearly marked external research estimate, NOT a validated personal risk estimate, and must not determine student eligibility, discipline, access or academic decisions. No automatic prediction email or support case is generated. Advisor-reviewed support requests and shared actions remain separate. Predictions are recalculated on demand, not stored as permanent student labels.

Synthetic reports and Power BI outputs remain separate and are not overwritten. The model omits attendance, credits, GPA and repeats because suitable equivalent predictors are unavailable in this source; do not pretend it evaluates the full proposed AIU feature set. Local AIU data is required for a broader model, temporal evaluation, calibration, fairness review and institutional acceptance.
