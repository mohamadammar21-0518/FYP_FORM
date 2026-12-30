# Power BI reporting pack

This pack prepares the data, measures and design specification. It is not a finished .pbix report or a live embedded Power BI connection. No Microsoft tenant or report workspace has been configured.

## Generate and open

From fypform:

```
python ml/pipeline.py --generate
python analytics/export_demo.py
```

In Power BI Desktop use Get data > Text/CSV to import the eight CSV files from analytics/output. In Power Query set student IDs/model/source to text, term/count/actual/predicted to integers, GPA/attendance/probabilities to decimal, and case date fields to Date. Keep blanks null. Import theme.json through the report theme menu. Add each measure from measures.dax separately.

Create single-direction one-to-many relationships from Students[student_id] to Academic, Cases and Predictions. Models, PrecisionRecall, Calibration and Confusion are standalone evaluation tables; do not connect them to student or programme filters. They describe the full held-out test experiment, not a filtered cohort. Keep ML evaluation on a separate page. Do not sum GPA or probabilities.

## Three report pages

1. Academic overview: student-count and average-prior-GPA cards; GPA distribution (0.5-wide bins); attendance versus prior GPA scatter; repeat-course count distribution; term filter. Label blank history as unavailable. This generated dataset has one checkpoint per student: do not draw personal longitudinal trends from it. Real semester trends come from academic_results once sufficient history exists.
2. Advising operations: case-status bars; cases by advisor; open/overdue/resolved cards; first-response-day distribution; drill-through student detail with case history. All case dates and outcomes in this demo are fictional. Status counts are not a conversion funnel. Do not claim resolution caused better grades.
3. ML research: model precision/recall comparison; PR curve (recall X, precision Y, point order); calibration scatter (mean probability X, observed outcome rate Y, diagonal reference); confusion matrix (actual rows, predicted columns, sum count); Brier-score card. Always show SYNTHETIC TEST DATA, selected model and threshold from manifest.json. Average precision is not trapezoidal area under the plotted curve.

Use consistent labels, descriptive titles, accessible contrast, tooltips defining each metric, keyboard-friendly navigation and restrained colour. Colour is supplementary: label status in text. Show reporting date and provenance prominently. Never mix live and synthetic tables in a report.

## Live data connection

reporting_views.sql defines read-only reporting views; it has not been applied automatically. An administrator can apply it and grant a dedicated database reporting account SELECT on those views only. Connect through Power BI's PostgreSQL connector. A service refresh for an on-premises database may require an approved gateway. Configure and test row-level security so advisors only receive their assigned students; a visible filter is not authorization. Clerk identities do not automatically become Power BI identities.

The live support table does not capture immutable first-response or resolution events yet, so those duration measures are demonstration-only. Do not substitute updated_at for first_response_date. Live progress has multiple snapshots: select the latest reporting date for the selected semester, with latest snapshot_id breaking ties, before calculating current totals. Never sum credits across repeated snapshots.

For production embedding, IT must supply the tenant, workspace/report configuration and suitable licensing/capacity. Do not use Publish to web with student data. Until that is available, demonstrate the local Power BI report alongside the functioning portal.

## Validation

The exporter checks student-key uniqueness, case relationships and held-out test count. The confusion matrix must total the test count. Evaluation values should match ml/output/report.json; model predictions retain full precision. Generated operational data is independent fictional data, not evidence that an intervention worked.
