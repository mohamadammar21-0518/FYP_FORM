# Portal regression verification — 18 December 2026

## Roster and weekly attendance update

96 tests passed with database checks enabled, including roster scores matching individual estimates, advisor isolation and weekly streak corrections. Browser results below predate this update. Staff initiate roster estimates after confirming sheet completeness. Synthetic and UCI scores represent different outcomes. Weekly attendance is student-reported in dated updates. No Student Hub feed is connected. The inbox count represents open cases, without read receipts.

## Previous regression pass

- Prediction now falls back to the UCI model when the synthetic model cannot use the available GPA/CGPA, or its artifact is invalid/unavailable. An unavailable model does not manufacture an estimate. Synthetic and UCI estimates identify their actual source and inputs; CGPA substitution and the synthetic attendance assumption are disclosed.
- Attendance plans select the latest reporting date for each current-semester course. The latest saved correction wins on the same reporting date. Saving an older report cannot overwrite a newer report's displayed figures or alerts.
- The latest dated progress update is selected independently from the 100-entry history window, so many backfilled updates cannot hide the latest attendance evidence.
- Student profile saves and historical result saves serialize through the current-record lock. Conflicting profile changes roll back. Admin record edits and current-profile deletion use the same locking protocol to preserve student/history consistency.
- Workspace overview switches to the actual overview page. Sidebar selection follows both student page tabs and admin page buttons. Advisor section links still scroll to their headings. Collapsed links retain accessible names.
- Prediction help uses the returned explanation, keeps students' real semester intact, and links to the in-portal results page.
- Historical result test fixtures now reflect the existing blank-GPA normalization; a separate schema test verifies that missing GPA remains blank and CGPA is preserved.

## Implemented

- Clerk-contained workspace shell: student/advisor/admin use their existing providers and role-specific sign-in configuration.
- Student page areas: overview, progress/support, records, achievements and advisor. Internal result/achievement links reveal the appropriate page.
- Sidebar switches actual student/admin page controls when available; otherwise it links visible workspace sections.
- Advisor support and achievement views; admin directory layout and shared form/table styling.
- Search, numeric-aware sorting, page sizes, pagination, row actions and empty results in student results, exact chart values, admin directory/advising/course tables, advisor course details, and attendance planner/simulation tables. The attendance matrix retains its course-filter controls.
- Development-only component verification page. It exposes only fictional table rows and is excluded from production routing.

## Verified automatically

- 91 standard server/shared tests pass, including access checks, staff workflows, synthetic probability parity, missing-input/model fallback, grade/identity guards and GPA normalization. The four opt-in database tests are skipped in the ordinary run and executed separately below.
- Four real PostgreSQL tests pass: the student/advisor workflow plus concurrent historical-result saves against student edits, admin edits and admin deletion. The workflow verifies matching student/advisor predictions, replacement/revision changes, backdated attendance, same-date corrections, impossible recovery and alert clearing, latest progress after more than 100 backfilled updates, simulation streak/recovery, support replies, shared actions and denial of unrelated advisors. Workflow data is rolled back; concurrency test records are removed in cleanup.
- Eight interactive component browser tests pass on desktop and mobile: table search, numeric sorting, pagination, page size, row actions, empty search, changing dataset size, student/admin sidebar-to-page synchronization, return to overview and advisor section scrolling. Navigation tests use fictional pages with the real workspace shell, without a Clerk session or authenticated API bypass.
- Three Python ML pipeline tests pass: deterministic generation/missingness and temporal splits, duplicate-student rejection, and synthetic report labelling.
- Eight production public-page browser/API checks pass: student, advisor and admin landing pages on desktop/mobile, no captured page errors or horizontal overflow, cross-origin rejection, anonymous chatbot rejection and security headers.
- Lint and TypeScript pass. Production frontend/server builds pass. Existing large asset and third-party annotation warnings remain.
- The CI workflow now includes the component browser suite; this local pass does not establish a successful remote CI run.

## Boundaries

No live Clerk student/advisor/admin session walkthrough was completed in this pass. Database tests use mocked identity checks with real PostgreSQL transactions; they do not establish live Clerk operation. Component navigation tests exercise the real shell with fictional content. Public route smoke tests are separate from signed-in UI verification. Exact uploaded PDF layouts still require representative real samples.

The redesign is a functional iteration, not evidence of an error-free or production-certified system. External ML predictions retain their documented Semester 1-to-2 research scope. Attendance projections remain arithmetic scenarios. Power BI secure embedding awaits service access.

## Run checks

```
npm run lint
npm run check
npm test
npm run build
npm run test:components
npm run test:e2e
python -m unittest discover -s ml -p test_pipeline.py
```

Set PLAYWRIGHT_CHANNEL=chrome when using installed Chrome instead of Playwright's bundled browser. RUN_DB_FLOW=true enables the rollback integration test and requires the configured local database.
