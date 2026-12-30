# Connected weekly attendance — 29 December 2026

## Behaviour

- A course plan stores teaching weeks, classes per week, the confirmed semester total, and the last week included in its starting counts.
- Weekly reports accept actual classes held and attended. The server calculates the weekly percentage used by the existing experimental model.
- Effective semester counts are recalculated from the baseline and the newest correction for each consecutive week. Earlier attempts remain in the audit history and are not counted twice.
- A missing weekly count stops the cumulative calculation at the last complete week; the interface names the missing week. Percentage-only reports remain supported without inventing counts.
- Student and assigned advisor read the same effective plan, weekly model history and scoped notification events. The advisor queue displays weekly estimates separately from semester baseline estimates.
- Polling refreshes open panels in approximately 10 seconds. Changes also invalidate the current workspace cache after saving.

## Live signed-in browser verification

Used the configured development account on an isolated server at http://localhost:3002. No personal student records were edited.

The synthetic student Nur Alya binti Hakim (AIUCFGS0001), assigned to Mohd Fadli bin Zakaria, now has three saved plans: 14 weeks × 2 classes = 28 classes per course, with zero starting counts through week 0.

Reported all three courses with 2 classes held weekly: 1 attended in weeks 1–2, then 2 attended in weeks 3–5.

Observed:

- Week 2: 94.4% experimental weekly estimate and an active review.
- Week 5: 5.3% weekly estimate; review cleared.
- Both portals: 8 attended / 10 held / 28 scheduled per course, 80% cumulative attendance, 18 remaining classes, 15 more needed for the rounded-up 80% semester target.
- Both live inboxes contain the week-2 elevated-estimate notification and week-5 model and class-count recovery notifications.
- Advisor historical semester submissions are labelled separately; obsolete attendance flags no longer override the current count-based rates.

This synthetic demonstration is left at week 5 for review. Existing meetings and messages were preserved.

## Automated verification

- 120 tests passed, including all database-gated tests.
- The new transactional database flow checks owner/advisor equality, prediction history, notification delivery to both roles, repeated corrections, schedule overflow rollback, missing-week backfill and advisor isolation. It rolls back its fixtures.
- TypeScript, lint on changed application files, and production build passed.
- Fixed dashboard polling exhausting the previous general API request allowance. AI/upload operations keep their separate limit; limited tRPC requests now receive structured errors.

## Model scope

The existing experimental weekly ML model supports Semester 2, weeks 1–12. Class counts and recovery calculations continue for the entire configured semester (normally 14 weeks). Unsupported or incomplete model inputs show the last supported estimate with an explanation; they do not produce fabricated predictions.
