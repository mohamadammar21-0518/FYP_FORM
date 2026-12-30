# AIU analytics implementation review

## Findings and changes

The local database had 502 roster rows, 13 advisors and six Clerk academic records. Staff analytics read attendance submissions while the prediction service reads reviewed Clerk history. The old seed derived programmes from hashes, used a fixed five-course list and skipped existing roster entries. The current source file shares only 190 IDs and 18 ID/advisor pairs with that roster. Joining those by ID would risk misattribution.

The replacement importer reads ml/synthetic_data/students_full.json and advisor_assignments.json, validates semester scores, attendance, courses and assignment uniqueness, and inserts adjusted demo records in one transaction. PostgreSQL aiu_demo_v2 holds 500 rows with 1,000 nested semester reports across 12 advisor groups. The first run inserted 500 rows. The second inserted zero. Conflicting payloads abort the transaction. Existing application tables remain separate. Earlier synthetic submissions already in legacy tables may still affect their totals. No historical records were deleted or reassigned.

## Dashboard

Open Academic outlook above Academic risk overview. Admin sees all demo groups. An authorized advisor sees the synthetic group matching their ID. Advisors without a demo assignment see the first fictional group as a sample. Real roster access is unchanged. The API returns abbreviated identifiers and aggregates per student. No student names are displayed. Semester selection changes the GPA, attendance, review total and table. The comparison chart intentionally retains both periods. Programme, intake and group filter the cohort. Table search narrows the table alone.

| Source check | Semester 1 | Semester 2 |
|---|---:|---:|
| Mean GPA | 3.03 | 2.95 |
| Mean attendance | 82.6% | 81.1% |
| Below 80% | 172 | 198 |

The importer raises the lowest synthetic course grade by one step repeatedly until credit-weighted cumulative points reach 2.80 for each semester. Original training files, v1 and live records remain untouched. S2 CGPA spans 2.80–3.70, mean 2.99. S2 GPA can be lower. The same exported four-feature logistic model scores S1 course count, pass fraction, GPA and attendance. No S2 outcomes enter scoring. Of 500 scores, 59 reached the 40.78% displayed threshold (full precision used internally). This adjusted training-source cohort cannot demonstrate out-of-sample accuracy. Scores are computed on demand and never trigger official decisions. Select a demo ID to see both terms and course details. Current profile GPA zero is now retained in student analytics.

## Run from fypform

With the configured local database and dependencies, run:

    node --import tsx demo/seed_synthetic.ts
    npm run dev

Open http://localhost:3000/admin or /advisor and sign in. For isolated browser verification run in PowerShell:

    $env:PLAYWRIGHT_CHANNEL='chrome'
    npx playwright test --config playwright.cohort.config.ts

The test server explicitly enables the development-only synthetic endpoint. Keep DEMO_PREVIEW unset on normal servers. The seed provisions the separate demo table. Ordinary accounts require existing Clerk configuration.

## Files

- demo/seed_synthetic.ts and server/demoAcademic.ts, server/publicPrediction.ts and server/progress.ts implement the import and role-scoped queries.
- client/src/pages/Cohort.tsx and cohort.css implement the explorer and shared styling.
- RiskOverview.tsx, ProductShell.tsx, StudentAnalytics.tsx and App.tsx integrate the display and development route.
- e2e/cohort.spec.ts and playwright.cohort.config.ts exercise the database-backed UI.

## Verification

97 server/shared tests including PostgreSQL workflows passed. TypeScript, lint and production build passed. Existing bundle-size and dependency annotation warnings remain. Browser cohort tests use only the demo endpoint. Live Clerk role walkthroughs, representative result PDFs and performance at university scale remain unverified. The existing portal layouts and legacy analytics are retained alongside the explorer.

Three Chrome checks passed on desktop, tablet and mobile. The tests compared both sets of KPIs to the source, verified chart rendering, changed group and semester filters, reset filters, searched, sorted and paginated, and checked horizontal overflow. Screenshots are saved as cohort-desktop.png, cohort-tablet.png and cohort-mobile.png.
