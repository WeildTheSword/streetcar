# StreetCar Design System

[![CI](https://github.com/WeildTheSword/streetcar/actions/workflows/ci.yml/badge.svg)](https://github.com/WeildTheSword/streetcar/actions/workflows/ci.yml)
[![Frontend Tests](https://github.com/WeildTheSword/streetcar/actions/workflows/frontend.yml/badge.svg)](https://github.com/WeildTheSword/streetcar/actions/workflows/frontend.yml)

> Heritage editorial identity for an AI-powered career navigation platform — built for Tulane University.

StreetCar transforms fragmented university data (transcripts, degree audits, alumni outcomes, hiring data) into real-time, outcome-driven guidance for students and career advisors. It builds "career fingerprints" that power course planning, alumni introductions, and data-backed career decisions — inside a FERPA-safe perimeter as a school-official contractor.

This design system preserves the product's **playbill / old-world New Orleans** identity: cream paper, brass hairlines, espresso ink, burgundy italic voice, and three serifs working in concert — never sans.

---

## Tagline
> **NOLA Roots. Global Hustle.** — Bringing students to their destination.

---

## Products

1. **StreetCar Pitch Deck (Web)** — 12-slide animated narrative (1920×1080), the primary artifact so far. Cover → Problem → Truths → Tulane Already Knows → Navigator's Day → Navigator's OS → Knowledge Bank → MVP Modules → Validated → FERPA → NOLA → Ask.
2. **Navigator Console** (*envisioned*) — the career-consultant-facing product: student lookup, pre-briefs before appointments, alumni radar, session recap auto-log, geo-match.
3. **Student-facing Opt-In** (*envisioned*) — personalized course paths, alumni introductions, role-ready skill tracks.

Only product #1 has shipped code. Products #2 and #3 are mocked in `ui_kits/` as high-fidelity prototypes informed by the pitch deck's vocabulary.

---

## Sources

- **GitHub repo** — `WeildTheSword/streetcar@main`
  - `PitchDeck_Web/` — the animated 12-slide deck (index.html, style.css, app.js)
  - `BrandAssets/Professionalpngs/` — logos, generative brand PNGs (fingerprint, oak tree, band, drama masks, etc.)
  - `BrandAssets/SVG Illustrations/` — line-art engravings (cathedral, compass-rose, fleur-de-lis, gas-lantern, king-cake, mardi-gras-mask, steamboat, trumpet, streetcar-route, live-oak, magnolia, wrought-iron-balcony)
  - `Context/` — SCQA, claims-verdict, evidence base, FERPA framing, Tulane advising problems
- **Figma file** (`Untitled.fig`) — 12 pages of generative brand imagery (mostly the `Professionalpngs` source materials). UI screens are not yet in Figma.
- **Uploaded assets** — the TTF font files for Playfair Display, Cormorant Garamond, and Cinzel; PNG brand art; SVG illustrations.

---

## CONTENT FUNDAMENTALS

**Voice.** Confident, restrained, literary. Language borrows from old print advertising and private-club prospectuses — "a wager on character," "est.," "the first job is a ten-year bet." It is editorial, never startup-y.

**Sentence shape.** Short, declarative, confident. Em-dashes and single-period sentence fragments are welcome. Rhetorical pairs and triads are common: "One handshake. $160K of debt. A banking offer." or "Unified. FERPA-safe. Built for Tulane."

**Person.** Prefer the institutional third person ("Streetcar does X"). Direct address ("you") is reserved for product CTAs, rarely in editorial copy. "We" appears in the founder / ask context only.

**Casing.**
- Headlines: Title Case, Playfair 700–900.
- Eyebrows / labels / page numbers: `ALL CAPS` with ~0.3–0.5em letter-spacing (Cinzel small-caps).
- Subtitles / pull-quotes: sentence case, italic, burgundy (Cormorant Garamond italic).
- Numerals are editorial: "Three Hiring Truths," not "3 Hiring Truths." Roman numerals (I. II. III.) for numbered lists.

**Punctuation.** Em-dashes — like this — not hyphens. Curly quotes " " always. No exclamation points. No emoji, ever. No ampersands except in proper nouns. Use `·` (middle dot) as a separator in eyebrows and metadata (`Tulane University Pilot · New Orleans, LA`).

**Numbers.** Big stats are the hero — format cleanly ($5K, 42.5%, $60–70K). Use en-dashes for ranges. Always cite a source in a Cinzel small-caps caption beneath the number (`NY FED · Q4 2025`).

**Forbidden.**
- Emoji. Ever. Even in error states.
- Exclamation points.
- Startup filler: "unleash," "supercharge," "reimagine," "game-changing."
- Rounded-corner UI chrome and drop-shadow cards.
- Three Mardi Gras accents at once — use one accent color at a time, max.

**Specimen lines** (pulled from shipped copy):
- "The first job is a ten-year bet — and most graduates lose it."
- "One read-only layer above every Tulane career system."
- "Career consultants help navigate. Streetcar is the map."
- "In one school. Once a year. By hand."
- "One student. One profile. Every signal."

---

## VISUAL FOUNDATIONS

**Palette.**
Cream paper (`#F5EDE0` base, `#FAF4E8` highlight, `#E8DCC4` tint) as the *only* background color. Espresso (`#2A1A12`) and ink (`#1C120C`) for primary text. Brass (`#B8935A` / deep `#8A6B3C`) for every hairline, rule, border, Cinzel label, and numeric caption. Burgundy (`#5A1F2B`) is the single editorial accent — italic pull-quotes, big numerals, emphasis. Muted tan (`#6E5A48`) for supporting text. Mardi Gras purple / green / gold appear only on illustrations, never in UI chrome, and never more than one at a time.

**Typography.** Three serifs, in strict assignment — never sans:
- **Playfair Display 800–900** — display headlines, stat numerals. Tight tracking, letter-spacing 0.01–0.025em.
- **Cormorant Garamond italic 500** — subtitles, pull-quotes, human voice, card bodies. Line-height 1.3–1.45.
- **Cinzel 500** (small-caps) — labels, eyebrows, numeric captions, page numbers, brand marks. `text-transform: uppercase` with 0.3–0.55em letter-spacing.

**Spacing.** Generous. 4-based scale (4/8/12/16/24/32/48/64/96 px). Slide margins 110px. Between sections: 60–80px. Card padding: 22–32px. Whitespace is the compositional tool.

**Backgrounds.** Radial cream gradient: `radial-gradient(ellipse at 50% 45%, #FAF4E8 0%, #F5EDE0 55%, #E8DCC4 100%)` — every surface. A subtle SVG fractal-noise grain overlay at 0.09 opacity, `mix-blend-mode: overlay`. No solid colors. No photography, except for atmospheric PNG brand art used at 10–20% opacity as section ornaments.

**Borders.** Thin 1px brass (`#B8935A`) hairlines. Double-rule playbill frames: 60px-inset outer rule at 0.55 opacity + 72px-inset inner rule at 0.22 opacity. No rounded corners anywhere in UI chrome. No drop shadows, no inner shadows, no elevation.

**Cards.** Flat. `1px solid var(--brass)` border, `rgba(255,255,255,0.4)` white-wash fill over cream, 18–32px padding. Sharp corners. Section headers can tab out of the border with a "cartouche" — an absolutely-positioned Cinzel label overlapping the top edge, with `background: var(--cream)` and a 12–14px horizontal pad to create a cut-out effect.

**Animation.** All easing is `cubic-bezier(0.16, 1, 0.3, 1)` — the signature slow exit curve. Staggered rise-fade entrances (`translateY(18px) + opacity 0 → 1`) at 900–1200ms with 150–200ms delay increments. Ring draws from 0 to fill-percentage in 1600ms. Number counters tick over 1500ms with cubic ease-out. No bounces, no springs, no parallax.

**Hover states.** Brass arrow buttons: background → brass, foreground → cream, scale(1.08). Cards: no hover treatment (editorial surfaces, not interactive). Links in copy: underline on hover, stays burgundy. Dots in pagers: scale(1.45) + burgundy fill when active.

**Press states.** No visual feedback beyond native focus ring. The design is editorial — kinetic feedback is reserved for real controls (arrows, dots, toggles).

**Transparency & blur.** Nav chrome: `background: rgba(42,26,18,0.07)` + `backdrop-filter: blur(8px)` — used ONLY on floating overlays. Card fills: `rgba(255,255,255,0.4)`. Never used to layer UI on photography.

**Corner radii.** **Zero.** The only exception is pagination dots and the nav pill (`border-radius: 999px`), which earn their roundness by being anachronistic UI chrome the user expects.

**Imagery color vibe.** Warm, never cool. Sepia-adjacent. Line-art engravings in espresso ink with optional single-color Mardi Gras accent. PNG brand art (fingerprint, oak tree, band) is full-color but sepia-toned, used at 10–30% opacity as section ornaments.

**Layout rules.** Centered compositions dominate. Asymmetric 2-column splits (1.25fr : 1fr) for comparison layouts. Numbered sections with Roman numerals. Every slide has: chapter mark (top center), big title (center), italic subtitle (center), content, brand mark (bottom-left), page number (bottom-right, Cinzel). Fixed 1920×1080 scaled with `transform: scale()`; nav chrome lives outside the scaled canvas.

---

## ICONOGRAPHY

**Philosophy.** Icons are line-art engravings. No filled shapes, no duotone, no emoji, no rounded utility icons. Every icon reads like a copper-plate engraving from a 19th-century streetcar schedule.

**Three tiers.**
1. **Hero illustrations** — SVG engravings at 560×560 in a 600 viewBox. Espresso primary stroke (`#2A1A12`, 2.4px round cap/join), brass-deep secondary hatch (`#8A6B3C`, 1.2px), muted fine detail (`#6E5A48`, 0.9px, 4–6px spacing). Optionally wrapped in a double-rule brass cartouche. See `assets/illustrations/` — cathedral, compass-rose, fleur-de-lis, gas-lantern, king-cake, live-oak, magnolia, mardi-gras-mask, steamboat, streetcar-route, trumpet, wrought-iron-balcony.
2. **UI icons** — inline SVG, 32–52px, `stroke: currentColor`, `stroke-width: 1.5–1.6`, `stroke-linecap: round`, `stroke-linejoin: round`, no fills. Coloured with `color: var(--brass-deep)` or `color: var(--burgundy)`. Never Heroicons, never Lucide — the geometry is custom (circle + hand-ticked hatch). Samples are inline in `PitchDeck_Web/index.html` (Module, Knowledge Bank, Ask sections); the UI kits reuse them.
3. **Brand PNGs** — full-color sepia-toned illustrations (`assets/Fingerprint.png`, `assets/OakTree.png`, `assets/Band.png`, `assets/DramaMasks.png`, `assets/Flower.png`, `assets/Hearts.png`, `assets/MarriedCouple.png`, `assets/12twentylogo.png`). Used full-bleed at reduced opacity for section ornaments — never as literal product iconography.

**Logo.** `assets/StreetcarLogo.png` — engraved streetcar with "STREETCAR" wordmark in display serif, fleur-de-lis divider, tagline "BRINGING STUDENTS TO THEIR DESTINATION" in Cinzel small-caps.

**Emoji.** Never. Unicode dingbats (`◈ ∞ ⚜ ·`) are permitted as typographic ornaments in Cinzel labels when a glyph fits the editorial vocabulary (coat-of-arms lozenges, middle dots).

**Substitutions.** None needed — all icons and illustrations are first-party. If a new icon is required, hand-author SVG to the _style.md rules in `assets/illustrations/` (preserved as reference).

---

## Index — root manifest

| File / folder | Purpose |
|---|---|
| `README.md` | This file — brand, content, visual, iconography guidelines |
| `SKILL.md` | Claude Code skill manifest — invoke-ready design brief |
| `colors_and_type.css` | CSS variables + `@font-face` + semantic element styles |
| `fonts/` | Playfair Display, Cormorant Garamond, Cinzel TTFs |
| `assets/` | Logo, PNG brand art, `illustrations/` SVG engravings |
| `preview/` | Design-system review cards (registered assets) |
| `ui_kits/navigator/` | Navigator Console UI kit (consultant-facing) |
| `ui_kits/student/` | Student-facing portal UI kit |
| `slides/` | Editorial slide templates (Title, BigStat, Comparison, Quote, Modules, Ask) |

---

## Font substitutions

None. All three families (Playfair Display v40, Cormorant Garamond v21, Cinzel v26) are shipped as local TTFs in `fonts/`. On environments without local font loading, the stack falls back to Didot → Bodoni MT → Georgia (display), EB Garamond → Georgia (body), Trajan Pro → Optima → Georgia (labels).

---

## Quick-start

```html
<link rel="stylesheet" href="colors_and_type.css">
<body class="sc-body sc-paper">
  <div class="sc-eyebrow">Chapter One</div>
  <h1 class="sc-h1">The First Job Is a Ten-Year Bet</h1>
  <p class="sc-italic">And most graduates lose it.</p>
  <hr class="sc-rule">
</body>
```

---

## Live app and deployment

- **Site:** https://streetcar-nola.vercel.app (create an account with Get started; [`DEMO.md`](DEMO.md) has the walkthrough)
- **API:** https://streetcar-backend.onrender.com (every route outside `/auth/**` answers 401 without a token)

| Piece | Host | Configured with (names only) |
|---|---|---|
| React SPA (`frontend/`) | Vercel, project `streetcar-nola` | `VITE_API_URL`, `VITE_SUPABASE_URL` |
| Spring Boot API (`backend/Dockerfile`, [`render.yaml`](render.yaml)) | Render, web service `streetcar-backend` | `DB_URL`, `DB_USERNAME`, `DB_PASSWORD`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `ALLOWED_ORIGINS` |
| Database and sign-in | Supabase (PostgreSQL and Supabase Auth, with Google as a provider) | set in the Supabase dashboard |

**How a deploy happens.** Neither host deploys on its own. A push to `main` runs [`ci.yml`](.github/workflows/ci.yml); once the backend tests and coverage gate, the frontend lint, tests and build, the Docker image check and the Playwright run all pass, the `deploy-backend` and `deploy-frontend` jobs POST the Render and Vercel deploy hooks, kept as the GitHub secrets `RENDER_DEPLOY_HOOK_URL` and `VERCEL_DEPLOY_HOOK_URL`. A red check means nothing ships.

**Checked on the live site, 2026-12-05.** Signed in through Supabase Auth as the demo student (an account that no longer exists), a submission was created and then edited, and the student's list showed only their own submissions, with no Delete. Signed in as the demo advisor, the list showed every submission with Delete, and deleting the test submission removed it from Supabase. "Continue with Google" appears on the sign-in page.

**Coverage.** `./mvnw verify` on 2026-12-05, with Supabase sign-in merged: service line coverage 99.8% (898 of 900 lines in `com.streetcar.backend.service`), against the 70% gate.

[`docs/deployment.md`](docs/deployment.md) has the one-time setup and what was checked on the live services; [`docs/google-sign-in.md`](docs/google-sign-in.md) covers the Google and Supabase Auth configuration, and [`docs/apple-sign-in.md`](docs/apple-sign-in.md) what Apple sign-in needs.

---

## Mobile

The phone app lives in [`mobile/`](mobile/) — an Expo Router app that talks to the same Spring Boot API as the web app. It signs in through `POST /auth/login`, keeps the token in the device keychain (SecureStore), and opens the student or advisor home for the signed-in role. Any 401 on a data request signs the user out and clears the stored token.

**Run it in Expo Go**

1. Install **Expo Go** on your phone (App Store or Google Play).
2. Copy `mobile/.env.example` to `mobile/.env` and set `EXPO_PUBLIC_API_URL` to the live Render backend, with no trailing slash.
3. From `mobile/`, run `npm install`, then `npm start` (or `npm run tunnel` when the phone is not on the same network).
4. Scan the QR code the terminal prints — the Camera app on iOS, the Expo Go app on Android.
5. Create an account with Get started. There are no shared demo accounts; [`DEMO.md`](DEMO.md) explains how to make an advisor.

Run `npm test` from `mobile/` to run the app's tests once (jest-expo and React Native Testing Library); they never contact a real API.

The QR code is generated per session, so none is committed here. The team demos the app live on its own phones at the Final Presentation.

---

## Design pattern register

Design patterns used in the app (`backend/` and `frontend/`), where each one lives, and why it was chosen. Add a row whenever a pattern is introduced.

| Pattern | Where | Why |
|---|---|---|
| **Repository** | `backend/.../repository/CourseRepository.java`, used by `CourseService` (SCRUM-60), and implemented by Spring Data JPA against the `courses` table since SCRUM-86 | Keeps *where courses are stored* apart from *what the service does with them*. The catalogue started in memory; moving it to the database replaced the implementation behind the interface and left `CourseService` alone, which is the point of the pattern. It also lets `CourseServiceTest` run against a Mockito mock instead of the real catalogue. |
| **Dependency Injection** | Constructor injection throughout `backend/.../service/` and `controller/` (for example `CourseService(CourseRepository)`) | Classes are given their collaborators by Spring rather than creating them. That is what makes the Repository swap above possible, and it lets each unit test pass in a fresh or fake collaborator. |
| **Provider (React Context)** | `frontend/src/auth/`: `AuthProvider` supplies the session through `AuthContext`, and components read it with `useAuth()` | The signed-in session is needed by the route guard (`RequireAuth`) and many pages. One provider owns it and its `sessionStorage` persistence, so it isn't passed down through props or read from storage in several places. |
| **Facade** | `frontend/src/services/httpClient.js`, called by `api.js`, `courseService.js` and `submissionService.js` (SCRUM-71, [`6b359c4`](https://github.com/WeildTheSword/streetcar/commit/6b359c4)) | The three service modules each called `fetch` themselves, each with its own copy of the base URL (two hardcoded `localhost:8080`, one read `VITE_API_URL`), JSON header, status check and 204 handling. Changing the API address meant editing three files, and `VITE_API_URL` only worked for submissions. `httpClient` puts one small `request` function in front of `fetch`, and the services call it. A Facade fits better than a shared base class: the services stay plain functions, and each one still turns errors into its own messages. |
| **Strategy** | `backend/.../service/AccountRole.java`, one strategy per role (`STUDENT`, `ADVISOR`), used by `AuthService` (SCRUM-72, [`e7a00dd`](https://github.com/WeildTheSword/streetcar/commit/e7a00dd)) | `AuthService` decided role behaviour with four separate conditionals: three ternaries in `signUp` for the role name, fixture profile and subtitle, and a `!"STUDENT".equals(role)` check for onboarding in `toResponse`. One role's behaviour was spread over four lines, and adding a role meant finding every one. Each `AccountRole` now carries its fixture profile, default subtitle and onboarding rule, and `AuthService` asks the role. An enum with per-constant behaviour was chosen over separate strategy classes because the set of roles is closed and small, and the enum also gives the lookup from the role a request sends. |

## Refactoring log

For more specific information, see the [refactoring log](docs/refactoring-log.md) in our docs. It lists each refactoring with the code before and after and the commit that made it.
