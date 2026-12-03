# AIU FYP Student Attendance Form

A simple web form for AIU students to submit their FYP course attendance data. Built with React + Express + tRPC + PostgreSQL.

## Local Development

1. Copy `.env.example` to `.env` and set `DATABASE_URL` and a unique `ADMIN_PASSWORD`
2. Run `pnpm install`
3. Run `pnpm db:migrate` to apply the database schema
4. Run `pnpm dev` to start the dev server on port 3000

## Deploy to Render (Recommended)

1. Push this repo to GitHub
2. Go to [render.com](https://render.com) → **New** → **Blueprint**
3. Connect your GitHub repo — Render reads `render.yaml` and auto-creates:
   - A **web service** (Node.js)
   - A **PostgreSQL database** (free tier)
4. Click **Apply** — it will build and deploy automatically
5. Find the generated `ADMIN_PASSWORD` in the service environment settings. For an existing service, set a new unique password before sharing the form.
6. After deploy, run the DB migration once from the Render shell:
   ```
   pnpm db:migrate
   ```

## Deploy to Vercel + Neon (Alternative)

1. Create a free PostgreSQL database at [neon.tech](https://neon.tech)
2. Copy the connection string
3. Push repo to GitHub, connect to [vercel.com](https://vercel.com)
4. Add environment variable: `DATABASE_URL = <your neon connection string>`
5. Set build command: `pnpm build`
6. Set output directory: `dist/public`
7. Run `pnpm db:migrate` locally pointing at the Neon DB to set up the schema

## Scripts

- `pnpm dev` — development server (port 3000)
- `pnpm build` — production build
- `pnpm start` — start production server
- `pnpm db:migrate` — apply schema migrations to the database
- `pnpm db:push` — generate + apply new schema changes

## Advising workflow

After applying migrations, open `/admin` and expand **Manage advisor assignments and access**. Enroll an advisor first, then enroll a student with their assigned advisor. Each enrollment displays a unique access key once. Deliver each key privately. Students use `/` and advisors use `/advisor`. Reassignments take effect on subsequent requests. Older submissions without a verified roster identity remain available to administrators.

Advisors see counts of reported letter grades for each course from the latest submission per assigned student. Opening a student shows all verified submissions, optional previous course grades and dated advising notes. The grade order in `shared/courses.ts` is provisional pending university confirmation.

## Fictional demonstration

Use a separate PostgreSQL demonstration database. Apply migrations with its connection string as `DATABASE_URL`. Set `DEMO_DATABASE_URL` to that same demonstration database and run `pnpm exec tsx demo/seed.ts <private-output-path>`. Choose a new file outside the repository with access restricted to the demonstrator. It contains access keys indexed by fictional IDs. The import adds 10 advisors, 100 students, current results, historical course grades and meetings in one transaction. Run the app against that demo database to explore it. For local PostgreSQL without TLS set `DATABASE_SSL=disable`. Hosted databases should use certificate-verified TLS.
