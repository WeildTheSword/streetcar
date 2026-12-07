import { useRef, useState } from "react";
import { useSession } from "./session";

/** Signing in from a screen: by password or through Apple or Google, one
 *  attempt at a time, with what went wrong to show. `pending` is the
 *  provider being signed in with. */
export function useSignInActions() {
  const { signIn, signUp, signInWithProvider } = useSession();
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState(null);
  /* what the API said when an account was made but not yet usable */
  const [notice, setNotice] = useState(null);
  /* busy is state and only disables the buttons from the next render, so
     two taps in one frame are stopped here instead */
  const inFlight = useRef(false);

  async function attempt(work, provider = null) {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setPending(provider);
    setError(null);
    setNotice(null);
    try {
      await work();
    } catch (e) {
      setError(e.message);
    } finally {
      inFlight.current = false;
      setBusy(false);
      setPending(null);
    }
  }

  return {
    error,
    notice,
    busy,
    pending,
    /* Google or Apple, through Supabase in the system browser; it gives
       false when the person closes the provider's page: nothing to say */
    withProvider: (provider) => attempt(() => signInWithProvider(provider), provider),
    /* email sign-up with a role: a session signs in, a 202 gives a notice */
    withSignUp: ({ name, email, password, confirm, role }) => {
      if (!name.trim() || !email.trim() || !password) {
        setError("Enter your name, email and a password.");
        return undefined;
      }
      if (password !== confirm) {
        setError("Those passwords do not match.");
        return undefined;
      }
      return attempt(async () => {
        const message = await signUp({ name, email, password, role });
        if (message) setNotice(message);
      });
    },
    withPassword: (email, password) => {
      if (!email.trim() || !password) {
        setError("Enter your email and password.");
        return undefined;
      }
      return attempt(() => signIn(email, password));
    },
  };
}
