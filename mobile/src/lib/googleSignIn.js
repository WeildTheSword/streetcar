// Google (and Apple) sign-in goes through Supabase, as on the web
// (docs/google-sign-in.md): the phone opens Supabase's authorize page, the
// provider signs the user in, and Supabase sends the browser back to the app
// with the access token in the URL.
//
// The address comes from EXPO_PUBLIC_SUPABASE_URL in mobile/.env. Without it
// there is nowhere to send the user, so the buttons stay hidden, as the web
// hides its Google button without VITE_SUPABASE_URL.
export const SUPABASE_URL = (process.env.EXPO_PUBLIC_SUPABASE_URL || "").replace(/\/+$/, "");

export const GOOGLE_SIGN_IN_ENABLED = Boolean(SUPABASE_URL);

// Supabase may not have Apple turned on. It says so before the browser opens
// (providerRefusal), and signInWithProvider turns that into a plain message.
export const APPLE_SIGN_IN_ENABLED = Boolean(SUPABASE_URL);

/** Supabase's page that starts sign-in with `provider` and comes back to `redirectTo`. */
export function authorizeUrl(redirectTo, provider = "google") {
  const params = new URLSearchParams({ provider, redirect_to: redirectTo });
  return `${SUPABASE_URL}/auth/v1/authorize?${params}`;
}

/** True when Supabase refused because that provider is switched off in its dashboard. */
export function isProviderNotEnabled(error) {
  return /provider is not enabled|unsupported provider/i.test(String(error || ""));
}

/** How long providerRefusal waits for Supabase before opening the browser anyway. */
export const PREFLIGHT_TIMEOUT_MS = 5_000;

/**
 * Asks Supabase whether it will start sign-in at `url` before the browser goes
 * there. A provider switched off in its dashboard is answered with a 400 and a
 * JSON body (checked live: "Unsupported provider: provider is not enabled"),
 * never with a trip back to the app, so without this the user would be left
 * looking at raw JSON in the in-app browser. Returns Supabase's message when it
 * refuses, and null when it would go ahead or cannot be asked.
 *
 * SDK 58's fetch (expo/fetch) honours `redirect: "manual"`, so a provider that
 * is switched on answers with its 302 to the provider instead of being followed,
 * and anything but a 400 means go ahead. The question gets PREFLIGHT_TIMEOUT_MS
 * to be answered; past that it is dropped and the browser opens anyway.
 */
export async function providerRefusal(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), PREFLIGHT_TIMEOUT_MS);
  try {
    const response = await fetch(url, { method: "GET", redirect: "manual", signal: controller.signal });
    if (response?.status !== 400) return null;
    const body = await response.json().catch(() => ({}));
    return body.msg || body.error_description || "Sign-in did not go through. Please try again.";
  } catch {
    // Offline, too slow, or a test with no route for it: let the browser try and report.
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Reads what Supabase sent back. Tokens normally come in the fragment, but an
 * error can arrive in the query instead, so both are read and either one
 * reporting an error wins over a token.
 */
export function tokensFromRedirect(url) {
  const text = String(url || "");
  const hashAt = text.indexOf("#");
  const beforeHash = hashAt === -1 ? text : text.slice(0, hashAt);
  const queryAt = beforeHash.indexOf("?");
  const query = new URLSearchParams(queryAt === -1 ? "" : beforeHash.slice(queryAt + 1));
  const fragment = new URLSearchParams(hashAt === -1 ? "" : text.slice(hashAt + 1));
  const read = (key) => fragment.get(key) ?? query.get(key);

  const error = read("error");
  if (error) return { error: read("error_description") || error };

  const accessToken = read("access_token");
  if (accessToken) return { accessToken };
  return { error: "Sign-in did not go through. Please try again." };
}
