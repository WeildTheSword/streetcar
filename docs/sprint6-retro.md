# Sprint 6 retrospective — Module 6, Deploy to Production

**Sprint:** Sprint 6, Nov 17 to Dec 5, 2026 · **Team:** Michael Weild, Qixuan Liu · **Sprint Review (TA demo):** Dec 1, scored 70/70

## What happened

The required story shipped. The API runs on Render from a Docker image, the site runs on Vercel, both use Supabase PostgreSQL, and GitHub Actions deploys them only after the backend, frontend, Docker and Playwright jobs pass ([#52](https://github.com/WeildTheSword/streetcar/pull/52), SCRUM-97, 101 and 103). All four extra-credit stories were built as well: Playwright tests in CI ([#53](https://github.com/WeildTheSword/streetcar/pull/53), [#59](https://github.com/WeildTheSword/streetcar/pull/59)), the Expo mobile app ([#56](https://github.com/WeildTheSword/streetcar/pull/56), [#60](https://github.com/WeildTheSword/streetcar/pull/60)), advisors working from real records ([#48](https://github.com/WeildTheSword/streetcar/pull/48), [#51](https://github.com/WeildTheSword/streetcar/pull/51)), and Google sign-in through Supabase Auth ([#61](https://github.com/WeildTheSword/streetcar/pull/61)). Nineteen PRs merged, from [#49](https://github.com/WeildTheSword/streetcar/pull/49) to [#68](https://github.com/WeildTheSword/streetcar/pull/68). [#57](https://github.com/WeildTheSword/streetcar/pull/57) was closed because its commits went in with #61.

The work came in three bursts. Six PRs merged on Nov 17 and four on Nov 30, and the other nine landed between Dec 1 and Dec 5. Nothing merged from Nov 18 to Nov 29.

The Supabase sign-in change (#61) was ready on Dec 1 but stayed open until Dec 5. Once merged, the backend accepts only Supabase tokens, so it could not go live before Render had the three Supabase variables and someone had signed in against the real project. Those steps depended on SCRUM-98 and SCRUM-116, which were still open at the end of the sprint. They were reassigned from Qixuan to Michael and finished on Dec 5, together with SCRUM-104. Publishing the Google app for any account then needed a privacy policy page that nobody had planned for, which became SCRUM-129 ([#67](https://github.com/WeildTheSword/streetcar/pull/67)).

Three PRs (#64 to #66) were stacked on #61's branch. When #61 merged with `--delete-branch`, GitHub closed all three. They had to be reopened after re-pushing that branch and retargeted to `main`.

The extra-credit work was finished by Nov 30, but its Canvas text submissions were not made until Dec 5.

## Sprint 5 action items

| # | Action | Result |
|---|---|---|
| 1 | Qixuan walks the Module 6 Sprint Review rubric against `main` and the live app by Nov 30, in the PR for SCRUM-104 | **Partly met.** The rubric was checked against the live app on Dec 1, before the demo. Michael did it rather than Qixuan, and SCRUM-104's PR ([#66](https://github.com/WeildTheSword/streetcar/pull/66)) only landed on Dec 5. |
| 2 | Review each other's PRs within one day, and say so in the PR when merging without approval | **Partly met.** Michael reviewed all four of Qixuan's PRs (#55, #56, #58, #59) and approved them the same day. Michael's fifteen PRs all merged without a review. |
| 3 | Land SCRUM-97 before SCRUM-98 and SCRUM-103 | **Met.** SCRUM-97 and SCRUM-103 landed together in #52 on Nov 17, and SCRUM-98 followed. |

## Start

- **Put configuration tasks on the board's critical path.** SCRUM-116 (Google and Supabase settings) and SCRUM-98 (Render variables) involved no code, but #61 could not merge without them. List what a PR needs before deploy in the PR, and put those tickets first in the sprint.
- **Submit Canvas text the day the work merges.** The extra-credit text for Playwright, mobile and Google sign-in waited about a week after the work landed.
- **Retarget stacked PRs to `main` before merging their base.** Alternatively, merge the base without `--delete-branch` and delete the branch afterwards.

## Stop

- **Leaving a sprint's tasks untouched until the last day.** Three tickets (SCRUM-98, 104, 116) were still open on Dec 5 and had to be reassigned so the sprint could close.
- **Merging our own PRs with no review as the default.** This repeats the Sprint 5 Stop item. Fifteen of nineteen PRs had no approving review.

## Continue

- Test-gated deploys: CI runs the backend, frontend, Docker and Playwright jobs, and only then deploys to Render and Vercel.
- Checking the live app, not just CI, before calling a story done. The SCRUM-98 and SCRUM-104 checks confirmed that data survives redeploys and that only advisors can delete, and recorded both in `docs/deployment.md` and the README.
- Keeping secrets out of the repository. Keys live only in Render, Vercel and Supabase, and the docs name the variables, never their values.

## Action items

| # | Action | Owner | Due |
|---|---|---|---|
| 1 | Run the Expo app in Expo Go against the live backend now that sign-in goes through Supabase, on both of our phones | Michael and Qixuan | before the Final Presentation |
| 2 | Rehearse the Final Presentation demo on the live site: wake the Render API first, sign in with Google and with both demo accounts, and run create, edit and delete | Michael and Qixuan | before the Final Presentation |
| 3 | Review each other's PRs for any change after Dec 5. Merge without approval only when the other person has said they can't review, and say so in the PR | Michael and Qixuan | every PR from Dec 6 |
