import { createContext, createElement, useCallback, useContext, useEffect, useMemo, useState } from "react";
import * as Linking from "expo-linking";
import * as SecureStore from "expo-secure-store";
import * as WebBrowser from "expo-web-browser";
import { api, ApiError, setAuthToken, setUnauthorizedHandler } from "./api";
import { authorizeUrl, isProviderNotEnabled, providerRefusal, tokensFromRedirect } from "./googleSignIn";
import { cancelAppointmentReminders } from "./appointmentReminders";

const STORAGE_KEY = "streetcar.session";
const PROVIDER_NAMES = { google: "Google", apple: "Apple" };
const SessionContext = createContext(null);

/** Holds the signed-in session and keeps it in the device keychain across launches. The session
 *  carries `signInMethod`, "password", "google" or "apple", once signIn or signInWithProvider made
 *  it; a session saved before then has none. */
export function SessionProvider({ children }) {
  const [session, setSession] = useState(null);
  const [restoring, setRestoring] = useState(true);

  const save = useCallback(async (next) => {
    setAuthToken(next?.token);
    setSession(next);
    try {
      if (next) await SecureStore.setItemAsync(STORAGE_KEY, JSON.stringify(next));
      else await SecureStore.deleteItemAsync(STORAGE_KEY);
    } catch {
      // Storage is a convenience; the session still works for this launch.
    }
  }, []);

  useEffect(() => {
    SecureStore.getItemAsync(STORAGE_KEY)
      .then((raw) => {
        if (raw) {
          const restored = JSON.parse(raw);
          setAuthToken(restored.token);
          setSession(restored);
          /* the saved copy can be behind the server, as after onboarding on the website:
             ask once, quietly, and keep the session as saved if the server is not there */
          api
            .me()
            .then((me) => {
              const news = {};
              if (typeof me?.onboarded === "boolean" && me.onboarded !== restored.onboarded) news.onboarded = me.onboarded;
              if (typeof me?.hasCharacter === "boolean" && me.hasCharacter !== restored.hasCharacter) news.hasCharacter = me.hasCharacter;
              if (Object.keys(news).length === 0) return;
              /* only onto the session still in use: a sign-out or another account meanwhile wins */
              const onto = (current) => (current?.token === restored.token ? { ...current, ...news } : current);
              setSession(onto);
              SecureStore.getItemAsync(STORAGE_KEY)
                .then((now) => {
                  const saved = now ? JSON.parse(now) : null;
                  if (saved?.token === restored.token) return SecureStore.setItemAsync(STORAGE_KEY, JSON.stringify(onto(saved)));
                })
                .catch(() => {});
            })
            .catch(() => {});
        }
      })
      .catch(() => {})
      .finally(() => setRestoring(false));
  }, []);

  /* an advisor's appointment reminders are theirs: they go when they sign out */
  const signOut = useCallback(() => {
    cancelAppointmentReminders().catch(() => {});
    return save(null);
  }, [save]);

  useEffect(() => {
    setUnauthorizedHandler(() => signOut());
  }, [signOut]);

  const signIn = useCallback(
    async (email, password) => {
      try {
        await save({ ...(await api.signIn(email, password)), signInMethod: "password" });
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) {
          throw new ApiError(401, "That email and password do not match.");
        }
        throw error;
      }
    },
    [save],
  );

  // Makes an account by email. Supabase may want the address confirmed first:
  // then the API answers 202 with a message and nobody is signed in yet, so
  // the message comes back; a session signs the new person straight in and
  // gives null.
  const signUp = useCallback(
    async (details) => {
      const answer = await api.signUp(details);
      if (answer?.token) {
        await save(answer);
        return null;
      }
      return answer?.message || "Check your email to confirm your account, then log in.";
    },
    [save],
  );

  // Changes part of the signed-in session, such as onboarded once the
  // onboarding is done.
  const updateSession = useCallback(
    (patch) => (session ? save({ ...session, ...patch }) : Promise.resolve()),
    [session, save],
  );

  // Opens "google" or "apple" through Supabase and waits for it to come back.
  // The redirect goes only to this call, never through the app's links, so
  // unlike the web there is no need for a marker proving the sign-in was
  // started here. Resolves false when the user closes the browser, true once
  // signed in.
  const signInWithProvider = useCallback(async (provider) => {
    const redirect = Linking.createURL("auth/callback");
    const start = authorizeUrl(redirect, provider);
    // A provider switched off in Supabase is a setup gap, not the user's
    // mistake, and Supabase reports it either before the trip or after it.
    const plain = (error) =>
      isProviderNotEnabled(error)
        ? `${PROVIDER_NAMES[provider] ?? "That"} sign-in is not set up yet.`
        : error;
    const refused = await providerRefusal(start);
    if (refused) throw new Error(plain(refused));

    const result = await WebBrowser.openAuthSessionAsync(start, redirect);
    if (result.type !== "success") return false;

    const { accessToken, error } = tokensFromRedirect(result.url);
    if (error) throw new Error(plain(error));

    // Supabase's token carries no role of ours, so the API says who it is for.
    // As on the web, a token it will not answer for leaves nobody signed in.
    setAuthToken(accessToken);
    let me;
    try {
      me = await api.me();
    } catch (failure) {
      await save(null);
      throw new Error(failure.message || "Sign-in did not go through. Please try again.");
    }
    await save({ ...me, token: accessToken, signInMethod: provider });
    return true;
  }, [save]);

  const signInWithGoogle = useCallback(() => signInWithProvider("google"), [signInWithProvider]);

  const value = useMemo(
    () => ({ session, restoring, signIn, signUp, updateSession, signInWithProvider, signInWithGoogle, signOut }),
    [session, restoring, signIn, signUp, updateSession, signInWithProvider, signInWithGoogle, signOut],
  );
  return createElement(SessionContext.Provider, { value }, children);
}

export function useSession() {
  const value = useContext(SessionContext);
  if (!value) throw new Error("useSession must be used inside SessionProvider");
  return value;
}
