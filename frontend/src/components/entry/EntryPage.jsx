import { useCallback, useRef, useState } from "react";
import { useReducedMotion } from "framer-motion";
import { googleSignInEnabled } from "@/auth/googleSignIn";
import { AppleSignInButton } from "@/components/AppleSignInButton";
import { GoogleSignInButton } from "@/components/GoogleSignInButton";
import { cn } from "@/lib/utils";
import { CreateAccountForm } from "./CreateAccountForm";
import { EntryCard, EntryError, OrDivider } from "./EntryParts";
import { PullString } from "./PullString";
import { SignInForm } from "./SignInForm";
import { turnOver } from "./turnOver";
import { WalkingCrowd } from "./WalkingCrowd";
import { WelcomeLine, WelcomeScene } from "./WelcomeScene";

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

/**
 * The signed-out page, at /start, /sign-in and /create-account (SCRUM-170,
 * the product owner's option 5, its sides swapped in SCRUM-172 so the
 * streetcar has the width of the page to cross): the headline large on the
 * left, the sign-in card on the right with the streetcar and its six standing
 * on its top edge, and a row of people along the whole bottom. Signed out it
 * is black and white and still (SCRUM-172), with a string straight across
 * from the back of the streetcar to a pull tag on the page's right edge.
 * When an email sign-in or sign-up goes through, the streetcar drives off
 * pulling the string and the page turns over after it like a page in a book,
 * the account opening underneath (turnOver.js; under reduced motion the page
 * fades). The card's switch picks between making
 * an account and signing in; under it come Google and Apple, then the form.
 * `initial` is the side it opens on. A narrow window stacks the headline,
 * the card, then the people.
 */
export function EntryPage({ initial = "signin" }) {
  const still = useReducedMotion();
  const [mode, setMode] = useState(initial);
  const [leaving, setLeaving] = useState(false);
  /* what Supabase said when Apple could not be started */
  const [providerError, setProviderError] = useState(null);
  const providers = googleSignInEnabled();
  const lede = WAYS.find(([key]) => key === mode)[2];

  function pick(next) {
    setMode(next);
    setProviderError(null);
  }

  /* the page that turns */
  const sheet = useRef(null);

  /* the forms call this once a sign-in has gone through, with `go` to open the account */
  const turnPage = useCallback(
    (go) => {
      setLeaving(true);
      return turnOver(sheet.current, go, { still });
    },
    [still],
  );

  return (
    <main data-testid="entry-page" data-leaving={leaving} className="relative min-h-screen overflow-hidden">
      <div ref={sheet} data-testid="entry-sheet" className="relative min-h-screen overflow-hidden bg-white">
      {/* On a desktop the page is drawn at 90%, the proportions the product
          owner chose (SCRUM-182). Inside it every size taken from the window
          is divided by 0.9, so it lays out as the browser's own 90% zoom
          would. The pull string stays outside it: it measures the page. */}
      <div className="lg:[zoom:0.9]">
      {/* people along the whole bottom, behind everything, standing still */}
      <WalkingCrowd count={16} height={230} className="absolute inset-x-0 bottom-0 hidden h-[230px] lg:block" />
      <WalkingCrowd count={8} height={170} className="absolute inset-x-0 bottom-0 h-[170px] lg:hidden" />

      <div className="relative z-10 flex min-h-screen flex-col px-6 pb-[150px] sm:px-12 lg:grid lg:min-h-[calc(100vh/0.9)] lg:grid-cols-[minmax(0,1fr)_500px] lg:gap-10 lg:pl-[clamp(3rem,calc(6.25vw/0.9),90px)] lg:pb-[230px] lg:pr-[clamp(3rem,calc(7.6vw/0.9),110px)]">
        <div className="pt-10 lg:col-start-1 lg:row-start-1 lg:pt-[clamp(56px,calc(100vh/0.9-640px),170px)]">
          {/* the line height is set apart from the classes: a size class would otherwise take its place */}
          <h1
            className="text-[min(13vw,72px)] font-extrabold tracking-[-0.035em] whitespace-nowrap text-ink lg:text-[min(120px,calc((100vw/0.9-640px)/6.2))]"
            style={{ lineHeight: 1 }}
          >
            <span className="sr-only">Find your path to the right job</span>
            {HEADLINE.map((line, i) => (
              <span key={i} aria-hidden className="block">
                {line}
              </span>
            ))}
          </h1>
          <p className="mt-4 text-[16px] leading-[1.45] text-muted-ink lg:mt-[26px] lg:text-[min(22px,calc(1.6vw/0.9))]">
            Courses, skills and advisors for Tulane students, in one place.
          </p>
        </div>

        <div className="flex justify-center pt-[min(44vw,200px)] lg:col-start-2 lg:row-start-1 lg:block lg:pt-[clamp(150px,calc(100vh/0.9-560px),232px)]">
          <div className="relative w-full max-w-[500px]">
            {/* the streetcar with its name, about the card's width, its speed lines past the right */}
            <WelcomeScene className="absolute bottom-full left-[-11.41%] w-[122.82%] translate-y-[26.65%]" />
            {/* the six, inside the card's sides less its corner radius, their lower half behind it */}
            <WelcomeLine className="absolute inset-x-7 bottom-full" />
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
                    <SignInForm key="signin" onSignedIn={turnPage} />
                  ) : (
                    <CreateAccountForm key="create" onSignedIn={turnPage} />
                  )}
                </div>
              </EntryCard>
            </div>
          </div>
        </div>
      </div>
      </div>
      <PullString />
      </div>
    </main>
  );
}
