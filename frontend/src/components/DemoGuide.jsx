import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, X } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/auth/useAuth";
import { Dawn } from "@/components/Dawn";
import { keyDelay } from "@/lib/dawnEyes";
import { hasSeenTour, markTourSeen } from "@/lib/dawnTour";
import { cn } from "@/lib/utils";

/* Dawn stands outside her speech bubble, at its bottom left, as on the phone */
const DAWN_SIZE = 64;
const DAWN_GAP = 14;
const BUBBLE_WIDTH = 360;
/* the whole guide, Dawn and her bubble */
const CARD_WIDTH = DAWN_SIZE + DAWN_GAP + BUBBLE_WIDTH;

const INTRO_STEP = {
  title: "Hi, I'm Dawn.",
  body: "I'll walk you through Streetcar one piece at a time and look at whatever I'm talking about. Press Next when you're ready, or close me any time.",
  intro: true,
};

const stillness = () =>
  typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/** Her line typed one letter at a time, about 38 ms a key with a little
 *  jitter. Under reduced motion the whole line is there at once. */
function useTyping(text) {
  const [still] = useState(stillness);
  const [typed, setTyped] = useState({ text: null, count: 0 });

  useEffect(() => {
    if (still || !text) return undefined;
    let count = 0;
    let timer = null;
    const key = () => {
      count += 1;
      setTyped({ text, count });
      if (count < text.length) timer = setTimeout(key, keyDelay());
    };
    timer = setTimeout(key, keyDelay());
    return () => clearTimeout(timer);
  }, [text, still]);

  if (still || !text) return text ?? "";
  return typed.text === text ? text.slice(0, typed.count) : "";
}

const NEXT =
  "flex items-center gap-1 rounded-md bg-[#4A9FE0] px-2.5 py-1 text-[12px] font-medium text-white transition-colors hover:bg-[#3B8FD0]";

/** Next on a step whose tour goes on on another page: it goes there, after
 *  `onLeave`. Apart, so only a tour that crosses pages needs a router around it. */
function NextPage({ href, onLeave }) {
  const navigate = useNavigate();
  return (
    <button
      type="button"
      onClick={() => {
        onLeave();
        navigate(href);
      }}
      className={NEXT}
    >
      Next
      <ArrowRight className="size-3" />
    </button>
  );
}

const GAP = 18;
const EDGE = 24;
/* The sidebar is 240px from the md breakpoint up, with the account menu at its foot. */
const SIDEBAR = 240;
const MD = 768;

/**
 * Guided walkthrough, led by Dawn (SCRUM-162).
 *
 * Each step may name a `target`, matched against `[data-tour="<target>"]`. The
 * targeted element is spotlit (everything else dims), this card moves to sit
 * beside it, and Dawn glances toward it. Steps without a target park the card
 * in the bottom-left.
 *
 * Advancing is manual: the reader clicks Next. Each walkthrough, and Dawn's
 * introduction, shows once per account; My Account can bring them back.
 *
 * A tour can run across pages. A step that carries `href` sends its Next to
 * that address, where the next page picks the tour up; `startAt` (counting
 * the tour's own steps from 1) opens it at that step, as a page reached that
 * way does. A tour opened at a step shows even if it was seen before, since
 * the address asked for it. Leaving for the next page marks the introduction
 * seen, so that page does not replay it.
 *
 * The count ("2 of 4") numbers the tour's own steps; Dawn's introduction is
 * not one of them. A page that shows only part of a tour says where its
 * steps sit in the whole: `first` is the number of its first step and
 * `total` the whole tour's length, and `name` is the tour's name (its first
 * step's target), so closing it there marks the whole tour seen.
 */
export function DemoGuide({ steps: rawSteps, tone = "light", intro = false, startAt, first = 1, total, name: tourName }) {
  const { session } = useAuth();
  // A walkthrough is known by its first step, so each screen's is remembered apart.
  const name = tourName ?? rawSteps?.[0]?.target ?? rawSteps?.[0]?.title ?? "tour";
  const resuming = Number.isInteger(startAt) && startAt >= 1 && startAt <= (rawSteps?.length ?? 0);
  // Dawn introduces herself once per account, on the first screen that asks.
  const [withIntro] = useState(() => intro && (resuming || !hasSeenTour(session, "intro")));
  const [tourSeen] = useState(() => !resuming && hasSeenTour(session, name));
  const steps = [...(withIntro ? [INTRO_STEP] : []), ...(tourSeen ? [] : (rawSteps ?? []))];

  const [index, setIndex] = useState(() => (resuming ? (withIntro ? 1 : 0) + startAt - 1 : 0));
  const [dismissed, setDismissed] = useState(false);
  const [rect, setRect] = useState(null);
  const cardRef = useRef(null);
  const [cardHeight, setCardHeight] = useState(210);

  const step = steps[Math.min(index, steps.length - 1)];
  const target = step?.target;
  const typed = useTyping(step?.body);

  const leaveIntro = () => {
    if (withIntro) markTourSeen(session, "intro");
  };

  const close = () => {
    leaveIntro();
    if (!tourSeen && rawSteps?.length) markTourSeen(session, name);
    setDismissed(true);
  };

  const measure = useCallback(() => {
    if (!target) {
      setRect(null);
      return;
    }
    const node = document.querySelector(`[data-tour="${target}"]`);
    setRect(node ? node.getBoundingClientRect() : null);
  }, [target]);

  // Bring the target into view, then track it while the reader scrolls.
  useLayoutEffect(() => {
    if (dismissed) return undefined;
    const node = target ? document.querySelector(`[data-tour="${target}"]`) : null;
    node?.scrollIntoView({ behavior: "smooth", block: "center" });

    // Measuring layout is exactly the "synchronise with an external system"
    // case this rule exempts — the DOM rect cannot be derived during render.
    // oxlint-disable-next-line react/set-state-in-effect
    measure();
    const settle = setTimeout(measure, 420);
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    return () => {
      clearTimeout(settle);
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
    };
  }, [measure, target, dismissed]);

  useEffect(() => {
    if (cardRef.current) setCardHeight(cardRef.current.offsetHeight);
  }, [index, dismissed]);

  if (dismissed || !steps.length || !step) return null;

  const isLast = index >= steps.length - 1;
  const dark = tone === "dark";

  // Park bottom-left (beside the sidebar, never over its account menu) when nothing is targeted; otherwise sit beside the target:
  // to its right when the window has room, so it never covers what it points
  // at or the controls under it, else below it or above it.
  const parkedLeft = window.innerWidth >= MD ? SIDEBAR + EDGE : EDGE;
  // On a phone the guide narrows to the window, an edge's width in from each side.
  const cardWidth = Math.min(CARD_WIDTH, window.innerWidth - 2 * EDGE);
  let placement = { left: parkedLeft, top: window.innerHeight - cardHeight - EDGE };
  const beside = rect && rect.right + GAP + cardWidth + EDGE <= window.innerWidth;
  if (beside) {
    placement = {
      left: rect.right + GAP,
      top: Math.min(Math.max(rect.top, EDGE), Math.max(EDGE, window.innerHeight - cardHeight - EDGE)),
    };
  } else if (rect) {
    const below = rect.bottom + GAP;
    const above = rect.top - cardHeight - GAP;
    placement.top =
      below + cardHeight + EDGE < window.innerHeight
        ? below
        : above > EDGE
          ? above
          : Math.max(EDGE, window.innerHeight - cardHeight - EDGE);
    placement.left = Math.min(
      Math.max(rect.left, EDGE),
      Math.max(EDGE, window.innerWidth - cardWidth - EDGE),
    );
  }

  // Dawn glances from where she sits in the card toward the target's centre,
  // rounded to one of sixteen directions so scrolling does not restart her glance.
  let toward = null;
  if (rect) {
    const angle = Math.atan2(
      rect.top + rect.height / 2 - (placement.top + cardHeight - DAWN_SIZE / 2),
      rect.left + rect.width / 2 - (placement.left + DAWN_SIZE / 2),
    );
    const snapped = Math.round(angle / (Math.PI / 8)) * (Math.PI / 8);
    toward = { x: Math.round(Math.cos(snapped) * 100) / 100, y: Math.round(Math.sin(snapped) * 100) / 100 };
  }
  const typing = typed.length < step.body.length;

  return (
    <>
      {/* Spotlight: one element dims the whole page except the target. */}
      {rect && (
        <div
          aria-hidden
          className="pointer-events-none fixed z-40 rounded-[12px] transition-all duration-300"
          style={{
            top: rect.top - 6,
            left: rect.left - 6,
            width: rect.width + 12,
            height: rect.height + 12,
            boxShadow: "0 0 0 9999px rgba(9,10,12,0.55)",
            outline: "2px solid #4A9FE0",
            outlineOffset: "0px",
            transitionTimingFunction: "cubic-bezier(0.16, 1, 0.3, 1)",
          }}
        />
      )}
      {rect && (
        <div
          aria-hidden
          className="pointer-events-none fixed z-40 rounded-[12px] transition-all duration-300"
          style={{
            top: rect.top - 6,
            left: rect.left - 6,
            width: rect.width + 12,
            height: rect.height + 12,
            boxShadow: "0 0 0 4px rgba(74,159,224,0.28), 0 0 34px 6px rgba(74,159,224,0.35)",
            transitionTimingFunction: "cubic-bezier(0.16, 1, 0.3, 1)",
          }}
        />
      )}

      <div
        ref={cardRef}
        data-testid="dawn-guide"
        className="fixed z-50 flex items-end transition-all duration-300"
        style={{
          width: cardWidth,
          gap: DAWN_GAP,
          top: placement.top,
          left: placement.left,
          transitionTimingFunction: "cubic-bezier(0.16, 1, 0.3, 1)",
        }}
      >
        <Dawn
          size={DAWN_SIZE}
          follow={60}
          bounce={30}
          cue={index}
          toward={toward}
          className="shrink-0 drop-shadow-[0_10px_18px_rgba(0,0,0,0.22)]"
        />

        {/* her speech bubble, its tail pointing back at her */}
        <div
          data-testid="dawn-bubble"
          className={cn(
            "relative min-w-0 flex-1 rounded-[16px] border p-4 shadow-[0_18px_50px_rgba(0,0,0,0.28)]",
            dark ? "border-white/15 bg-[#1B1A19]" : "border-hairline bg-surface",
          )}
        >
          <span
            aria-hidden
            className={cn(
              "absolute bottom-[22px] -left-[7px] size-3 rotate-45 border-b border-l",
              dark ? "border-white/15 bg-[#1B1A19]" : "border-hairline bg-surface",
            )}
          />
          <div className="relative min-w-0">
            <div className="flex items-start justify-between gap-2">
              <h3 className={cn("text-[13px] font-semibold", dark ? "text-white" : "text-ink")}>
                {step.title}
              </h3>
              <button
                type="button"
                onClick={close}
                aria-label="Skip walkthrough"
                className={cn(
                  "-mt-0.5 -mr-0.5 rounded p-1 transition-colors",
                  dark
                    ? "text-white/40 hover:bg-white/10 hover:text-white"
                    : "text-muted-ink-2 hover:bg-hairline hover:text-ink",
                )}
              >
                <X className="size-3.5" />
              </button>
            </div>

            {/* Her line types itself out. The whole line is laid out from the
                start, unseen, so the card keeps its size and a screen reader
                reads it whole; the typed part sits over it. */}
            <p
              className={cn(
                "relative mt-1 text-[12.5px] leading-relaxed",
                dark ? "text-white/65" : "text-muted-ink",
              )}
            >
              <span className={cn(typing && "text-transparent")}>{step.body}</span>
              {typing && (
                <span aria-hidden className="absolute inset-0">
                  {typed}
                </span>
              )}
            </p>

            <div className="mt-3 flex items-center gap-2">
              <div className="flex items-center gap-1.5">
                {steps.map((item, dotIndex) => (
                  <span
                    key={item.title}
                    className={cn(
                      "size-1.5 rounded-full transition-colors",
                      dotIndex === index
                        ? "bg-[#4A9FE0]"
                        : dark
                          ? "bg-white/20"
                          : "bg-hairline-strong",
                    )}
                  />
                ))}
              </div>

              {!step.intro && (
                <span
                  className={cn(
                    "ml-1 text-[11px] tnum",
                    dark ? "text-white/35" : "text-muted-ink-2",
                  )}
                >
                  {first + index - (withIntro ? 1 : 0)} of {total ?? rawSteps.length}
                </span>
              )}

              <div className="ml-auto flex items-center gap-1.5">
                {index > 0 && (
                  <button
                    type="button"
                    onClick={() => setIndex((current) => current - 1)}
                    className={cn(
                      "flex items-center gap-1 rounded-md px-2 py-1 text-[12px] font-medium transition-colors",
                      dark
                        ? "text-white/60 hover:bg-white/10 hover:text-white"
                        : "text-muted-ink hover:bg-hairline hover:text-ink",
                    )}
                  >
                    <ArrowLeft className="size-3" />
                    Back
                  </button>
                )}
                {step.href ? (
                  <NextPage href={step.href} onLeave={leaveIntro} />
                ) : (
                  <button
                    type="button"
                    onClick={() =>
                      isLast ? close() : setIndex((current) => current + 1)
                    }
                    className={NEXT}
                  >
                    {isLast ? "Got it" : "Next"}
                    {!isLast && <ArrowRight className="size-3" />}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
