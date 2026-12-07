import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { messageFor } from "@/auth/authFailure";
import { googleSignInEnabled } from "@/auth/googleSignIn";
import { useAuth } from "@/auth/useAuth";
import { GoogleSignInButton } from "@/components/GoogleSignInButton";
import {
  EntryCard,
  EntryError,
  EntryField,
  EntryLayout,
  EntrySubmit,
  OrDivider,
} from "@/components/entry/EntryLayout";
import { useStageTransition } from "@/transition/useStageTransition";

/** What the transition says while each role's side opens. */
const OPENING = {
  STUDENT: "Opening your path",
  ADVISOR: "Opening your console",
  ALUMNI: "Opening your account",
};

/** Where each role lands after signing in. */
function homeFor(session) {
  if (session.role === "ADVISOR") return "/advisor";
  if (session.role === "ALUMNI") return "/account";
  return session.onboarded ? "/student" : "/onboarding";
}

/**
 * Log in, for someone who already has an account: the phone's screen at a
 * width for the web, reached from the welcome's "I already have an account"
 * and where signing out lands. Nobody picks a role: the account says which
 * it is, and the app opens that side.
 */
export function LoginPage() {
  const { login } = useAuth();
  const { run } = useStageTransition();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(null);
  const [pending, setPending] = useState(false);
  const google = googleSignInEnabled();

  async function handleSubmit(event) {
    event.preventDefault();
    setError(null);
    setPending(true);
    try {
      const session = await login(email, password);
      await run(OPENING[session.role] ?? "Signing you in", () => {
        navigate(homeFor(session), { replace: true });
      });
    } catch (failure) {
      setError(messageFor(failure, "That email and password combination is not recognized."));
      setPending(false);
    }
  }

  return (
    <EntryLayout
      title="Welcome back"
      lede="Log in to see your path to the job you want."
      footer={
        google && (
          <p className="mt-3 text-center text-[13px] leading-5 text-muted-ink sm:mt-4 sm:text-[14px]">
            New here? Continue with Google and your account is made for you.
          </p>
        )
      }
    >
      <EntryCard data-testid="sign-in-form">
        {google && (
          <>
            <GoogleSignInButton disabled={pending} />
            <OrDivider />
          </>
        )}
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
                <span className="sr-only">Log in</span>
              </>
            ) : (
              "Log in"
            )}
          </EntrySubmit>
        </form>
      </EntryCard>
    </EntryLayout>
  );
}
