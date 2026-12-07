# Streetcar — concept demo

**This is a pitch artifact, not the graded MVP.**

It is a clickable walkthrough of what Streetcar could become. It deliberately goes past the
scope in [`docs/requirements.md`](docs/requirements.md), which remains the source of truth for
what the course project is actually assessed against. Specifically, this demo shows career
prediction, an advisor persona, and alumni outcome data — all of which that document lists as
out of scope, and none of which should be read back into the MVP.

## The walkthrough

1. **Sign in** — real accounts in Supabase Auth. Sign in as one of the seeded directory people in
   the table below, sign up as a student, or use an advisor email on the reserved list.
2. **Fingerprint onboarding** — a student's first sign-in assembles their career fingerprint.
   Shown once; completing it is remembered server side. On the website, as on the phone, the student
   uploads their unofficial transcript as a PDF, checks the courses read from it and saves them
   (SCRUM-177). Reading it needs `ANTHROPIC_API_KEY` on the backend (see `docs/deployment.md`):
   without it the upload answers 503 and onboarding cannot be finished, so have a transcript PDF ready.
3. **Student dashboard** — target role and match score, adjacent paths, courses ranked by fit
   to the goal rather than popularity, alumni conversations, the week's actions.
4. **Sign out**, then sign in as the advisor.
5. **Advisor console** — the same student seen from the other side: an auto-assembled pre-brief
   for the upcoming 11:30 appointment, what the student is worried about, who they are talking
   to, today's schedule, and an alumni radar.

## Running it on the live site

Nothing to install. Open https://streetcar-nola.vercel.app and use the accounts in the table below.

### Seeded directory logins

The ten people of the seeded directory sign in with their email and the shared password
**`streetcar`** (SCRUM-181). The backend gives them their Supabase users at startup, which needs
`SUPABASE_SERVICE_ROLE_KEY` (see `docs/deployment.md`); without it they cannot sign in.

| Name | Email | Role |
|---|---|---|
| David Chen | `david.chen@tulane.edu` | Alumni |
| Rachel Pham | `rachel.pham@tulane.edu` | Alumni |
| Marcus Okafor | `marcus.okafor@tulane.edu` | Alumni |
| Anna Chen | `anna.chen@tulane.edu` | Alumni |
| Rahul Patel | `rahul.patel@tulane.edu` | Alumni |
| Sarah Goldberg | `sarah.goldberg@tulane.edu` | Alumni |
| James Whitfield | `james.whitfield@tulane.edu` | Alumni |
| Jasmine L. Okoye | `jasmine.okoye@tulane.edu` | Student |
| Diego Ramirez | `diego.ramirez@tulane.edu` | Student |
| Alex Park | `alex.park@tulane.edu` | Student |

The password is reset to `streetcar` at every backend start, so a change made in the app does not
last. There is no seeded advisor: an advisor signs up with a reserved email (below).

- **Wake the API first.** The Render free plan sleeps when idle and takes up to a minute to answer the
  first request. Open https://streetcar-backend.onrender.com/courses a minute before the demo; a 401
  page means it is awake. Until then the site shows a notice that it is waking the server.
- **Google sign-in** works for any Google account. A first Google sign-in creates a new student account
  with the Google name worn over the student fixture profile (see [`docs/google-sign-in.md`](docs/google-sign-in.md)).
- **Data is shared.** The live site writes to the team's Supabase database, so anything created in a
  demo stays there. Delete test submissions afterwards as the advisor.

## Running it locally

```bash
# From the Supabase project. SUPABASE_URL is required, or the backend will not start.
# Without the anon key it starts, but signing in answers 503. The service role key is optional:
# without it the seeded directory people cannot sign in.
export SUPABASE_URL=... SUPABASE_ANON_KEY=... SUPABASE_SERVICE_ROLE_KEY=...
cd backend  && ./mvnw spring-boot:run    # :8080
cd frontend && npm install && npm run dev # :5173, or :5174 if 5173 is taken
```

VS Code's **Full Stack** compound launch config starts both together.

Set `DB_URL` and its user and password too when using the team's Supabase project, so accounts
made on the live site are there. To run without Supabase, start the tests' stand-in instead, in its
own terminal and with the same variables in both. Use made-up keys and `http://127.0.0.1:9998` as the URL. It forgets every account when it
stops, so give the backend a database that does too (`DB_URL='jdbc:h2:mem:demo;DB_CLOSE_DELAY=-1'`):

```bash
node frontend/e2e/support/fake-supabase.mjs
```

Apart from the seeded directory logins above there are no shared demo accounts (SCRUM-160). Sign
up for a student account before the demo; an advisor signs up with an email in the reserved `advisor_emails` list, which still holds
`bill.hudlow@tulane.edu`. To sign in on the website, choose **I already have an account** on the
welcome and type the account in, as on the phone. There is no **Restart demo** control: Streetcar is
live, so onboarding is not reset from the app.

## How it is built

The React app wears the phone app's look (SCRUM-167, a product-owner decision of 2026-12-06 that
replaced the earlier rule of following the mockups in [`ui_kits/`](ui_kits/)): Tailwind v4 plus
shadcn/ui, with the phone's tokens, pastel background, eyebrow labels and cards in a theme layer,
and each user's phone character beside their name. Note this is **not** the heritage playbill brand
documented in [`README.md`](README.md); that divergence is deliberate.

Spring Boot serves the demo data — `/auth/login`, `/students/{id}`, `/advisors/{id}/dashboard` —
alongside the original `/courses`. Accounts are real: `/auth/signup` and `/auth/login` go
through Supabase Auth and return its access token, and the `users` table adds the name and role. The
seeded directory (other students and alumni, their conversations and applications) is added at
startup if missing, and each of those ten people is given a Supabase user with the shared password
`streetcar` (SCRUM-181). The three accounts this file used to list are not seeded. The dashboards behind them are still the
demo's fixtures: a new account wears its own name over its role's fixture profile.

The frontend keeps a hand-kept copy of the fixtures and falls back to them if the API is
unreachable, so a dead backend degrades the demo rather than ending it mid-pitch. Signing in
is the exception: it always needs the API, and with the server down the sign-in page says
Streetcar can't reach its server (SCRUM-180).
