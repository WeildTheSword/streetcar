import { createContext, createElement, useCallback, useContext, useEffect, useMemo, useState } from "react";
import * as SecureStore from "expo-secure-store";
import { api, ApiError, setAuthToken, setUnauthorizedHandler } from "./api";

const STORAGE_KEY = "streetcar.session";
const SessionContext = createContext(null);

/** Holds the signed-in session and keeps it in the device keychain across launches. */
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
        }
      })
      .catch(() => {})
      .finally(() => setRestoring(false));
  }, []);

  const signOut = useCallback(() => save(null), [save]);

  useEffect(() => {
    setUnauthorizedHandler(() => signOut());
  }, [signOut]);

  const signIn = useCallback(
    async (email, password) => {
      try {
        await save(await api.signIn(email, password));
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) {
          throw new ApiError(401, "That email and password do not match.");
        }
        throw error;
      }
    },
    [save],
  );

  const value = useMemo(
    () => ({ session, restoring, signIn, signOut }),
    [session, restoring, signIn, signOut],
  );
  return createElement(SessionContext.Provider, { value }, children);
}

export function useSession() {
  const value = useContext(SessionContext);
  if (!value) throw new Error("useSession must be used inside SessionProvider");
  return value;
}
