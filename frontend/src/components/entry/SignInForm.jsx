import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { messageFor } from "@/auth/authFailure";
import { useAuth } from "@/auth/useAuth";
import { EntryError, EntryField, EntrySubmit } from "./EntryParts";

/** What the transition says while each role's side opens. */
/** Where each role lands after signing in. */
function homeFor(session) {
  if (session.role === "ADVISOR") return "/advisor";
  if (session.role === "ALUMNI") return "/account";
  return session.onboarded ? "/student" : "/onboarding";
}

/**
 * Signing in, for someone who already has an account (the log-in page's form
 * before SCRUM-170, moved here unchanged but for its button's name). Nobody
 * picks a role: the account says which it is, and the app opens that side.
 * Once the sign-in goes through it waits on `onSignedIn` (the streetcar
 * pulling the page away, SCRUM-172), then opens the account; a failed one
 * does not call it.
 */
export function SignInForm({ onSignedIn }) {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(null);
  const [pending, setPending] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError(null);
    setPending(true);
    try {
      const session = await login(email, password);
      await onSignedIn();
      navigate(homeFor(session), { replace: true });
    } catch (failure) {
      setError(messageFor(failure, "That email and password combination is not recognized."));
      setPending(false);
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <EntryField
        id="email"
        label="Email"
        type="email"
        autoComplete="username"
        placeholder="you@tulane.edu"
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        disabled={pending}
        required
      />
      <EntryField
        id="password"
        label="Password"
        type="password"
        autoComplete="current-password"
        placeholder="Password"
        value={password}
        onChange={(event) => setPassword(event.target.value)}
        disabled={pending}
        required
      />
      <EntryError>{error}</EntryError>
      <EntrySubmit type="submit" disabled={pending}>
        {pending ? (
          <>
            <Loader2 aria-hidden className="size-5 animate-spin" />
            <span className="sr-only">Sign in</span>
          </>
        ) : (
          "Sign in"
        )}
      </EntrySubmit>
    </form>
  );
}
