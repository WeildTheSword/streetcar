import { Check } from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import wordcar from "@/assets/entry/streetcar-wordcar.png";
import { cn } from "@/lib/utils";
import { ShotgunStreet } from "./ShotgunStreet";

/* the transfer's tear-off tabs, one a step, each in its pastel while it is the current one */
const TABS = [
  ["Profile", "#bfe8cf"],
  ["Transcript", "#f7c5cc"],
  ["Fingerprint", "#bfddf3"],
];

/* the six standing in front of the streetcar, as in the logo, in their colours */
const SIX = Object.values(import.meta.glob("../../assets/entry/line/peep-*.png", { eager: true, import: "default" }));

const EASE = [0.16, 1, 0.3, 1];

/**
 * The streetcar transfer that holds an onboarding step (SCRUM-179): a column
 * of tear-off tabs down its left side, one a step, the steps before `step`
 * ticked off and `step` (from 0) in its colour, then a perforation, and the
 * step's own content under a TRANSFER header.
 */
export function TransferSlip({ step, children }) {
  return (
    <div
      data-testid="transfer-slip"
      className="relative z-10 grid grid-cols-[72px_minmax(0,1fr)] overflow-hidden rounded-[24px] border-[2.5px] border-ink bg-surface shadow-[0_24px_60px_rgba(15,16,17,0.12)] sm:grid-cols-[104px_minmax(0,1fr)]"
    >
      <ol aria-label="Steps" className="grid grid-rows-3 border-r-[3px] border-dashed border-ink">
        {TABS.map(([name, colour], i) => {
          const done = i < step;
          const current = i === step;
          return (
            <li
              key={name}
              aria-current={current ? "step" : undefined}
              className={cn(
                "flex flex-col items-center justify-center gap-1 px-1 text-[10px] font-extrabold tracking-[0.1em] uppercase sm:text-[11.5px]",
                i < TABS.length - 1 && "border-b-[2.5px] border-ink",
                !done && !current && "text-muted-ink",
              )}
              style={{ background: done ? TABS[0][1] : current ? colour : "#fff" }}
            >
              {done ? (
                <Check className="size-7" strokeWidth={3} aria-hidden />
              ) : (
                <span aria-hidden className="text-[34px] leading-none font-black sm:text-[42px]">
                  {i + 1}
                </span>
              )}
              <span>
                {name}
                {done && <span className="sr-only"> (done)</span>}
              </span>
            </li>
          );
        })}
      </ol>
      <div className="min-w-0 px-5 py-7 sm:px-9 sm:py-9">
        <div className="flex justify-between text-[11px] font-extrabold tracking-[0.14em] text-muted-ink sm:text-[12px]">
          <span>TRANSFER</span>
          <span>NO. {String(step + 1).padStart(4, "0")}</span>
        </div>
        <div className="mt-3 mb-6 h-[2.5px] bg-ink" />
        {children}
      </div>
    </div>
  );
}

/** The streetcar with its six standing in front of it, as in the logo; they arrive one after another. */
function StreetcarWithSix({ still }) {
  return (
    <div className="relative w-[min(78vw,330px)] lg:w-[min(34vw,460px)]" style={{ aspectRatio: "1275 / 470" }}>
      <motion.img
        src={wordcar}
        alt="Streetcar"
        className="absolute top-0 left-0 w-full"
        initial={still ? false : { opacity: 0, x: 80 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.9, ease: EASE }}
      />
      <div aria-hidden className="absolute right-[24%] bottom-0 left-[7%] flex items-end justify-between">
        {SIX.map((src, i) => (
          <motion.img
            key={src}
            src={src}
            alt=""
            data-testid="boarding-person"
            className="-mx-[2%] h-auto w-[19%]"
            initial={still ? false : { opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.5 + i * 0.09, ease: EASE }}
          />
        ))}
      </div>
    </div>
  );
}

/**
 * The walk through on the left: what to do, one line at a time, the lines
 * before `at` ticked off and `at` itself standing out, so the student always
 * sees the next thing to do.
 */
function Walkthrough({ steps, at, still }) {
  return (
    <ol aria-label="What to do" className="mt-6 grid max-w-[460px] gap-2.5 lg:mt-8">
      {steps.map((text, i) => {
        const done = i < at;
        const current = i === at;
        return (
          <motion.li
            key={text}
            aria-current={current ? "step" : undefined}
            initial={still ? false : { opacity: 0, x: -16 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.5, delay: 1.3 + i * 0.12, ease: EASE }}
            className={cn(
              "relative flex items-start gap-3 rounded-[14px] px-3 py-2.5 text-[15px] leading-snug transition-colors duration-300 lg:text-[16.5px]",
              current ? "font-semibold text-ink" : done ? "text-muted-ink" : "text-muted-ink-2",
            )}
          >
            {current && (
              <motion.span
                layoutId="walkthrough-current"
                aria-hidden
                className="absolute inset-0 rounded-[14px] border-[2px] border-ink bg-[#f7c5cc]/70"
                transition={still ? { duration: 0 } : { duration: 0.45, ease: EASE }}
              />
            )}
            <span
              aria-hidden
              className={cn(
                "relative flex size-6 shrink-0 items-center justify-center rounded-full border-[2px] border-ink text-[12px] font-bold",
                done ? "bg-[#bfe8cf]" : current ? "bg-ink text-white" : "bg-white",
              )}
            >
              {done ? <Check className="size-3.5" strokeWidth={3.5} /> : i + 1}
            </span>
            <span className="relative">
              {text}
              {done && <span className="sr-only"> (done)</span>}
            </span>
          </motion.li>
        );
      })}
    </ol>
  );
}

/**
 * The onboarding page around a step (SCRUM-179, the product owner's pick of
 * two mockups put together): the pastel ground; on the left the streetcar
 * with its six, "ALL ABOARD." and a walk through of what to do (`steps`, the
 * one at `at` standing out), all arriving in turn; the step itself on a
 * TransferSlip on the right; and a street of shotgun houses along the bottom.
 * A narrow window stacks them. Still under Reduce Motion.
 */
export function BoardingFrame({ step, steps, at = 0, children }) {
  const still = useReducedMotion();
  const line = (delay) => ({
    initial: still ? false : { y: "105%" },
    animate: { y: "0%" },
    transition: { duration: 0.8, delay, ease: EASE },
  });
  return (
    <div className="relative min-h-screen overflow-hidden">
      <div className="pastel-backdrop" aria-hidden="true" />
      <ShotgunStreet height={220} className="absolute inset-x-0 bottom-0" />
      <div className="relative mx-auto flex min-h-screen max-w-[1440px] flex-col gap-8 px-5 pt-8 pb-[200px] sm:px-10 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,640px)] lg:items-start lg:gap-14 lg:px-[clamp(3rem,7vw,120px)] lg:pt-12 lg:pb-[170px]">
        <div>
          <StreetcarWithSix still={still} />
          <p
            aria-hidden
            className="mt-5 text-[min(16vw,64px)] leading-[0.95] font-black tracking-[-0.04em] text-ink lg:mt-7 lg:text-[min(7vw,96px)]"
          >
            <span className="block overflow-hidden pb-[0.04em]">
              <motion.span className="block" {...line(0.7)}>
                ALL
              </motion.span>
            </span>
            <span className="block overflow-hidden pb-[0.04em]">
              <motion.span className="block" {...line(0.85)}>
                ABOARD.
              </motion.span>
            </span>
          </p>
          <Walkthrough steps={steps} at={at} still={still} />
        </div>
        <TransferSlip step={step}>{children}</TransferSlip>
      </div>
    </div>
  );
}
