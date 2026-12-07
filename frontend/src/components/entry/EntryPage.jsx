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
import { WelcomeLine, WelcomeScene } from "./WelcomeScene";
import { useWelcomeClock } from "./welcomeClock";

const WAYS = [
  ["create", "Get started", "Use your Tulane Google account, or sign up with your email."],
  ["signin", "I already have an account", "Log in to see your path to the job you want."],
];

/**
 * The signed-out page, at /start, /sign-in and /create-account (SCRUM-170,
 * the product owner's option 5): on one pastel ground, the sign-in card on
 * the left with the phone's welcome playing on its top edge, the headline
 * large and right-aligned on the right, and one row of people walking by
 * along the whole bottom. The streetcar drops onto STREETCAR and springs up,
 * and six people stop behind the card's top edge, inside its sides. The
 * card's switch picks between making an account and signing in; under it
 * come Google and Apple, then the form. `initial` is the side it opens on.
 * A narrow window stacks the headline, the card, then the people.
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
      {/* people walking by along the whole bottom, behind everything */}
      <WalkingCrowd count={16} height={230} className="absolute inset-x-0 bottom-0 hidden h-[230px] lg:block" />
      <WalkingCrowd count={8} height={170} className="absolute inset-x-0 bottom-0 h-[170px] lg:hidden" />

      <div className="relative z-10 flex min-h-screen flex-col px-6 pb-[150px] sm:px-12 lg:grid lg:grid-cols-[500px_minmax(0,1fr)] lg:gap-10 lg:pr-[clamp(3rem,6.25vw,90px)] lg:pb-16 lg:pl-[clamp(3rem,7.6vw,110px)]">
        <div className="pt-10 lg:col-start-2 lg:row-start-1 lg:pt-[170px] lg:text-right">
          <WelcomeHeadline
            clock={clock}
            className="text-[min(13vw,72px)] text-ink lg:text-[min(120px,calc((100vw-640px)/6.2))]"
          />
          <p className="mt-4 text-[16px] leading-[1.45] text-muted-ink lg:mt-[26px] lg:text-[min(22px,1.6vw)]">
            Courses, skills and advisors for Tulane students, in one place.
          </p>
        </div>

        <div className="flex justify-center pt-[min(44vw,200px)] lg:col-start-1 lg:row-start-1 lg:block lg:pt-[232px]">
          <div className="relative w-full max-w-[500px]">
            {/* the streetcar landing on its name, about the card's width, its speed lines past the right */}
            <WelcomeScene
              clock={clock}
              className="absolute bottom-full left-[-11.41%] w-[122.82%] translate-y-[26.65%]"
            />
            {/* the six, inside the card's sides less its corner radius, their lower half behind it */}
            <WelcomeLine clock={clock} className="absolute inset-x-7 bottom-full" />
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
