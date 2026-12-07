# Google sign-in

1. **Leave.** `GoogleSignInButton` stores a one-time marker in `sessionStorage` and navigates the browser
   to `VITE_SUPABASE_URL/auth/v1/authorize?provider=google&redirect_to=<app origin>/auth/callback`. It is
   the only place React touches a Supabase URL, and it is not shown when that variable is unset.
2. **Google.** The user signs in on Google's page. Supabase handles the exchange and sends the browser
   back to `/auth/callback` with the access token in the URL fragment, which browsers never send to a server.
3. **Return.** `AuthCallbackPage` first removes the fragment from the address bar, then uses up the
   marker. With no marker, an error, or no token, it signs nobody in. The marker is what stops a crafted
   link from signing someone into another person's account.
4. **Ask who it is.** The token goes into `httpClient` and the app calls `GET /auth/me`, then keeps the
   role and profile that come back. If the call fails, the token is dropped and nobody is signed in.

Email and password sign-in joins at step 4. The frontend never reads a role out of a token, because the
`role` claim in a Supabase token is always `authenticated`.

**Verification happens in one place: the backend checks every token against Supabase's JWKS**
(`SecurityConfig` and `SupabaseTokenConverter`). Nothing in React verifies or decodes a token, and the
role it keeps only decides what to show.

Setup: list each app origin's `/auth/callback` under Redirect URLs in Supabase, and set
`VITE_SUPABASE_URL` (see `frontend/.env.example`).

## Configuration (SCRUM-116)

What is configured outside the repository, and where. No client secret or key is committed; each lives
only in the dashboard named.

**Google Cloud Console** (Google Auth Platform, in a Google Cloud project of its own named "StreetCar")
- An OAuth client of type **Web application**, named "StreetCar Supabase Auth".
- Authorized redirect URI: `https://<project-ref>.supabase.co/auth/v1/callback`, the callback Supabase
  shows under its Google provider. No JavaScript origins are needed: the browser only ever talks to
  Supabase, never to Google directly.
- The app is published (**Audience > Publishing status: In production**, user type External), so any
  Google account can sign in. Publishing needed the Branding page to link a home page
  (`https://streetcar-nola.vercel.app`) and a privacy policy (`/privacy.html`, served from
  `frontend/public/privacy.html`), with `streetcar-nola.vercel.app` and the Supabase project's domain as
  authorized domains.
- It asks only for `email` and `profile`, so it needs no Google review. Google's account picker says
  "continue to `<project-ref>.supabase.co`" rather than "StreetCar"; showing the app name needs brand
  verification, and uploading a logo would require a review. Leave both alone unless that is worth it.

**Supabase** (Authentication)
- **Sign In / Providers > Google**: enabled with that client's ID and secret. The secret is stored in
  Supabase only.
- **Sign In / Providers > Confirm email**: on. See "Moving accounts to Supabase Auth" in
  `docs/deployment.md` for why it must be on before Google is.
- **URL Configuration**: Site URL `https://streetcar-nola.vercel.app`; Redirect URLs
  `https://streetcar-nola.vercel.app/auth/callback`, `http://localhost:5173/auth/callback` and
  `http://localhost:5174/auth/callback`. A `redirect_to` that is not listed falls back to the Site URL.
- **URL Configuration, for the phone app** (`mobile/`): two more Redirect URLs.
  `streetcar://auth/callback` is the way back into an installed build, and `exp://**` covers Expo Go
  during development, whose address changes with the machine and network it runs on. Without them the
  browser does not return to the app: Supabase treats the `redirect_to` as unlisted and lands the
  in-app browser on the Site URL, the website, instead.
- **JWT signing keys**: the project signs with an asymmetric ES256 key, so the JWKS endpoint lists a
  public key. Check it with `curl https://<project-ref>.supabase.co/auth/v1/.well-known/jwks.json`; an
  empty `keys` array means the project is still on the legacy shared secret and every token is rejected.
- **Access-token lifetime**: Supabase's default of one hour. A request with an expired token gets a 401,
  which signs the user out, so a demo longer than an hour signs in again.

**Hosts**
- Vercel (Production): `VITE_SUPABASE_URL`, which turns the "Continue with Google" button on.
- The phone app: `EXPO_PUBLIC_SUPABASE_URL`, read from `mobile/.env` (see `mobile/.env.example`). It
  turns the phone's Google and Apple buttons on; without it they stay hidden.
- Render: `SUPABASE_URL`, `SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY` (see
  `backend/.env.example` and `docs/deployment.md`).

Apple sign-in is set up the same way; see [apple-sign-in.md](apple-sign-in.md).
