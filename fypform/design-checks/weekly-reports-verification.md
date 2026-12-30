# Simplified weekly reports — 29 December 2026

## Entry flow

- One week selector and reporting date, followed by one row per current course.
- Each row contains Held, Attended, a calculated weekly percentage, and an optional All attended shortcut.
- Saved weeks prefill their actual counts. Drafts remain separate for each week; saving a correction replaces that week's effective figures without double counting.
- Missing course plans are identified per course. Existing records are preserved when a course cannot currently accept counts.
- Held/attended pairs, non-negative whole numbers and attended ≤ held are validated. Unknown counts are not invented.
- Attendance history is collapsible and includes the saved attended/held counts alongside the percentage.

## Browser verification

Used the configured Clerk development account and synthetic student AIUCFGS0001. No personal student records were changed.

1. Selected saved week 5: all three courses correctly prefilled 2 held / 2 attended.
2. Entered 3 attended with 2 held: inline warning and native validation rejected the inconsistent input.
3. Corrected CFG200 to 1 attended / 2 held and saved through the new form.
4. Student and advisor both showed an 11.1% weekly estimate. Both showed 7 attended / 10 held, 18 remaining and 16 more needed for the semester target. The correction did not increase the held total.
5. Used All attended to restore 2 / 2 and saved. The demo returned to a 5.3% estimate and 8 / 10 cumulative attendance.
6. Both live inboxes displayed the restored class-count recovery notification: 18 remaining and 15 needed.
7. Checked saved history and the 390px mobile layout; no horizontal overflow was observed.

## Automated checks

124 tests passed, including database-gated student/advisor prediction, notification, correction, missing-week, historical-baseline and isolation checks. The count-flow integration test was extended to verify corrections before a saved baseline, followed by a new week after that baseline. TypeScript, lint and production build passed.

The experimental ML model's existing Semester 2, weeks 1–12 scope is unchanged. Class-count planning continues for the full configured semester.
