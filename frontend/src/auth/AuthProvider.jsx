import { useCallback, useEffect, useMemo, useState } from "react";
import { AuthContext } from "@/auth/authContext";
import { SessionError } from "@/auth/sessionError";
import { completeFingerprint, fetchSession, resetDemo, signIn, signUp } from "@/services/api";
import { onUnauthorized, setAuthToken } from "@/services/httpClient";

const STORAGE_KEY = "streetcar.session";

function readStoredSession() {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function writeStoredSession(session) {
  try {
    if (session) {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    } else {
      sessionStorage.removeItem(STORAGE_KEY);
    }
  } catch {
    // A blocked storage API is not worth failing the demo over.
  }
}

// The offline fixtures in api.js issue a label instead of a JWT, and there is
// no API to ask about it, so those sessions are kept exactly as they came.
const isOffline = (response) => Boolean(response.token?.startsWith("demo-"));

// Restores a stored session, and hands its token to the HTTP client before any
// page mounts and makes a request.
function restoreSession() {
  const stored = readStoredSession();
  setAuthToken(stored?.token);
  return stored;
}

/**
 * Holds the signed-in session and its JWT. The token is attached to every API
 * call through the HTTP client and dropped on sign-out.
 */
export function AuthProvider({ children }) {
  const [session, setSession] = useState(restoreSession);

  const remember = useCallback((next) => {
    setAuthToken(next?.token);
    setSession(next);
    writeStoredSession(next);
  }, []);

  // Supabase's tokens carry no role of ours, so the API says who one is for.
  // A token it will not answer for signs out whoever was signed in before.
  const loginWithToken = useCallback(async (token) => {
    setAuthToken(token);
    try {
      const next = { ...(await fetchSession()), token };
      remember(next);
      return next;
    } catch (error) {
      remember(null);
      throw new SessionError(error);
    }
  }, [remember]);

  const open = useCallback(async (response) => {
    if (!isOffline(response)) return loginWithToken(response.token);
    remember(response);
    return response;
  }, [loginWithToken, remember]);

  const login = useCallback(
    async (email, password) => open(await signIn(email, password)),
    [open],
  );

  // A sign-up waiting on email confirmation comes back as a message with no token.
  const register = useCallback(async (details) => {
    const response = await signUp(details);
    return response.token ? open(response) : response;
  }, [open]);

  const logout = useCallback(() => {
    remember(null);
  }, [remember]);

  // The token was rejected, so RequireAuth should send the user back to sign in.
  useEffect(() => onUnauthorized(logout), [logout]);

  const finishOnboarding = useCallback(async () => {
    if (!session) return;
    await completeFingerprint(session.profileId);
    remember({ ...session, onboarded: true });
  }, [session, remember]);

  // Puts the walkthrough back to its opening state between run-throughs.
  const restartDemo = useCallback(async () => {
    await resetDemo();
    remember(null);
  }, [remember]);

  const value = useMemo(
    () => ({ session, login, loginWithToken, register, logout, finishOnboarding, restartDemo }),
    [session, login, loginWithToken, register, logout, finishOnboarding, restartDemo],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
