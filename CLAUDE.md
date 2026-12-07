# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this repo is

Two things live side by side in one repo:

1. **A design system** (repo root) — the StreetCar brand: heritage New Orleans / playbill identity, CSS tokens, local TTF fonts, brand art, static HTML prototypes and a pitch deck. Documented in `README.md`, packaged as a Claude Code skill in `SKILL.md`.
2. **A working full-stack app** (`backend/` + `frontend/`) — a Spring Boot API and a React SPA. It implements the course-recommendation MVP from `docs/requirements.md` plus a pitch demo that deliberately goes past it. `mobile/` is an Expo Router phone app on the same API (Sprint 6 extra credit); it has its own `CLAUDE.md` and `AGENTS.md`.

It is live: the site at https://streetcar-nola.vercel.app (Vercel) and the API at https://streetcar-backend.onrender.com (Render, Docker, free plan that sleeps when idle), both on Supabase. `docs/deployment.md` has the hosts, environment variable names and checks.

**The React app does not use the heritage playbill brand, and that is on purpose.** It follows the phone app's look (`mobile/`): the product owner decided on 2026-12-06 (SCRUM-167) that the website matches the phone, replacing the older rule that it follow the `ui_kits/` mockups. It is still Tailwind v4 and shadcn/ui, with the phone's tokens (the same values as `mobile/src/theme.js`), its pastel background, eyebrow labels, cards and type scale in `frontend/src/index.css` and the shared components. `colors_and_type.css` and the `.sc-*` utilities belong to the static pages at the repo root, not to the SPA. `DEMO.md` records the divergence; do not "fix" it by applying playbill styling to the app.

`DEMO.md` is the guide to running the pitch walkthrough, and how a demo account is made now that none is seeded.

## The rules most often missed

Reminders only: the full wording in the section named after each one is what counts.

- **Before calling work done**, run `./mvnw verify` in `backend/` (tests and the 70% service coverage gate; `./mvnw test` skips the gate) and `npm run lint` and `npm test` in `frontend/` and `mobile/`. See *Commands*.
- **App copy** (the React site, the phone app and the API text they show) has no emoji, no exclamation points and no em or en dashes. The static playbill pages follow their own brand rules. See *Design system*.
- **Every commit starts with its Jira key** (`SCRUM-<n>: <Imperative summary>`) on a branch named `SCRUM-<n>-<kebab-summary>`. See *Workflow conventions* and *Jira conventions*.
- **Claude never approves a PR it wrote or amended**, and never merges before an approval and green checks exist. See *What this means for Claude specifically*.
- **`schema.sql` has to run on both H2 and PostgreSQL.** See *Backend*.
- **Some divergences are on purpose**: the React app does not use the playbill brand, the project targets Java 17, and local runs fall back to H2. Do not "correct" them. See above and *Standing project requirements*.

## Commands

### Backend (`backend/`, Java 17, Spring Boot 4.1.1, Maven wrapper)

```bash
cd backend
./mvnw spring-boot:run                                  # run API on :8080
./mvnw verify                                           # tests + JaCoCo coverage gate: run this before calling work done
./mvnw test                                             # tests only, skips the coverage gate
./mvnw test -Dtest=SubmissionServiceTest                # one test class
./mvnw test -Dtest=BackendApplicationTests#contextLoads # one test method
./mvnw clean package                                    # build jar to target/
```

### Frontend (`frontend/`, React 19, Vite 8, oxlint)

```bash
cd frontend
npm install
npm run dev      # dev server on :5173
npm run lint     # oxlint
npm run build    # production build to dist/
npm run preview  # serve the built output
npm test         # Vitest + React Testing Library, single run
npm run e2e      # Playwright, against a backend and a fake Supabase it starts itself
```

### Mobile (`mobile/`, Expo)

```bash
cd mobile
npm install
npm start        # Expo dev server; scan the QR code with Expo Go
npm test         # jest-expo + React Native Testing Library
npm run lint     # expo lint (eslint)
```

It reads `EXPO_PUBLIC_API_URL` from `mobile/.env` (see `mobile/.env.example`).

### Both at once

VS Code `.vscode/launch.json` defines a **Full Stack** compound launch config that starts the Spring Boot app and `npm run dev` together. Otherwise run the two commands above in separate terminals.

### CI

Two workflows run on every push and pull request. `.github/workflows/ci.yml` has five checks: **backend** (`./mvnw -B verify`, which includes the coverage gate, uploading the JaCoCo report as an artifact), **frontend** (`npm ci`, `npm run lint`, `npm test`, `npm run build`), **mobile** (`npm run lint` and `npm test` in `mobile/`), **e2e** (Playwright against the full stack, uploading its report) and **docker** (builds the backend image and waits for it to answer 401 on `/courses`). On a push to `main`, once backend, frontend, e2e and docker pass, **deploy-backend** and **deploy-frontend** call the Render and Vercel deploy hooks; nothing else deploys. `.github/workflows/frontend.yml` also runs the frontend tests as its own check. Both workflows have status badges in `README.md`.

### Static design-system pages

`index.html`, `demo.html`, `preview/*.html`, `slides/SampleSlides.html`, `ui_kits/*/*.html` are plain static files with no build step. Open them directly, or serve the repo root (`python3 -m http.server`) so the relative `fonts/` and `assets/` paths resolve.

## Architecture

### Frontend

`App.jsx` wraps everything in `AuthProvider` and `TransitionProvider` and routes with `react-router-dom`; the route table is in `App.jsx` itself. `RequireAuth` gates routes by role (`STUDENT` / `ADVISOR`), and `/profiles` sits behind it for any signed-in role. The role comes from `GET /auth/me`, read through `auth/sessionRole.js`, for display only; the backend enforces every rule. Google sign-in (`GoogleSignInButton`, `AuthCallbackPage`, `auth/googleMarker.js`) is described in `docs/google-sign-in.md`. A 401 from the API signs the user out.

All `fetch` calls go through `services/httpClient.js` (the Facade in the pattern register); the service modules beside it in `services/` sit on top of it. `api.js` falls back to the generated fixtures in `src/data/fallback.js` when the backend is unreachable, so a dead API degrades the demo rather than ending it. Signing in and up have no fallback (SCRUM-180): an unreachable server is reported as such, and every session comes from `GET /auth/me`, which also gives the account's email.

### Backend

Layering is `controller/` → `service/` → `repository/` / `model/`, with `config/` for cross-cutting Spring config. The endpoints are the `@*Mapping` annotations in `controller/`; the core ones are `/auth/*`, `/students/{id}`, `/advisors/{id}/dashboard`, `/courses` and full CRUD on `/submissions`.

**Two kinds of data live here, and they behave differently:**

- **The demo profiles are fixtures in memory.** `DemoFixtures` holds them and is stateless; `CurrentProfiles` wears a given name and onboarding state over them. Nothing about a person is shared in memory (SCRUM-190): every student shares the one fixture profile id, so their name comes from their own `users` row and whether they finished the fingerprint is `users.onboarded_at`, set by `POST /students/{id}/fingerprint` for the signed-in user only. The onboarding form's answers and the career goal are in the `student_onboarding` and `student_goals` tables. `AuthService`, `StudentService` and `AdvisorService` build on those.
- **Everything else is in database tables**, created and seeded from `backend/src/main/resources/schema.sql` at startup; that file lists every table (among them `users`, `submissions`, `courses`, the profiles, the student's own records and the course catalogue). Each service reads its tables through a Spring Data JPA repository in `repository/` (for example `SubmissionService` through `SubmissionRepository`, `AppointmentService` through `AppointmentRepository`). The seeds are `INSERT ... WHERE NOT EXISTS` by id, so changing a seed row does not change a database that already has that row. Where they live depends on `DB_URL`: Supabase PostgreSQL when it is set (see `backend/.env.example`), otherwise a local H2 file database at `backend/data/streetcar` (gitignored). `backend/src/test/resources/application.properties` points tests at an in-memory H2 one, so CI needs no Supabase credentials and tests cannot collide with a running dev server or write into local demo data. `schema.sql` has to run on both H2 and PostgreSQL.
- **There are two course sources.** `courses` (`GET /courses`, `CourseService`) is a small seeded table that the website's course page reads. `catalog_courses` and `catalog_sections` (`GET /catalog`, `CatalogService`) hold the Fall 2026 Tulane schedule with RateMyProfessors ratings; the phone's course catalogue and the recommended courses (`RecommendedCourseService`) read them. `config/CatalogImporter` loads them at startup from `catalog/tulane-202630.json` only when the database holds no courses for that term, so to refresh it, delete that term's rows and restart. `backend/scripts/fetch_tulane_catalog.py` rebuilds the JSON.

**Accounts are real; the profiles behind them are not.** `AuthService` signs people up and in through Supabase Auth (`SupabaseAuthClient`) and returns Supabase's own access token; the `users` row holds the Supabase id, name and role, never a new password. `/auth/signup` answers 202 with a message when the email must be confirmed first, and both answer 503 when Supabase is unreachable or its keys are unset. `DemoAccountSeeder` adds the seeded directory (`DirectorySeedData`: other students and alumni, their conversations and applications; no account `DEMO.md` ever listed, no advisor) at startup, then `SupabaseAccountLinker` makes sure each of those ten people (seven alumni, three students, all `@tulane.edu`) can sign in with the shared password `streetcar` (SCRUM-181, reversing SCRUM-174): it creates their Supabase user, confirmed, or sets the email and resets the password of the one they have, and stores its id on their row. It uses the service role key (`SUPABASE_SERVICE_ROLE_KEY`, backend only); without it the start logs one line and skips. It touches only those ten rows, and takes over an existing Supabase user only when it has the person's email (or an alumnus's old `@alumni.tulane.edu` one) and the service role marked it in `app_metadata` (`streetcar_user_id`), never one that merely shares the email. No other Supabase users are created by the backend. `users.password_hash` stays in `schema.sql`, nullable and unwritten; only rows from before Supabase Auth hold a hash. Each role still points at its fixture profile (`AccountRole.fixtureProfileId`), with the signed-in user's name worn over it, so no seeded account has to exist for a dashboard to work. SCRUM-160 removed the shared demo accounts; the e2e run signs up its own in `frontend/e2e/support/accounts-ready.mjs`, against the fake Supabase.

**Every endpoint outside `/auth/login` and `/auth/signup` needs a valid Supabase token**, checked once, by Spring's OAuth2 resource server against the project's JWKS (`SUPABASE_URL`); deleting a submission also needs the ADVISOR role. `SupabaseUserService` finds the `users` row by the token's `sub` (`supabase_id`), creating a STUDENT on first sight, and never by email. The role comes from that row, never from the token; the frontend reads it from `GET /auth/me`.

### Constraints worth knowing before you change things

- **Ports must stay in sync between the frontend and the backend.** Every frontend call goes through `services/httpClient.js`, which reads `VITE_API_URL` and falls back to `http://localhost:8080`; `config/CorsConfig.java` allows the comma-separated `ALLOWED_ORIGINS` (default `http://localhost:5173,http://localhost:5174`), for GET, POST, PUT and DELETE. There is no Vite proxy.
- **Env vars are documented by example files**, `backend/.env.example` (`SUPABASE_URL`, which is required; `SUPABASE_ANON_KEY`, without which the app starts but sign-in answers 503; `SUPABASE_SERVICE_ROLE_KEY`, without which the seeded directory people cannot sign in; plus the optional `DB_URL`, `DB_USERNAME`, `DB_PASSWORD` for Supabase, and `SERVER_ADDRESS`) and `frontend/.env.example` (`VITE_API_URL`). Spring does not load `.env` files; export the variables yourself. The service role key bypasses every rule in the Supabase project: it is for the backend only, never the frontend, the phone app or a commit.
- **The e2e run has its own Supabase.** Playwright starts `frontend/e2e/support/fake-supabase.mjs` on :9998 before the backend, so it needs no credentials. It is for tests only.
- **Coverage is gated.** JaCoCo requires 70% line coverage on `com.streetcar.backend.service`, checked in the `verify` phase. Adding service code without tests fails the build.
- **Model classes are immutable** — records or getter-only POJOs, serialized by Jackson.

### Design system

`colors_and_type.css` is the single source of truth for the static pages: `@font-face` declarations for the three local serif families, a `:root` token block (`--espresso`, `--cream`, `--brass`, `--burgundy`, `--mg-*` Mardi Gras accents, `--font-display/body/label`, `--ease-out`), and a small set of `.sc-*` utility classes. Its font URLs are relative to the repo root, so any consumer must either sit at the root or rewrite those paths.

Reference implementations, in increasing fidelity: `preview/` (one page per design-system facet), `slides/` (editorial slide templates + `deck-stage.js`), `ui_kits/navigator/NavigatorConsole.html` and `ui_kits/student/StudentPortal.html` (the high-fidelity playbill screen mockups).

**Brand rules are strict and enforced by review, not by tooling.** Read `README.md` before writing any user-facing markup **for the static pages**. The non-negotiables: three serifs and never sans (Playfair Display display / Cormorant Garamond italic voice / Cinzel small-caps labels); zero corner radius except pagination dots and the nav pill; no drop shadows or elevation; cream paper backgrounds with the radial gradient plus grain overlay, never solid white; 1px brass hairlines for every border; burgundy as the only UI accent; `cubic-bezier(0.16, 1, 0.3, 1)` for all easing; no emoji, no exclamation points, em-dashes not hyphens (on the static pages only; app copy has no long dashes, below).

The app copy (the React site, the phone app and the API text they show) follows its own rule, set by the product owner on 2026-12-06: no emoji, no exclamation points, and **no long dashes** (no em or en dashes in user-facing text; use a colon, comma, period or parentheses). The em-dash rule above is for the static playbill pages only.

## Product context

`docs/requirements.md` holds the personas (Alex, Sarah), user stories US-1..US-4, use cases UC-1/UC-2, an explicit MVP in/out-of-scope list, and the package and sequence diagrams. `docs/database-plan.md` covers the submissions schema. The class, package and sequence diagrams are in `docs/` as `.drawio` sources with `.png` exports. `docs/refactoring-log.md` and `docs/solid-audit.md` record the refactorings, and the design pattern register is a section of `README.md`.

Check the scope list before adding features — salary predictions, transcript integration, LinkedIn, mobile, and multi-university support are all deliberately out of scope for the graded MVP (the phone app in `mobile/` is Sprint 6 extra credit, outside the MVP). The pitch demo shows some of them anyway; `DEMO.md` explains why that is not a licence to widen the MVP.

## Workflow conventions

Work is tracked as Jira SCRUM tickets. Branches are named `SCRUM-<n>-<kebab-summary>`, commits are `SCRUM-<n>: <Imperative summary>`, and each branch lands on `main` via a pull request. Follow this pattern for new work.

### Task lifecycle — the course checklist

This is a course project, and the instructor prescribes the lifecycle of every task. Sources: the Canvas pages **"Checklist — Working a Task: Backlog to Merge"**, **"Code Reviews"**, **"Practical Guide — Jira Setup"**, **"Practical Guide — GitHub Repository"** and **"Lecture — Scrum: Roles, Events & Artifacts"** in CMPS-3300-01Fa26 Software Studio. Follow it for every ticket, in this order.

**1. Jira — pick up the task**
- Open the active Sprint board, take an unassigned task from **To Do**, and assign it to yourself.
- Move it out of **To Do** before starting work. Note the board's real workflow is **To Do → In Review → Done** — there is no *In Progress* status, though the course checklist names one.

The board: site `streetcarnola.atlassian.net`, project key **SCRUM**, board id **1**. Model a sprint's work one way, as Subtasks under a Feature or as Tasks carrying a sprint label, rather than mixing the two.

**2. Git — do the work**
- **Pull first**, so the branch starts from the latest `main`.
- **Branch**, named after the Jira key: `SCRUM-<n>-<kebab-summary>`.
- **Commit** with the key first: `SCRUM-<n>: <Imperative summary>`. Small, frequent commits beat one large one.
- **Push** the branch.

**3. GitHub — open and merge the PR**
- Open a PR into `main` with a short description of what changed and why, and **request a teammate as reviewer**.
- **At least one approving review is required**, enforced by branch protection, together with **required status checks**. The reviewer reads the **Files changed** tab and submits **Approve** or **Request changes** through **Start a review**, so queued comments post together. Reviews are specific and point at lines; approving without reading the diff defeats the requirement.
- If changes are requested, **fix on the same branch** — same Jira key in the commit message, push, and the PR updates itself. Never open a second PR for the same task.
- Resolve any conflicts.
- Merge only once **approved and status checks pass**, then **delete the branch** using GitHub's prompt.

**4. Jira — close the loop**
- Confirm the commits and PR show as linked on the ticket.
- Drag the ticket to **Done**.
- Pull the updated `main` before starting the next task.

A task is not done when the code works locally. It is done when it is merged to `main`, linked in Jira, and moved to Done.

**What this means for Claude specifically.** Do not approve a PR on the user's behalf when you wrote or amended commits on that branch — the approving review must come from a human who did not write the change, which is the entire point of the requirement. Prepare the work, push the branch, open the PR and report what needs review; leave the approval, and the Jira transitions, to the user or a teammate. Never merge before an approval and green checks exist, and delete the branch after merging.

### Jira conventions

- **The Jira link is mandatory and graded.** Every commit message starts with the task key (`SCRUM-<n>: <Imperative summary>`); that prefix is what links the commit to Jira. A key can be fixed by editing the message before pushing, never after. A task with no linked commits and PR **is not graded as complete**, however finished the code is.
- **Every task carries a title, a description, an assignee and a story-point estimate** before work starts. Points are Fibonacci (1, 2, 3, 5, 8, 13) and measure relative effort, not hours.
- **Each sprint user story is broken into at least three Jira tasks**, split so every teammate touches both backend and frontend work rather than one person owning all the Java and another all the React.
- **Ticket text follows the course's requirements format**: user stories as *As a [persona], I want to [action] so that [benefit]*, with 2–3 acceptance criteria written Given/When/Then.

### Definition of done

A task is done when the code is written, its **unit tests pass**, the PR is **reviewed and merged to `main`**, **CI is green**, the work is **linked in Jira**, and the ticket is moved to **Done**. Work that only runs locally is not done. Commented-out code, comment-only edits and deletions do not count as contribution for the graded task-completion standard.

### Sprint rhythm and deliverables

Sprints run about two weeks, one per course module. The instructor is the product owner and prescribes each sprint's user stories; the Scrum Master role rotates; the **Sprint Review is the TA demo**, not a separate event. Each sprint has four deliverables:

- **Sprint Planning** (team, Canvas text box) — the Jira task keys created for the sprint, each with title, description, assignee and estimate.
- **Task Completion** (individual, Canvas text box) — the tasks you personally finished, each with commit links visible in Jira, the PR link, and a one-to-two-sentence statement of its acceptance criteria. Graded against at least four qualifying tasks.
- **Sprint Review** (team, Canvas text box) — the completed task keys and links to the artifacts, plus a live TA demo of the working software.
- **Retrospective** — Start / Stop / Continue with at least one concrete action item, written up as `docs/sprint<n>-retro.md`.

**Code and documents go to GitHub, never to Canvas.** Canvas takes quiz answers and these text-box submissions only; attaching files or pasting code there is explicitly called out as wrong.

### Code smells and refactoring

The reference for code smells is **[refactoring.guru/refactoring/smells](https://refactoring.guru/refactoring/smells)**. Name each smell the way that catalogue does (Long Method, Large Class, Duplicate Code, Feature Envy, Data Clumps, and so on), and link the smell's page in its `docs/refactoring-log.md` entry.

**Never force a smell.** A refactoring ticket fixes a smell that is actually in the code, and fixes it in proportion to its size. Before starting one:

- Open the code and confirm the smell is there as the ticket describes. Tickets are written ahead of the work and can be wrong or out of date.
- If the smell is not there, or is too small to be worth a change, do not invent one and do not reshape working code to fit the ticket. Say so on the ticket and pick a different smell that is real.
- Keep the fix as small as the smell. Don't add layers, interfaces or patterns the code doesn't need just to show a refactoring mechanic.
- Prove that behavior is unchanged. Write or confirm tests that pass on the old code, keep them unchanged through the refactor, and where possible compare the live output before and after.

### Standing project requirements

These are graded across the whole semester, not per sprint: authentication and authorization with at least two roles enforced in both layers; full CRUD on a core resource through the API and the UI; a PostgreSQL database via JPA; **≥70% line coverage on service classes**; a CI pipeline running tests on every push; class, package and sequence diagrams kept **updated each module**; a refactoring log with at least five before/after entries and commit links; and a design-pattern register of at least three patterns documented in `README.md` with rationale.

Test conventions the course grades: every test is written **Arrange-Act-Assert**, backend service tests isolate the service (Mockito mocks where a dependency would otherwise be real), and frontend components get **Vitest** plus React Testing Library — one render test and one interaction test each, in a `*.test.jsx` file beside the component, run by an `npm test` script and by their own `.github/workflows/frontend.yml`. Every page in `pages/` has its tests, as do `auth/` and a few components (`ConnectionNotice`, `GoogleSignInButton`, `SubmissionFields`). The dashboard section components under `components/student/` and `components/advisor/` are covered only through their pages' tests. End-to-end tests live in `frontend/e2e/`, one spec per person (`student.michael.spec.js`, `advisor.qixuan.spec.js`).

Two knowing divergences from the course guides, both fine but worth not "correcting" by accident: the course toolchain guide specifies **Java 21** while this project targets **Java 17** in both `pom.xml` and CI, and the course expects **PostgreSQL** while local runs and tests without `DB_URL` fall back to **H2**. Supabase PostgreSQL is the real database; H2 keeps the demo and CI working without credentials.

`.claude/` is gitignored except `.claude/skills/`, which holds shared team skills (such as `/scrum-init`) so everyone gets them from `main`. This `CLAUDE.md` is tracked.
