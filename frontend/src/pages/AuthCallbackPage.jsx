import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Link, useNavigate } from "react-router-dom";
import { takeGoogleMarker } from "@/auth/googleMarker";
import { useAuth } from "@/auth/useAuth";
import { getConnectionStatus, subscribeConnectionStatus } from "@/services/connectionStatus";
import { NetworkError } from "@/services/httpClient";

const NOT_STARTED_HERE =
  "This sign-in was not started from here, so nobody was signed in. Please start again.";
const DID_NOT_GO_THROUGH = "Sign-in did not go through. Please try again.";
const STARTING_SERVER = "Starting the server. This can take up to three minutes the first time.";
const SERVER_DID_NOT_ANSWER = "The server did not answer in time. Your sign-in is still good: try again.";

/**
 * Where Supabase sends the browser back after Google or Apple, with the access token in
 * the URL fragment. The page only carries the token to the API; the backend is
 * what verifies it.
 */
export function AuthCallbackPage() {
  const { loginWithToken, logout } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState(null);
  // Set when the server never answered (after the whole wait), so the token is worth another go.
  const [canRetry, setCanRetry] = useState(false);
  const { waking } = useSyncExternalStore(subscribeConnectionStatus, getConnectionStatus);
  const handled = useRef(false);
  const token = useRef(null);

  // The session check is retried by the HTTP client while the server wakes; this runs
  // only once that wait is spent, or on the first answer.
  const signIn = useCallback(async () => {
    setError(null);
    setCanRetry(false);
    try {
      await loginWithToken(token.current);
      navigate("/", { replace: true });
    } catch (failure) {
      if (failure.cause instanceof NetworkError) {
        setCanRetry(true);
        setError(SERVER_DID_NOT_ANSWER);
      } else {
        setError(failure.message);
      }
    }
  }, [loginWithToken, navigate]);

  useEffect(() => {
    // StrictMode runs this twice, but the fragment and the marker are there only once.
    if (handled.current) return;
    handled.current = true;

    const fragment = new URLSearchParams(window.location.hash.slice(1));
    // First of all, whatever happens next: take the token out of the address bar.
    window.history.replaceState(window.history.state, "", window.location.pathname);

    const startedHere = takeGoogleMarker();
    token.current = fragment.get("access_token");

    function fail(message) {
      logout();
      setError(message);
    }

    if (!startedHere) {
      fail(NOT_STARTED_HERE);
    } else if (!token.current || fragment.has("error")) {
      fail(DID_NOT_GO_THROUGH);
    } else {
      signIn();
    }
  }, [logout, signIn]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-canvas px-6 py-12">
      <div className="w-full max-w-[380px]">
        <div className="text-[11px] font-medium tracking-[0.14em] text-muted-ink-2 uppercase">
          Sign in
        </div>
        <h1 className="mt-2.5 text-[26px] leading-tight font-semibold tracking-[-0.02em] text-ink">
          {error ? "You are not signed in" : "Finishing your sign-in"}
        </h1>
        {!error && waking && (
          <p role="status" className="mt-2 text-[13.5px] text-muted-ink-2">
            {STARTING_SERVER}
          </p>
        )}
        {error && (
          <>
            <p role="alert" className="mt-2 text-[13.5px] text-rose">
              {error}
            </p>
            {canRetry && (
              <button
                type="button"
                onClick={signIn}
                className="mt-5 mr-5 text-[12.5px] font-medium text-burgundy hover:underline"
              >
                Try again
              </button>
            )}
            <Link
              to="/sign-in"
              replace
              className="mt-5 inline-block text-[12.5px] font-medium text-burgundy hover:underline"
            >
              Back to sign in
            </Link>
          </>
        )}
      </div>
    </main>
  );
}
