> Update: the separate UCI public-data research model is now available on demand in both portals for the Semester 1 → 2 transition. See [ml/PUBLIC_MODEL.md](ml/PUBLIC_MODEL.md). Synthetic experiments below remain separate. No AIU-validated scoring is enabled.

# Manual-data student progress, Version 1

## Run locally (PowerShell)

From the `fypform` directory, with existing Clerk and PostgreSQL environment settings:

```powershell
pnpm install
npm run db:migrate
python -m venv .venv
.\.venv\Scripts\python -m pip install -r ml/requirements.txt
.\.venv\Scripts\python ml/pipeline.py --generate
npm run dev
```

Use the address printed by the server. Sign in with existing student/advisor accounts. The student's Clerk account must be linked to the university roster for advisor collaboration. No LMS credentials or current final grades are needed.

## Demonstrate the workflow

1. Student saves current courses; attendance may be left blank. Import and review available earlier results.
2. In **Progress & support**, enter a reporting date, course credits, repeat flags and optional attendance. Save. Old snapshots remain; unknown is not zero. Re-enter attendance for each new dated update rather than carrying an old percentage forward.
3. Review academic-history, repeat-course and attendance suggestions. These are transparent review guides, not predictions or official academic decisions.
4. Send a support request. The assigned advisor sees it in **Student support inbox** and can review the student, respond and change its status.
5. Advisor creates a shared meeting follow-up using the existing meeting form. Student marks the shared action complete; advisor sees the completion in the meeting record. Private meeting notes remain private.
6. Advisor opens **Prediction research demonstration** for generated synthetic experiment metrics. The local report is read server-side; arbitrary uploaded model files are never executed.

## Research experiment

`ml/pipeline.py --generate` creates 1,200 reproducible fictional records. Features: prior GPA, GPA change, earlier failed courses, registered credits, repeat count and optional attendance. The outcome is a generated final-course-failure indicator. One early checkpoint per student; training, validation and test occupy separate ordered terms and distinct students. Imputation/scaling are fitted on training only. Validation chooses thresholds and model; test metrics remain separate. Attendance-only rules are reported alongside academic-history, history/workload and combined models.

Output: `ml/output/report.json`, `demo_predictions.csv`, `synthetic.csv`. All are research-only and excluded from Git. Never describe these scores as AIU accuracy. The report is shown only when its source is synthetic. Live student probabilities are deliberately disabled. No public dataset has been downloaded or evaluated in this version.

## Data contract for future approved institutional experiments

CSV fields: `student_id,term,source,prior_gpa,gpa_change,previous_failed_courses,registered_credits,repeat_courses,attendance,failed_any_course`. Student IDs must be pseudonymous. Term is an ordered integer. Empty numeric fields mean unavailable. Outcome is 0 or 1. This initial pipeline accepts one record per student and rejects duplicates rather than silently leaking repeated students between splits.

All predictors must be available at the same agreed early-semester cutoff. Final outcomes must belong to that semester and must not enter predictors. Records entered after a cutoff cannot be assumed available earlier. Before real-data deployment, add provenance audits, appropriate longitudinal splitting if repeated students are needed, confidence intervals, subgroup checks, calibration assessment, advisor capacity evaluation and institutional approval. Do not mix public LMS features with AIU attendance fields without a validated mapping.

## Current boundaries

- Manual progress updates are student-entered, not institution-verified. PDF review confirms extraction, not document authenticity.
- Rules include a provisional GPA decline review guide of 0.3 and an attendance review guide of 80%; neither determines academic status.
- Alerts are in-app; this change does not send emails. Inbox refreshes every minute. Lists currently show the latest 100 items.
- Advisor responses replace their previous response; snapshots remain immutable. A full audit history of response edits is future work.
- Existing institution roster links enforce access; names typed into a form never grant advisor access.
- This is a research prototype, not a validated production prediction system.

## Verification

```powershell
pnpm check
pnpm test
python -m unittest discover -s ml -p "test_*.py"
pnpm build
```
