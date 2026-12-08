import { useEffect, useState } from "react";
import { ArrowRight, Loader2, ShieldCheck } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { ALUMNI_DETAIL, COHORT_DETAIL, SIGNALS_DETAIL, TicketBack, TicketFront } from "./TicketCard";

/*
 * Issuing the ticket (SCRUM-214), as scan2-hd.html's Option 2, the Student ID
 * card, on its timings: four stages from 0.5 s, then the ticket is ready at
 * 6.3 s and the card flips to the strongest path. Pastel, inside the real
 * ALL ABOARD frame; under Reduce Motion the finished ticket simply stands.
 */

/** Each stage's start and end, in ms from the scan's start. */
export const SCAN_STAGES = [
  [500, 2000],
  [2000, 3500],
  [3500, 5000],
  [5000, 6300],
];
/** When the ticket is ready, in ms. */
export const SCAN_DONE = 6300;
export const SCAN_LABELS = [
  "Reading your transcript",
  "Matching cohort outcomes",
  "Scanning alumni graph",
  "Printing your ticket",
];
/** Each stage's line once read, the first being the student's own transcript. */
export const scanDetails = (transcript) => [transcript, COHORT_DETAIL, ALUMNI_DETAIL, SIGNALS_DETAIL];

const EASE = [0.16, 1, 0.3, 1];
const INOUT = [0.45, 0, 0.55, 1];
const DONE_STAGE = SCAN_STAGES.length;
/* each waiting field's bar, as wide as Option 2 draws it */
const BAR_W = [168, 176, 160, 132];

/**
 * The scan's clock: -1 before the first stage, then each stage (0 to 3) at
 * its start, then 4 once the ticket is ready. It starts when `running` does;
 * under Reduce Motion (`still`) it is ready at once.
 */
export function useScanClock(running, still) {
  const [stage, setStage] = useState(-1);
  useEffect(() => {
    if (!running || still) return undefined;
    const timers = [
      ...SCAN_STAGES.map(([start], i) => setTimeout(() => setStage(i), start)),
      setTimeout(() => setStage(DONE_STAGE), SCAN_DONE),
    ];
    return () => timers.forEach(clearTimeout);
  }, [running, still]);
  return running && still ? DONE_STAGE : stage;
}

/**
 * A field on the card: a bar while it waits, the bar shimmering while its
 * stage runs, then the value, which fades in as the stage ends.
 */
function Field({ index, stage, value, still }) {
  const state = stage > index ? "shown" : stage === index ? "reading" : "waiting";
  const [start, end] = SCAN_STAGES[index];
  /* the value comes in over the stage's last 0.35 s and 0.1 s past it */
  const reveal = { delay: (end - start) / 1000 - 0.35, duration: 0.45, ease: EASE };
  return (
    <>
      {state !== "shown" && !still && (
        <motion.span
          aria-hidden="true"
          className="absolute top-[6px] left-0 h-[9px] overflow-hidden rounded-full"
          style={{ width: BAR_W[index], background: state === "reading" ? "#e3dff2" : "#eceae5" }}
          animate={{ opacity: state === "reading" ? 0 : 1 }}
          transition={state === "reading" ? reveal : { duration: 0 }}
        >
          {state === "reading" && (
            <motion.b
              className="absolute inset-y-0 w-[60px] bg-[linear-gradient(90deg,rgb(255_255_255/0),rgb(255_255_255/0.95),rgb(255_255_255/0))]"
              initial={{ x: -70 }}
              animate={{ x: 200 }}
              transition={{ duration: 0.75, ease: "linear", repeat: Infinity }}
            />
          )}
        </motion.span>
      )}
      {state !== "waiting" && (
        <motion.span
          className="relative block truncate"
          initial={still || state === "shown" ? false : { opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={reveal}
        >
          {value}
        </motion.span>
      )}
    </>
  );
}

/** The holographic sheen that passes over the card once a stage, and the gloss just behind it. */
function Sheen({ from, to, delay, duration, holo }) {
  return (
    <motion.div
      data-testid="ticket-sheen"
      aria-hidden="true"
      className="pointer-events-none absolute -top-[30%] left-0 h-[160%]"
      style={{ rotate: 18 }}
      initial={{ x: from }}
      animate={{ x: to }}
      transition={{ delay, duration, ease: INOUT }}
    >
      {holo && (
        <span
          className="absolute inset-y-0 left-0 w-[190px] opacity-[0.42]"
          style={{
            background:
              "linear-gradient(90deg, rgb(255 255 255 / 0), #bfe8cf 18%, #bfddf3 36%, #d9ccf2 52%, #f7c5cc 68%, #f8e7a6 84%, rgb(255 255 255 / 0))",
          }}
        />
      )}
      <span
        className="absolute inset-y-0 w-[70px]"
        style={{
          left: holo ? 60 : 0,
          background: "linear-gradient(90deg, rgb(255 255 255 / 0), rgb(255 255 255 / .78), rgb(255 255 255 / 0))",
        }}
      />
    </motion.div>
  );
}

/** The stage segments beside the FERPA line, each filling over its own stage. */
function Segments({ stage }) {
  return (
    <span aria-hidden="true" className="flex gap-1.5">
      {SCAN_STAGES.map(([start, end], i) => (
        <i key={start} className="relative block h-1.5 w-[30px] overflow-hidden rounded-full bg-[#eceae5]">
          <motion.b
            className="absolute inset-y-0 left-0 rounded-full bg-ink"
            initial={false}
            animate={{ width: stage > i ? "100%" : stage === i ? ["0%", "100%"] : "0%" }}
            transition={stage === i ? { duration: (end - start) / 1000, ease: "linear" } : { duration: 0 }}
          />
        </i>
      ))}
    </span>
  );
}

/**
 * The ticket step's slip body: the heading, the Student ID card with the
 * student's own character, and the FERPA line. `stage` is useScanClock's.
 * Once the ticket is ready the heading names the strongest path, the card
 * flips to it and Continue to my path is offered (`onContinue`).
 */
export function TicketScan({
  stage,
  still = false,
  firstName,
  name,
  program,
  major,
  character,
  path,
  transcript,
  pending = false,
  onContinue,
}) {
  const done = stage >= DONE_STAGE;
  const details = scanDetails(transcript);
  const rows = ["Transcript", "Cohort", "Alumni", "Path"].map((label, i) => ({
    label,
    value: <Field index={i} stage={stage} value={i === 3 ? path : details[i]} still={still} />,
  }));
  /* the back's signals are the student's own figures only: their credits and GPA */
  const pills = transcript ? transcript.split(" · ") : [];
  const swap = (enter) => ({
    initial: still ? false : { opacity: 0, y: enter },
    animate: { opacity: 1, y: 0 },
    exit: { opacity: 0, y: -14, transition: { duration: 0.3 } },
    transition: { delay: 0.15, duration: 0.45, ease: EASE },
  });
  const sweeping = !still && stage >= 0 && !done;

  return (
    <div className="flex flex-col">
      <div className="grid">
        <AnimatePresence initial={false}>
          <motion.span
            key={done ? "ready" : "building"}
            {...swap(0)}
            className="[grid-area:1/1] text-[12px] font-bold tracking-[0.14em] text-muted-ink uppercase"
          >
            {done ? "Your ticket is ready" : "Building your ticket"}
          </motion.span>
        </AnimatePresence>
      </div>
      <div className="mt-2 grid">
        <AnimatePresence initial={false}>
          {done ? (
            <motion.div key="ready" {...swap(16)} className="[grid-area:1/1]">
              <p className="text-[18px] leading-[1.15] font-extrabold tracking-[-0.02em] text-ink-2 sm:text-[20px]">
                {firstName}, your strongest path is
              </p>
              <h1 className="mt-2 text-[30px] leading-none font-black tracking-[-0.035em] text-ink sm:text-[38px]">
                <span className="bg-[linear-gradient(transparent_58%,#bfddf3_58%,#bfddf3_92%,transparent_92%)] px-0.5">
                  {path}
                </span>
                .
              </h1>
            </motion.div>
          ) : (
            <motion.div key="building" {...swap(0)} className="[grid-area:1/1]">
              <h1 className="text-[30px] leading-none font-black tracking-[-0.035em] text-ink sm:text-[38px]">
                Hold still, {firstName}.
              </h1>
              <p className="mt-2 text-[13.5px] leading-relaxed text-muted-ink">This takes a moment.</p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* the card lands, prints, fills in and flips */}
      <motion.div
        className="relative mt-7 w-full max-w-[459px]"
        style={{ perspective: 1400 }}
        initial={still ? false : { opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ y: { duration: 0.6, ease: EASE }, opacity: { duration: 0.35 } }}
      >
        <span
          aria-hidden="true"
          className="absolute inset-x-[30px] -bottom-[22px] h-[26px] rounded-[50%] bg-[radial-gradient(closest-side,rgba(15,16,17,0.18),rgba(15,16,17,0))]"
        />
        <motion.div
          data-testid="ticket-flip"
          data-flipped={done ? "true" : "false"}
          className="relative"
          style={{ transformStyle: "preserve-3d" }}
          initial={false}
          animate={done ? { rotateY: 180, y: [0, -14, 0], scale: [1, 1.03, 1] } : { rotateY: 0 }}
          transition={still ? { duration: 0 } : { delay: 0.05, duration: 0.9, ease: INOUT }}
        >
          <div aria-hidden={done ? "true" : undefined} style={{ backfaceVisibility: "hidden", WebkitBackfaceVisibility: "hidden" }}>
            <TicketFront name={name} program={program} character={character} rows={rows} printing={!still}>
              {sweeping && (
                <Sheen key={stage} from={-260} to={520} delay={0.05} duration={1.2} holo />
              )}
            </TicketFront>
          </div>
          <div
            aria-hidden={done ? undefined : "true"}
            className="absolute inset-0"
            style={{ transform: "rotateY(180deg)", backfaceVisibility: "hidden", WebkitBackfaceVisibility: "hidden" }}
          >
            <TicketBack className="h-full" path={path} who={[name, major].filter(Boolean).join(" · ")} pills={pills}>
              {done && !still && <Sheen from={-140} to={520} delay={0.85} duration={0.6} />}
            </TicketBack>
          </div>
        </motion.div>
      </motion.div>

      <div className="mt-9 flex items-center justify-between gap-4 border-t border-hairline pt-5 max-sm:flex-col max-sm:items-stretch">
        <p className="flex max-w-[262px] items-start max-sm:max-w-none gap-2 text-[12px] leading-[1.45] text-muted-ink">
          <ShieldCheck className="mt-px size-4 shrink-0 text-mint" aria-hidden="true" />
          Streetcar reads only what you opted in to share under the FERPA School-Official Authorization. Every view
          is attributable.
        </p>
        {done ? (
          <motion.div
            className="max-sm:w-full"
            initial={still ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.5, duration: 0.6, ease: EASE }}
          >
            <Button
              onClick={onContinue}
              disabled={pending}
              className="h-9 rounded-lg bg-ink text-[13px] font-medium hover:bg-ink-2 max-sm:h-11 max-sm:w-full"
            >
              {pending ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  Opening your path
                </>
              ) : (
                <>
                  Continue to my path
                  <ArrowRight className="size-4" />
                </>
              )}
            </Button>
          </motion.div>
        ) : (
          <Segments stage={stage} />
        )}
      </div>
    </div>
  );
}
