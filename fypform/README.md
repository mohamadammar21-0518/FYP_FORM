# AIU Academic Progress Portal

React and TypeScript student, advisor and administrator workspaces backed by Express, tRPC, Clerk and PostgreSQL. This is an independent final-year project; it is not the university's official Student Hub.

## Run locally

Use the **fypform** directory as the application root. Keep your existing `.env`; do not replace real credentials with the example file.

```powershell
cd C:\Users\User\OneDrive\Desktop\FYP\fypform
pnpm install --frozen-lockfile
pnpm db:migrate
pnpm dev
```

Open http://localhost:3000. Student: `/`, advisor: `/advisor`, administrator: `/admin`.

For a new installation, copy `.env.example` to `.env` first and configure PostgreSQL and Clerk. Node 22 and pnpm 10.18 are the tested toolchain. PostgreSQL must be running before database migrations. Never share `.env` or commit it.

## What each workspace does

- Students sign in with Clerk, enter current semester attendance, review/save previous result PDFs or manual records, and track grades, achievements and shared advisor actions. Nine semesters map to three years. Current courses do not require final grades.
- Advisors sign in with Clerk, use their assigned roster, review academic progress and shared achievement evidence, and record meetings and follow-up actions.
- The single authorized administrator manages enrollment, account linking, assignments, saved records and advising summaries.
- The copilot supports student and advisor questions, streamed Markdown answers, source links and saved conversation history. Academic context is sent only when the user enables the checkbox. Advisor context is aggregate data for the assigned roster.

## Campus photo credit

Student, staff, landing-page, setup and achievement headers use `client/public/albukhary-campus.jpg`, a photo by [Muhammad Auwal Said on Pexels](https://www.pexels.com/photo/albukhary-international-university-facade-and-its-reflection-in-pool-19721717/), under the [Pexels License](https://www.pexels.com/license/). It is displayed with a CSS overlay and is not presented as an endorsement by the university.

## Authentication setup

Set `VITE_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY` and `CLERK_PORTAL_ORIGIN` for the same Clerk application. Configure the sign-in methods you want in Clerk; the application uses the official Clerk component.

`STUDENT_EMAIL_DOMAIN` must be the confirmed student email suffix without `@`. Do not assume it is the same as the public university website. Verified students automatically register an unused ID and choose an advisor when saving their first semester. A name-based email establishes ownership of the email only. New IDs are self-declared and should be reconciled with the university directory before institutional use. Existing IDs require an existing Clerk link or a matching ID-based email with no other owner. Existing advisor assignments are retained. If Clerk is unavailable, retry with the same account and ID. `ADMIN_EMAIL` accepts exactly one verified administrator address. `LECTURER_EMAILS` lists approved advisor addresses. Use the administrator directory for staff links and exceptional account corrections. assignments are checked on the server.

For a development demonstration only, `CLERK_ALLOW_LOCAL_STUDENT_PREVIEW=true` permits authenticated test-instance users on the configured loopback origin when no student domain is set. Disable this for deployment. `/student-preview` is a separate development-only fictional browser-storage demo, not the real database portal.

## Enable the copilot

Add these server-only settings to `.env`, then restart:

```dotenv
OPENAI_API_KEY=
OPENAI_STUDENT_CHAT_MODEL=
```

Use a model ID available in your OpenAI API account. API usage is separately billed. The assistant remains unavailable until both settings exist; the rest of the portal continues working.

Migration `0011_portal_hardening.sql` adds PostgreSQL conversation history and indexes. The latest 30 exchanges are displayed and up to five recent exchanges provide context to a new answer. Clear history deletes that account's conversation. Messages are not sent to OpenAI for provider-side storage (`store: false`), but your own database stores completed exchanges. Failed or interrupted answers are not saved. No admin chatbot is exposed.

Official source snapshots are in `shared/assistantSources.ts`; retrieval and coaching rules are in `server/assistantKnowledge.ts`. Sources were checked on 8 December 2026 against AIU's [Academic Management Department](https://aiu.edu.my/portfolio/academic-management-department/) and [SCI website](https://aiu.edu.my/school-of-computing-and-informatics/). They cover academic integrity, grade points, attendance, curriculum and advising. This is retrieval with reviewed context, not model fine-tuning or a live website search. No cohort-specific FYP marking rubric, thesis template or submission deadline has been verified. Keep source dates and edition qualifications when updating the catalogue.

## Checks

```powershell
pnpm lint
pnpm check
pnpm test:coverage
pnpm build
pnpm exec playwright install chromium
pnpm test:e2e
```

Vitest checks access rules, row ownership, record validation, staff operations, evidence decoding and mocked AI streaming. Coverage includes server/shared code; it does not represent React UI coverage. CI enforces at least 75% lines, statements and branches. Playwright starts an isolated production server on port 43187 and checks public student/staff pages at desktop and mobile sizes plus API security. It does not automate real email-code login or a real student's records.

## Production deployment

Deploy the **Node server and built frontend together**, with PostgreSQL. A static-only upload of `dist/public` is insufficient for authentication, saving records or AI streaming.

```powershell
pnpm install --frozen-lockfile
pnpm build
pnpm db:migrate
pnpm start
```

Use HTTPS, a production Clerk instance and an exact `CLERK_PORTAL_ORIGIN`. Set `ALLOWED_ORIGINS` only for additional trusted frontends. If Clerk uses a custom frontend API domain, put that exact HTTPS origin in `CLERK_CSP_ORIGINS`. Set `TRUST_PROXY_HOPS` only to the known number of trusted proxies. The current limiters are process-local; use one server instance or add a shared limiter store before horizontal scaling. Disable proxy buffering for `/api/assistant/chat` to preserve streaming.

Configure optional `SENTRY_DSN` and `VITE_SENTRY_DSN` to receive errors. Session replay is not enabled; request/user/breadcrumb data is removed before error reports are sent. Back up PostgreSQL, test restoration, and set an institution-approved retention policy before using real student data.

Evidence is limited to 2 MB. Images are decoded, dimension-checked and re-encoded without metadata. PDFs receive signature and termination checks and are downloaded as attachments; this is not an antivirus or complete PDF sanitization service. Result-sheet OCR runs in the browser and remains a review-before-save workflow.

See `RELEASE_STATUS.md` for verified results and outstanding go-live checks. Other earlier planning documents may describe superseded prototypes.

## Manual-data progress and advising (Version 1)

See [MANUAL_PROGRESS_V1.md](MANUAL_PROGRESS_V1.md) for the dated progress workflow, student support inbox, shared actions, synthetic Python ML experiment, setup and validation boundaries. LMS and current final grades are not required. Run database migrations before using the new screens.
