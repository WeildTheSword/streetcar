# Deployment

StreetCar runs as three hosted pieces:

```
Browser ──> Vercel (React SPA, frontend/) ──> Render (Spring Boot API, backend/Dockerfile) ──> Supabase (PostgreSQL)
```

- **Vercel** serves the static build of `frontend/`. `frontend/vercel.json` sets the Vite build, rewrites every path to `/index.html` so deep links like `/student` work, and turns off Git auto-deploys.
- **Render** runs the backend from `backend/Dockerfile`, described by the Blueprint in `render.yaml`. Render sets `PORT`; the image sets `SERVER_ADDRESS=0.0.0.0`. Auto-deploy is off.
- **Supabase** holds the database and, through Supabase Auth, the passwords. The backend signs people up and in there and checks its tokens. The backend reaches it through `DB_URL`, `DB_USERNAME` and `DB_PASSWORD` (see `backend/.env.example` for the Session pooler format).

## Live services

| Piece | Where | URL |
|---|---|---|
| API | Render web service `streetcar-backend` (Docker, Oregon, free plan, Blueprint managed, auto-deploy off) | https://streetcar-backend.onrender.com |
| Site | Vercel project `streetcar-nola` (Git deploys off) | https://streetcar-nola.vercel.app |
| Database and auth | Supabase project `streetcar` | the Supabase dashboard |

Render's environment holds `DB_URL`, `DB_USERNAME` and `DB_PASSWORD` (the Supabase Session pooler), `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `ANTHROPIC_API_KEY` and `ALLOWED_ORIGINS`. Its deploy hook is the GitHub secret `RENDER_DEPLOY_HOOK_URL`. None of these values is in the repository.

**Checked on 2026-12-05 (SCRUM-98)**

- `GET https://streetcar-backend.onrender.com/courses` with no token answers 401: the service is up and the security filter is in front of it.
- Supabase's Table Editor lists the tables `schema.sql` creates (`users`, `submissions`, `courses`, `student_profiles`, `alumni_profiles`, `appointments`, `conversations`, `applications`, `resumes`, `catalog_courses`, `catalog_sections`, `saved_courses`, `student_goals`, `completed_courses`, `advisor_emails`, `user_characters`), and `users` holds both `DEMO.md` accounts.
- Submission 9 ("Sprint 6 UI check", edited in the live UI) was written through the deployed app and is still in Supabase after the Render deploys of Dec 1 and Dec 5, so rows survive a restart.
- A search of the whole Git history finds no Supabase password or key, JWT secret, Google client secret or deploy hook URL.

## How a deploy happens

Every push and pull request runs `.github/workflows/ci.yml`: the `backend` job (tests and coverage gate), the `frontend` job (lint, tests, build), the `e2e` job (Playwright against the full stack) and the `docker` job (builds the image, runs it, and expects `GET /courses` to answer 401). On a push to `main`, once those four pass, `deploy-backend` and `deploy-frontend` POST the Render and Vercel deploy hooks. Neither host deploys on its own, so nothing reaches production without green checks.

Until the hook secrets exist, the deploy jobs pass with a "deploy skipped" notice.

## One-time setup

These steps need dashboard access and are done once by a person.

1. **Create the Render service.** In Render, choose **New > Blueprint**, connect this GitHub repository, and select `render.yaml`. Render asks for each `sync: false` value:
   - `DB_URL`, `DB_USERNAME`, `DB_PASSWORD`: the Supabase Session pooler JDBC URL, user and password.
   - `SUPABASE_URL`: the Supabase project URL, `https://<project-ref>.supabase.co`. Tokens are checked against its public keys.
   - `SUPABASE_ANON_KEY`: the project's anon key. Sign-up and sign-in go through Supabase Auth with it.
   - `SUPABASE_SERVICE_ROLE_KEY`: the project's service role key, which links the accounts the app seeds, and no others, to Supabase users at startup. It bypasses every rule in the project: set it on Render only, never in Vercel, the frontend or a commit.
   - `ANTHROPIC_API_KEY`: an Anthropic API key. Claude reads the degree audit PDFs students upload with it. Optional: without it the app starts and uploading an audit answers 503 with "Reading degree audits is not set up on this server." It is a billable credential: set it on Render only, never in Vercel, the frontend, the phone app or a commit.
   - `ALLOWED_ORIGINS`: the Vercel production URL, e.g. `https://streetcar.vercel.app` (comma-separate several).

   Note the service URL, e.g. `https://streetcar-backend.onrender.com`.
2. **Create the Render deploy hook.** Service **Settings > Deploy Hook**, copy the URL.
3. **Create the Vercel project.** **Add New > Project**, import this repository, and set **Root Directory** to `frontend`. `vercel.json` supplies the build settings.
4. **Set `VITE_API_URL` in Vercel.** **Project Settings > Environment Variables**, for Production: the Render URL from step 1, with no trailing slash. Vite bakes it in at build time, so redeploy after changing it.
5. **Create the Vercel deploy hook.** **Project Settings > Git > Deploy Hooks**, branch `main`, copy the URL.
6. **Add both hooks as GitHub secrets.** Repository **Settings > Secrets and variables > Actions**: `RENDER_DEPLOY_HOOK_URL` and `VERCEL_DEPLOY_HOOK_URL`. A deploy hook URL is a credential: anyone holding it can trigger a deploy, so never commit or paste it anywhere else.
7. **Check it.** Push to `main` (or re-run CI on `main`) and confirm both deploy jobs log "deploy triggered" and a new deploy appears on each host. Confirm Vercel did not also start a Git deploy.

## Moving accounts to Supabase Auth

The first start with `SUPABASE_SERVICE_ROLE_KEY` set gives each account the app seeds itself (the `DEMO.md` accounts and the directory) a Supabase user with the same password, saves its id and clears the hash. Accounts that fail are logged by row id and tried again at the next start. One warning needs a person: "Did not link users row" means someone else already signed up to Supabase with that email, and that row stays unlinked until the Supabase user is removed.

- Self-registered accounts are not linked. Linking marks an email as confirmed in Supabase, and nobody verified theirs. A row is linked only while its email, role, name and password are all still the seeded ones, so a sign-up that took a seeded email with other details is left alone too. The start logs how many rows it left, without their emails, and those accounts cannot sign in.
- Turn email confirmation on in Supabase (**Authentication > Sign In / Providers > Email > Confirm email**) before enabling Google. Supabase signs a Google user into an existing user with the same confirmed email, and with confirmation off every sign-up counts as confirmed, including one under someone else's address.
- Link only against the shared database. A backend on a local H2 file with the real service role key would create the demo users for its own row ids, and the shared rows could then not be linked.
- With email confirmation on in Supabase, `/auth/signup` answers 202 and the person confirms before signing in.
- Clearing the hashes is one-way: a version from before this change cannot sign a linked account in.
- `users.password_hash` is still in `schema.sql`. Drop it only once no row has a hash, which self-registered rows from before this change keep.

## CORS

`config/CorsConfig.java` reads `ALLOWED_ORIGINS` (comma-separated, defaulting to the two Vite dev ports) and always adds the Capacitor app origins (`capacitor://localhost`, `https://localhost`, `http://localhost`).

## Notes

- The Render free plan sleeps after inactivity; the first request after a sleep takes up to a minute. Open the API URL shortly before a demo.
- Without `DB_URL` the container falls back to an H2 file inside the container, which Render discards on every deploy. Always set the Supabase values.
- To build the image locally: `docker build -t streetcar-backend backend`, then `docker run -p 9000:9000 -e PORT=9000 -e SUPABASE_URL=<project URL> -e SUPABASE_ANON_KEY streetcar-backend`. The last one is passed through from your shell.
