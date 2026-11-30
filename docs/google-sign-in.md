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
