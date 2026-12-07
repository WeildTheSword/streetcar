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

/* enough of an address to send: something@something.something */
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD = 8;

/**
 * Making an account, from the welcome's "Get started": the phone's screen at
 * a width for the web. With email in two steps (name and email, then
 * Continue to a password), or in one click with Google (the API adds a
 * student the first time it sees one). Nobody picks a role: the API makes an
 * advisor account only for an email on its reserved advisor list, and a
 * student account for any other. When the email must be confirmed first, the
 * API's message is shown and nobody is signed in yet.
 */
export function CreateAccountPage() {
  const { register } = useAuth();
  const { run } = useStageTransition();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  /* step one is the name and email; Continue opens the password */
  const [step, setStep] = useState("details");
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [pending, setPending] = useState(false);
  const google = googleSignInEnabled();

  const detailsReady = name.trim() !== "" && EMAIL.test(email.trim());
  const passwordReady = password.length >= MIN_PASSWORD && password === confirm;
  const mismatch = confirm !== "" && password !== confirm;

  function next(event) {
    event.preventDefault();
    if (detailsReady) setStep("password");
  }

  function editDetails() {
    setStep("details");
    setError(null);
    setNotice(null);
  }

  async function submit(event) {
    event.preventDefault();
    if (!passwordReady) return;
    setError(null);
    setNotice(null);
    setPending(true);
    try {
      const session = await register({ name: name.trim(), email: email.trim(), password });
      if (!session.token) {
        setNotice(session.message);
        setPending(false);
        return;
      }
      await run("Setting up your account", () => {
        navigate("/welcome", { replace: true });
      });
    } catch (failure) {
      setError(messageFor(failure, "That email is already registered. Try signing in instead."));
      setPending(false);
    }
  }

  return (
    <EntryLayout
      title="Create your account"
      lede={
        google
          ? "Use your Tulane Google account, or sign up with your email."
          : "Sign up with your email."
      }
    >
      <EntryCard>
        {google && (
          <>
            <GoogleSignInButton disabled={pending} />
            <OrDivider />
          </>
        )}
        {step === "details" ? (
          <form onSubmit={next}>
            <EntryField
              id="name"
              label="Name"
              autoComplete="name"
              placeholder="Your full name"
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
            <EntryField
              id="email"
              label="Email"
              type="email"
              autoComplete="email"
              placeholder="you@tulane.edu"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
            <EntrySubmit type="submit" disabled={!detailsReady} waiting={!detailsReady}>
              Continue
            </EntrySubmit>
          </form>
        ) : (
          <form onSubmit={submit}>
            <div className="mb-3.5 flex items-center gap-3 rounded-xl bg-canvas px-3 py-2.5 sm:mb-4 sm:px-4 sm:py-3">
              <div className="min-w-0 flex-1">
                <div className="truncate text-[15px] font-semibold text-ink">{name.trim()}</div>
                <div className="mt-px truncate text-[13px] text-muted-ink">{email.trim()}</div>
              </div>
              <button
                type="button"
                onClick={editDetails}
                disabled={pending}
                aria-label="Edit name and email"
                className="rounded-md text-[14px] font-semibold text-burgundy outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/40"
              >
                Edit
              </button>
            </div>
            <EntryField
              id="password"
              label="Password"
              type="password"
              autoComplete="new-password"
              placeholder="Password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              disabled={pending}
              autoFocus
            />
            <EntryField
              id="confirm"
              label="Confirm password"
              type="password"
              autoComplete="new-password"
              placeholder="Confirm password"
              value={confirm}
              onChange={(event) => setConfirm(event.target.value)}
              disabled={pending}
            />
            <p className="-mt-1 mb-3 text-[12px] text-muted-ink sm:text-[13px]">
              {mismatch
                ? "Those passwords do not match."
                : "Use at least 8 characters, and type the same password twice."}
            </p>
            <EntryError>{error}</EntryError>
            {notice && (
              <p role="status" className="mb-3 text-[14px] leading-5 text-ink-2">
                {notice}
              </p>
            )}
            <EntrySubmit type="submit" disabled={pending || !passwordReady} waiting={!passwordReady}>
              {pending ? (
                <>
                  <Loader2 aria-hidden className="size-5 animate-spin" />
                  <span className="sr-only">Create account</span>
                </>
              ) : (
                "Create account"
              )}
            </EntrySubmit>
            <p className="mt-3 text-[11.5px] leading-[17px] text-muted-ink-2 sm:text-[12.5px] sm:leading-[19px]">
              By creating an account you agree to Streetcar reading only what you opt in to share
              under the FERPA School-Official Authorization.
            </p>
          </form>
        )}
      </EntryCard>
    </EntryLayout>
  );
}
