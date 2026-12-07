import { useCallback, useState } from "react";
import { useReducedMotion } from "framer-motion";
import { googleSignInEnabled } from "@/auth/googleSignIn";
import { AppleSignInButton } from "@/components/AppleSignInButton";
import { GoogleSignInButton } from "@/components/GoogleSignInButton";
import { cn } from "@/lib/utils";
import { CreateAccountForm } from "./CreateAccountForm";
import { EntryCard, EntryError, OrDivider } from "./EntryParts";
import { SignInForm } from "./SignInForm";
import { WalkingCrowd } from "./WalkingCrowd";
import { COLOUR_MS, WelcomeLine, WelcomeScene } from "./WelcomeScene";

const WAYS = [
  ["create", "Get started", "Use your Tulane Google account, or sign up with your email."],
  ["signin", "I already have an account", "Log in to see your path to the job you want."],
];

/* the headline's four lines, set as the product owner picked (SCRUM-170) */
const HEADLINE = [
  ["FIND YOUR"],
  ["PATH TO"],
  ["THE ", <span key="right" className="underline decoration-[0.07em] underline-offset-[0.12em]">RIGHT</span>],
  ["JOB."],
];

/* The ground the page warms to on signing in: the logo's peach (#fad2b4, one
   of the pastels in index.css) at 60% on white, warm without shouting. */
const WARM_GROUND = "#fce4d2";
/* How long the warm-up plays before the stage transition's curtain comes
   down. The curtain covers in 620 ms (TransitionProvider), so the next page
   opens about 1.6 s after the sign-in went through. */
const WARM_MS = 1000;

/**
 * The signed-out page, at /start, /sign-in and /create-account (SCRUM-170,
 * the product owner's option 5): the sign-in card on the left with the
 * streetcar and its six standing on its top edge, the headline large and
 * right-aligned on the right, and a row of people along the whole bottom.
 * Signed out it is black and white and still (SCRUM-172). When an email
 * sign-in or sign-up goes through, the page warms up: the ground fills with
 * peach, the six and the crowd take on their colours and the crowd starts
 * walking (under reduced motion it only colours in), then the forms play the
 * stage transition on to the account. The card's switch picks between making
 * an account and signing in; under it come Google and Apple, then the form.
 * `initial` is the side it opens on. A narrow window stacks the headline,
 * the card, then the people.
 */
export function EntryPage({ initial = "signin" }) {
  const still = useReducedMotion();
  const [mode, setMode] = useState(initial);
  const [warm, setWarm] = useState(false);
  /* what Supabase said when Apple could not be started */
  const [providerError, setProviderError] = useState(null);
  const providers = googleSignInEnabled();
  const lede = WAYS.find(([key]) => key === mode)[2];

  function pick(next) {
    setMode(next);
    setProviderError(null);
  }

  /* the forms wait on this once a sign-in has gone through, then move on */
  const warmUp = useCallback(() => {
    setWarm(true);
    return new Promise((resolve) => setTimeout(resolve, WARM_MS));
  }, []);

  return (
    <main data-testid="entry-page" data-warm={warm} className="relative min-h-screen overflow-hidden bg-white">
      {/* the warm ground, coming up over the white once a sign-in goes through */}
      <div
        aria-hidden
        data-testid="warm-ground"
        className="absolute inset-0 transition-opacity ease-out"
        style={{ background: WARM_GROUND, opacity: warm ? 1 : 0, transitionDuration: `${COLOUR_MS}ms` }}
      />
      {/* people along the whole bottom, behind everything */}
      <WalkingCrowd
        count={16}
        height={230}
        warm={warm}
        walking={warm && !still}
        className="absolute inset-x-0 bottom-0 hidden h-[230px] lg:block"
      />
      <WalkingCrowd
        count={8}
        height={170}
        warm={warm}
        walking={warm && !still}
        className="absolute inset-x-0 bottom-0 h-[170px] lg:hidden"
      />

      <div className="relative z-10 flex min-h-screen flex-col px-6 pb-[150px] sm:px-12 lg:grid lg:grid-cols-[500px_minmax(0,1fr)] lg:gap-10 lg:pr-[clamp(3rem,6.25vw,90px)] lg:pb-16 lg:pl-[clamp(3rem,7.6vw,110px)]">
        <div className="pt-10 lg:col-start-2 lg:row-start-1 lg:pt-[170px] lg:text-right">
          {/* the line height is set apart from the classes: a size class would otherwise take its place */}
          <h1
            className="text-[min(13vw,72px)] font-extrabold tracking-[-0.035em] whitespace-nowrap text-ink lg:text-[min(120px,calc((100vw-640px)/6.2))]"
            style={{ lineHeight: 1 }}
          >
            <span className="sr-only">Find your path to the right job</span>
            {HEADLINE.map((line, i) => (
              <span key={i} aria-hidden className="block">
                {line}
              </span>
            ))}
          </h1>
          <p className="mt-4 text-[16px] leading-[1.45] text-muted-ink lg:mt-[26px] lg:text-[min(22px,1.6vw)]">
            Courses, skills and advisors for Tulane students, in one place.
          </p>
        </div>

        <div className="flex justify-center pt-[min(44vw,200px)] lg:col-start-1 lg:row-start-1 lg:block lg:pt-[232px]">
          <div className="relative w-full max-w-[500px]">
            {/* the streetcar with its name, about the card's width, its speed lines past the right */}
            <WelcomeScene className="absolute bottom-full left-[-11.41%] w-[122.82%] translate-y-[26.65%]" />
            {/* the six, inside the card's sides less its corner radius, their lower half behind it */}
            <WelcomeLine warm={warm} className="absolute inset-x-7 bottom-full" />
            <div className="relative">
              <EntryCard data-testid="entry-card">
                <div
                  role="tablist"
                  aria-label="How to continue"
                  className="mb-4 grid grid-cols-2 gap-1 rounded-[14px] bg-[#f4f4f2] p-1"
                >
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
                        "min-h-11 rounded-[11px] px-2 py-1.5 text-[13.5px] leading-tight font-semibold outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/40 sm:text-[15px] sm:whitespace-nowrap",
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
                      <div className="grid gap-2.5 sm:grid-cols-2">
                        <GoogleSignInButton />
                        <AppleSignInButton onError={setProviderError} />
                      </div>
                      {providerError && (
                        <div className="mt-3">
                          <EntryError>{providerError}</EntryError>
                        </div>
                      )}
                      <OrDivider />
                    </>
                  )}
                  {mode === "signin" ? (
                    <SignInForm key="signin" onSignedIn={warmUp} />
                  ) : (
                    <CreateAccountForm key="create" onSignedIn={warmUp} />
                  )}
                </div>
              </EntryCard>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
