# Apple sign-in

The flow is the same as Google's (see [google-sign-in.md](google-sign-in.md)): the browser or phone leaves
for Supabase, Apple signs the user in, Supabase returns an access token, and the app asks `GET /auth/me`
who it is. This page covers only what Apple needs.

The buttons already exist: **Continue with Apple** on the website, and
`signInWithProvider("apple")` in `mobile/src/lib/session.js`. Until the provider is configured in
Supabase, they cannot complete a sign-in.

## Configuration

What is configured outside the repository, and where. No key or secret is committed; each lives only in
the dashboard named. Everything below is a placeholder.

**Apple Developer** (a paid Apple Developer Program membership)
- An **App ID** with the **Sign in with Apple** capability enabled.
- A **Services ID**, which is used as the **Client ID** in Supabase. Under Sign in with Apple, configure it
  with the domain `<project-ref>.supabase.co` and the return URL
  `https://<project-ref>.supabase.co/auth/v1/callback`.
- A **Sign in with Apple key**. Apple lets you download its `.p8` file once. Keep it in a password manager;
  it is never committed.

**Supabase** (Authentication > Sign In / Providers > Apple)
- Enable the provider, enter the Services ID as the Client ID, and paste a client secret generated from
  the Team ID (`<team-id>`), Key ID (`<key-id>`), Services ID and the `.p8` key.

## The client secret expires

Apple's client secret is a signed token that lasts at most 6 months. Regenerate it from the same key
before it expires and paste the new one into Supabase, or Apple sign-in stops working with no change in
the code. Put the date in a calendar.

## Private relay emails

A user can hide their email, and Apple then gives an address ending in `@privaterelay.appleid.com`.
Apple often sends no name either. For such a user with no name, `SupabaseUserService` names the account
"New student" rather than the random local part of the address. A name that Apple does give wins.
