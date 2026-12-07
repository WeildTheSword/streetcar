import { useState } from "react";
import { googleSignInEnabled } from "@/auth/googleSignIn";
import { AppleSignInButton } from "@/components/AppleSignInButton";
import { GoogleSignInButton } from "@/components/GoogleSignInButton";
import { cn } from "@/lib/utils";
import { CreateAccountForm } from "./CreateAccountForm";
import { EntryCard, EntryError, OrDivider } from "./EntryParts";
import { SignInForm } from "./SignInForm";
import { WalkingCrowd } from "./WalkingCrowd";
import { WelcomeHeadline } from "./WelcomeHeadline";
import { WelcomeScene } from "./WelcomeScene";
import { useWelcomeClock } from "./welcomeClock";

/* what the product owner picked on the tuner (SCRUM-170) */
const HEADLINE_PX = 72;
const WALKERS = 22;
const WALKER_PX = 340;

const WAYS = [
  ["create", "Get started", "Use your Tulane Google account, or sign up with your email."],
  ["signin", "I already have an account", "Log in to see your path to the job you want."],
];

/**
 * The signed-out page, at /start, /sign-in and /create-account (SCRUM-170):
 * one pastel ground, the headline top left, people walking by along the whole
 * bottom, and on the right a white card that is the way in. The phone's
 * welcome plays on top of the card: STREETCAR comes in over a line walking
 * by, the streetcar drops onto it and springs up, and six people stop behind
 * the card's top edge. The card's switch picks between making an account and
 * signing in; under it, Google and Apple, then the form. `initial` is the
 * side it opens on.
 */
export function EntryPage({ initial = "signin" }) {
  const clock = useWelcomeClock();
  const [mode, setMode] = useState(initial);
  /* what Supabase said when Apple could not be started */
  const [providerError, setProviderError] = useState(null);
  const providers = googleSignInEnabled();
  const lede = WAYS.find(([key]) => key === mode)[2];

  function pick(next) {
    setMode(next);
    setProviderError(null);
  }

  return (
    <main className="relative min-h-screen overflow-hidden">
      <div aria-hidden className="pastel-backdrop pastel-backdrop--panel" />
      {/* people walking by along the bottom, behind everything */}
      <WalkingCrowd
        count={WALKERS}
        height={WALKER_PX}
        className="absolute inset-x-0 bottom-0 hidden lg:block"
        style={{ height: WALKER_PX }}
      />
      <WalkingCrowd count={9} height={190} className="absolute inset-x-0 bottom-0 h-[190px] lg:hidden" />

      <div className="relative z-10 grid min-h-screen px-6 pb-[150px] sm:px-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,440px)] lg:gap-16 lg:pr-[max(3rem,calc(50vw-40rem))] lg:pb-16 lg:pl-[max(3rem,calc(50vw-40rem))]">
        <div className="pt-10 lg:pt-[clamp(3rem,12vh,8rem)]">
          <WelcomeHeadline clock={clock} size={HEADLINE_PX} className="text-ink" />
          <p className="mt-4 max-w-[360px] text-[16px] leading-[23px] text-muted-ink lg:mt-6 lg:text-[17px]">
            Courses, skills and advisors for Tulane students, in one place.
          </p>
        </div>

        <div className="flex items-start justify-center pt-[min(46vw,210px)] lg:items-center lg:pt-[220px]">
          <div className="relative w-full max-w-[440px]">
            {/* the streetcar landing on its name, its line standing behind the card's top edge */}
            <WelcomeScene clock={clock} className="absolute bottom-full left-[-10%] w-[120%] translate-y-[14%]" />
            <div className="relative">
              <EntryCard data-testid="entry-card">
                <div role="tablist" aria-label="How to continue" className="mb-3 grid grid-cols-2 gap-1 rounded-xl bg-canvas p-1">
                  {WAYS.map(([key, name]) => (
                    <button
                      key={key}
                      type="button"
                      role="tab"
                      id={`way-${key}`}
                      aria-selected={mode === key}
                      aria-controls="way-panel"
                      onClick={() => pick(key)}
                      className={cn(
                        "min-h-11 rounded-[10px] px-2 py-1.5 text-[13.5px] leading-tight font-semibold outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/40 sm:text-[14px]",
                        mode === key ? "bg-ink text-white" : "text-ink hover:bg-surface",
                      )}
                    >
                      {name}
                    </button>
                  ))}
                </div>
                <div role="tabpanel" id="way-panel" aria-labelledby={`way-${mode}`}>
                  <p className="mb-4 text-[14px] leading-5 text-muted-ink sm:text-[15px]">
                    {providers ? lede : mode === "create" ? "Sign up with your email." : lede}
                  </p>
                  {providers && (
                    <>
                      <div className="flex flex-col gap-2.5">
                        <GoogleSignInButton />
                        <AppleSignInButton onError={setProviderError} />
                      </div>
                      {providerError && <div className="mt-3">{<EntryError>{providerError}</EntryError>}</div>}
                      <OrDivider />
                    </>
                  )}
                  {mode === "signin" ? <SignInForm key="signin" /> : <CreateAccountForm key="create" />}
                </div>
              </EntryCard>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
