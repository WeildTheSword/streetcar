import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { takeGoogleMarker } from "@/auth/googleMarker";
import { useAuth } from "@/auth/useAuth";

const NOT_STARTED_HERE =
  "This sign-in was not started from here, so nobody was signed in. Please start again.";
const DID_NOT_GO_THROUGH = "Google sign-in did not go through. Please try again.";

/**
 * Where Supabase sends the browser back after Google, with the access token in
 * the URL fragment. The page only carries the token to the API; the backend is
 * what verifies it.
 */
export function AuthCallbackPage() {
  const { loginWithToken, logout } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState(null);
  const handled = useRef(false);

  useEffect(() => {
    // StrictMode runs this twice, but the fragment and the marker are there only once.
    if (handled.current) return;
    handled.current = true;

    const fragment = new URLSearchParams(window.location.hash.slice(1));
    // First of all, whatever happens next: take the token out of the address bar.
    window.history.replaceState(window.history.state, "", window.location.pathname);

    const startedHere = takeGoogleMarker();
    const token = fragment.get("access_token");

    function fail(message) {
      logout();
      setError(message);
    }

    async function signIn() {
      try {
        await loginWithToken(token);
        navigate("/", { replace: true });
      } catch (failure) {
        setError(failure.message);
      }
    }

    if (!startedHere) {
      fail(NOT_STARTED_HERE);
    } else if (!token || fragment.has("error")) {
      fail(DID_NOT_GO_THROUGH);
    } else {
      signIn();
    }
  }, [loginWithToken, logout, navigate]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-canvas px-6 py-12">
      <div className="w-full max-w-[380px]">
        <div className="text-[11px] font-medium tracking-[0.14em] text-muted-ink-2 uppercase">
          Google sign in
        </div>
        <h1 className="mt-2.5 text-[26px] leading-tight font-semibold tracking-[-0.02em] text-ink">
          {error ? "You are not signed in" : "Finishing your sign-in"}
        </h1>
        {error && (
          <>
            <p role="alert" className="mt-2 text-[13.5px] text-rose">
              {error}
            </p>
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
