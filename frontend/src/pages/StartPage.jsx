import { Link, Navigate } from "react-router-dom";
import { useAuth } from "@/auth/useAuth";
import crowd from "@/assets/entry/welcome-crowd.png";

const WAY_ON =
  "flex h-14 w-full items-center justify-center rounded-[14px] text-[15.5px] font-semibold outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/40 sm:text-[16px]";

/**
 * The welcome, where a signed-out person lands: the phone's /start laid out
 * for a wide screen. The headline and the two ways on sit to the left, and
 * the streetcar with its line of people stands to the right on the bottom of
 * the window, its speed lines running off the edge as on the phone. On a narrow window it stacks as on the phone: headline, the
 * streetcar and its people, then the two ways on.
 */
export function StartPage() {
  const { session } = useAuth();
  if (session) return <Navigate to="/" replace />;

  return (
    <main className="flex min-h-screen flex-col overflow-hidden bg-canvas lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] lg:grid-rows-[1fr_auto_auto_1fr]">
      <h1
        aria-label="Find your path to the right job"
        className="px-6 pt-[clamp(4rem,12vh,8rem)] text-[min(9vw,56px)] leading-[1.04] font-extrabold tracking-[-0.03em] whitespace-nowrap text-ink sm:px-12 lg:col-start-1 lg:row-start-2 lg:pt-0 lg:pl-[max(3rem,calc(50vw-36rem))] lg:text-[clamp(40px,4.2vw,72px)]"
      >
        <span aria-hidden className="block">
          FIND YOUR PATH
        </span>
        <span aria-hidden className="block">
          TO THE <span className="underline decoration-[0.07em] underline-offset-[0.12em]">RIGHT</span>{" "}
          JOB.
        </span>
      </h1>

      {/* the streetcar with its name, the line of people standing in front of it */}
      <div className="mt-auto flex justify-center px-0 pt-10 sm:px-12 lg:col-start-2 lg:row-span-4 lg:row-start-1 lg:mt-0 lg:items-end lg:pt-0 lg:pr-0 lg:pl-0">
        <img src={crowd} alt="Streetcar" className="w-full max-w-[640px] lg:max-w-[1000px]" />
      </div>

      <div className="relative flex flex-col gap-3 bg-canvas px-6 pt-4 pb-8 sm:px-12 lg:col-start-1 lg:row-start-3 lg:max-w-[calc(440px+max(3rem,calc(50vw-36rem)))] lg:bg-transparent lg:pt-12 lg:pb-0 lg:pl-[max(3rem,calc(50vw-36rem))]">
        <Link to="/create-account" className={`${WAY_ON} bg-ink text-white hover:bg-ink-2`}>
          Get started
        </Link>
        <Link
          to="/sign-in"
          className={`${WAY_ON} border-[1.5px] border-[#e2e1dc] bg-surface text-ink hover:bg-sidebar-bg`}
        >
          I already have an account
        </Link>
        <p className="mt-1 max-w-[340px] text-[16px] leading-[23px] text-muted-ink">
          Courses, skills and advisors for Tulane students, in one place.
        </p>
      </div>
    </main>
  );
}
