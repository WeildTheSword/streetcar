import { Check } from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import wordcar from "@/assets/entry/streetcar-wordcar.png";
import { LINE, LINE_SPAN, PERSON_W, STEP } from "@/components/entry/lineGeometry";
import { cn } from "@/lib/utils";
import { ShotgunStreet } from "./ShotgunStreet";

/* the transfer's tear-off tabs, one a step, each in its pastel while it is the current one */
const TABS = [
  ["Profile", "#bfe8cf"],
  ["Transcript", "#f7c5cc"],
  ["Ticket", "#bfddf3"],
];

const EASE = [0.16, 1, 0.3, 1];

/**
 * The streetcar transfer that holds an onboarding step (SCRUM-179): a column
 * of tear-off tabs down its left side, one a step, the steps before `step`
 * ticked off and `step` (from 0) in its colour, then a perforation, and the
 * step's own content under a TRANSFER header. `complete` ticks `step` off
 * too, as the ticket does once it is issued; the slip keeps its number.
 */
export function TransferSlip({ step, complete = false, children }) {
  return (
    <div
      data-testid="transfer-slip"
      className="relative z-10 grid overflow-hidden rounded-[24px] border-[2.5px] border-ink bg-surface shadow-[0_24px_60px_rgba(15,16,17,0.12)] max-sm:grid-cols-1 sm:grid-cols-[104px_minmax(0,1fr)]"
    >
      <ol aria-label="Steps" className="grid border-dashed border-ink max-sm:grid-cols-3 max-sm:border-b-[3px] sm:grid-rows-3 sm:border-r-[3px]">
        {TABS.map(([name, colour], i) => {
          const done = i < step || (complete && i === step);
          const current = i === step && !complete;
          return (
            <li
              key={name}
              aria-current={current ? "step" : undefined}
              className={cn(
                "flex flex-col items-center justify-center gap-1 px-1 text-[10px] max-sm:py-3 font-extrabold tracking-[0.1em] uppercase sm:text-[11.5px]",
                i < TABS.length - 1 && "border-ink max-sm:border-r-[2.5px] sm:border-b-[2.5px]",
                !done && !current && "text-muted-ink",
              )}
              style={{ background: done ? TABS[0][1] : current ? colour : "#fff" }}
            >
              {done ? (
                <Check className="size-7" strokeWidth={3} aria-hidden />
              ) : (
                <span aria-hidden className="text-[28px] leading-none font-black sm:text-[42px]">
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

/* the six, in their colours, by their number in the phone's line */
const SIX = import.meta.glob("../../assets/entry/line/peep-*.png", { eager: true, import: "default" });
const sixOf = (id) => SIX[`../../assets/entry/line/peep-${String(id).padStart(3, "0")}.png`];

/* The logo laid out as the sign-in page lays it (EntryPage, WelcomeScene and
   lineGeometry), in the sign-in card's units, the card 500 wide: the
   streetcar 500 wide from 32 in, its top 172 above the card's top edge; the
   six in a box 444 wide from 28 in, standing so the card's edge comes
   CARD_AT down them. Here there is no card, so they fade out where it would
   start to hide them, a little below. The box is 540 by 212 of those units. */
const BOX_W = 540;
const BOX_H = 212;
const pct = (n, of) => `${((n / of) * 100).toFixed(3)}%`;
const LINE_W = 444;
const PERSON_H = (LINE_W / LINE_SPAN) * 170;

/**
 * The logo as the phone shows it: the streetcar with its name down the side
 * and the six standing in front of it in their colours, drawn from the full
 * size art. The streetcar pulls in from the right and the six step up.
 */
function StreetcarWithSix({ still }) {
  return (
    <div
      data-testid="boarding-logo"
      className="relative w-[min(84vw,360px)] lg:w-[min(32vw,440px)]"
      style={{ aspectRatio: `${BOX_W} / ${BOX_H}` }}
    >
      <motion.img
        src={wordcar}
        alt="Streetcar"
        className="absolute max-w-none"
        style={{ left: pct(32.4, BOX_W), top: pct(4, BOX_H), width: pct(500, BOX_W) }}
        initial={still ? false : { opacity: 0, x: 60 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.9, ease: EASE }}
      />
      <div
        aria-hidden
        className="absolute"
        style={{
          left: pct(28, BOX_W),
          width: pct(LINE_W, BOX_W),
          top: pct(172 - 102.3, BOX_H),
          height: pct(PERSON_H, BOX_H),
          maskImage: "linear-gradient(to bottom, #000 58%, transparent 77%)",
          WebkitMaskImage: "linear-gradient(to bottom, #000 58%, transparent 77%)",
        }}
      >
        {LINE.map((id, i) => (
          <motion.img
            key={id}
            src={sixOf(id)}
            alt=""
            data-testid="boarding-person"
            className="absolute top-0 h-full max-w-none"
            style={{ left: pct(i * STEP, LINE_SPAN), width: pct(PERSON_W, LINE_SPAN) }}
            initial={still ? false : { opacity: 0, y: 26 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.45 + i * 0.09, ease: EASE }}
          />
        ))}
      </div>
    </div>
  );
}

/**
 * The walk through on the left: what to do, one line at a time, the lines
 * before `at` ticked off and `at` itself standing out, so the student always
 * sees the next thing to do. A line is its text, or `{ text, value }` with a
 * value shown on its right once it has one, as the ticket scan's stages are.
 * `settled` skips the lines' arrival, for a frame already on screen.
 */
function Walkthrough({ steps, at, still, settled }) {
  const lines = steps.map((step) => (typeof step === "string" ? { text: step, value: null } : step));
  const valued = steps.some((step) => typeof step !== "string");
  return (
    <ol aria-label="What to do" className={cn("mt-6 grid gap-2.5 lg:mt-8", valued ? "max-w-[500px]" : "max-w-[460px]")}>
      {lines.map(({ text, value }, i) => {
        const done = i < at;
        const current = i === at;
        return (
          <motion.li
            key={text}
            aria-current={current ? "step" : undefined}
            initial={still || settled ? false : { opacity: 0, x: -16 }}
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
            {value && (
              <motion.span
                className={cn(
                  "relative ml-auto self-center pl-3 text-[13px] font-medium whitespace-nowrap tabular-nums lg:text-[13.5px]",
                  current ? "text-ink-2" : "text-muted-ink",
                )}
                initial={still ? false : { opacity: 0 }}
                animate={{ opacity: current ? 0.75 : 1 }}
                transition={{ duration: 0.45, delay: current ? 0.15 : 0, ease: EASE }}
              >
                {value}
              </motion.span>
            )}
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
 * A narrow window stacks them. Still under Reduce Motion. `settled` is for a
 * step that opens with the frame already on screen (the ticket scan): the
 * logo, ALL ABOARD. and the walk are simply there. `complete` is the slip's.
 */
export function BoardingFrame({ step, steps, at = 0, complete = false, settled = false, children }) {
  const reduced = useReducedMotion();
  /* nothing arrives: under Reduce Motion, or when the frame was already on screen */
  const still = reduced || settled;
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
          <Walkthrough steps={steps} at={at} still={reduced} settled={settled} />
        </div>
        <TransferSlip step={step} complete={complete}>
          {children}
        </TransferSlip>
      </div>
    </div>
  );
}
