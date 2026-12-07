import { useCallback, useRef, useState } from "react";
import { useReducedMotion } from "framer-motion";
import { googleSignInEnabled } from "@/auth/googleSignIn";
import { AppleSignInButton } from "@/components/AppleSignInButton";
import { GoogleSignInButton } from "@/components/GoogleSignInButton";
import { cn } from "@/lib/utils";
import { CreateAccountForm } from "./CreateAccountForm";
import { END_S, easeInOut, polygon, turnAt } from "./pageTurn";
import { EntryCard, EntryError, OrDivider } from "./EntryParts";
import { SignInForm } from "./SignInForm";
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

/* The page turn on signing in (SCRUM-172, see pageTurn.js): the bottom-right
   corner lifts and folds over to the top-left, the app's pastel ground
   showing where the page was. */
const TURN_MS = 1150;
/* under reduced motion the page only fades */
const FADE_MS = 300;

/**
 * The signed-out page, at /start, /sign-in and /create-account (SCRUM-170,
 * the product owner's option 5): the sign-in card on the left with the
 * streetcar and its six standing on its top edge, the headline large and
 * right-aligned on the right, and a row of people along the whole bottom.
 * Signed out it is black and white and still (SCRUM-172). When an email
 * sign-in or sign-up goes through, the page turns like a page in a book, its
 * bottom-right corner lifting and folding over to the top-left, the app's
 * pastel ground showing behind (under reduced motion the page fades), and
 * the forms then open the account. The card's switch picks between making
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

  /* the forms wait on this once a sign-in has gone through, then move on */
  const sheet = useRef(null);
  const flap = useRef(null);

  /* the forms wait on this once a sign-in has gone through, then move on */
  const turnPage = useCallback(() => {
    setLeaving(true);
    const page = sheet.current;
    const back = flap.current;
    if (still || !page || !back) {
      if (page) {
        page.style.transition = `opacity ${FADE_MS}ms ease-out`;
        page.style.opacity = "0";
      }
      return new Promise((resolve) => setTimeout(resolve, FADE_MS));
    }
    const W = page.clientWidth;
    const H = page.clientHeight;
    return new Promise((resolve) => {
      const start = performance.now();
      const frame = (now) => {
        const t = Math.min(1, (now - start) / TURN_MS);
        const turn = turnAt(W, H, easeInOut(t) * END_S);
        page.style.clipPath = polygon(turn.page);
        back.style.clipPath = polygon(turn.flap);
        back.style.background = `linear-gradient(${turn.angle}deg, #d8d6cf 0%, #f2f1ec 22%, #fbfaf7 100%)`;
        if (t < 1) requestAnimationFrame(frame);
        else resolve();
      };
      requestAnimationFrame(frame);
    });
  }, [still]);

  return (
    <main data-testid="entry-page" data-leaving={leaving} className="relative min-h-screen overflow-hidden">
      {/* the app's ground, behind the page, seen as the streetcar pulls the page away */}
      <div className="pastel-backdrop" aria-hidden="true" />
      <div ref={sheet} data-testid="entry-sheet" className="relative min-h-screen overflow-hidden bg-white">
      {/* people along the whole bottom, behind everything, standing still */}
      <WalkingCrowd count={16} height={230} className="absolute inset-x-0 bottom-0 hidden h-[230px] lg:block" />
      <WalkingCrowd count={8} height={170} className="absolute inset-x-0 bottom-0 h-[170px] lg:hidden" />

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
      {/* the back of the page as it folds over, with its shadow on the page below */}
      <div aria-hidden className="pointer-events-none absolute inset-0 z-20 drop-shadow-[-10px_-6px_18px_rgba(0,0,0,0.22)]">
        <div ref={flap} data-testid="page-flap" className="absolute inset-0" style={{ clipPath: "polygon(0 0, 0 0, 0 0)" }} />
      </div>
    </main>
  );
}
