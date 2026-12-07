import { useState } from "react";
import { Check, ChevronDown, ChevronUp, Circle } from "lucide-react";
import { cn } from "@/lib/utils";

/* This week's tasks as the phone's stack (mobile/src/components/WeekStack.js):
   folded, the first task sits in front and the next two tuck in behind it,
   each a little higher and smaller; "Show all" springs them apart into a
   list and "Show less" folds them back. */

/* tall enough for the title, the detail and the meta line under them */
const ROW_H = 88;
const GAP = 10;
/* folded: how far each card behind peeks out above the one in front, and how much smaller it is */
const PEEK = 10;
const SHRINK = 0.05;
/* how many cards behind still show when folded */
const BEHIND = 2;

/** `actions`: { title, detail, meta, done }, the first in front. */
export function WeekStack({ actions, ...rest }) {
  const [open, setOpen] = useState(false);
  const n = actions.length;
  const top = Math.min(BEHIND, n - 1) * PEEK;
  const doneCount = actions.filter((a) => a.done).length;
  const height = open ? n * (ROW_H + GAP) - GAP : top + ROW_H;
  const Chevron = open ? ChevronUp : ChevronDown;

  return (
    <section {...rest}>
      <div className="mb-2.5 flex items-baseline justify-between px-1">
        <h2 className="eyebrow">This week</h2>
        <span className="text-[12px] text-muted-ink tnum">
          {doneCount} of {n} done
        </span>
      </div>
      <div
        data-testid="week-stack-cards"
        data-open={open}
        className="relative transition-[height] duration-300 ease-out motion-reduce:transition-none"
        style={{ height }}
      >
        {/* the first in front: zIndex stacks them, in reading order */}
        {actions.map((a, k) => {
          const depth = Math.min(k, BEHIND + 1);
          const y = open ? k * (ROW_H + GAP) : top - depth * PEEK;
          const scale = open ? 1 : 1 - depth * SHRINK;
          /* folded, those past the last that peeks fade away behind */
          const faded = !open && k > BEHIND;
          return (
            <div
              key={a.title}
              className="absolute inset-x-0 top-0 flex items-center gap-3.5 rounded-[18px] border-[1.2px] border-[#e6e6ef] bg-surface px-4 shadow-[0_4px_10px_rgb(0_0_0/0.06)] transition-[transform,opacity] duration-300 ease-out motion-reduce:transition-none"
              style={{ height: ROW_H, zIndex: n - k, opacity: faded ? 0 : 1, transform: `translateY(${y}px) scale(${scale})` }}
            >
              <span
                aria-hidden="true"
                className={cn(
                  "flex size-[38px] shrink-0 items-center justify-center rounded-xl",
                  a.done ? "bg-mint text-white" : "bg-[#f1f0ec] text-muted-ink-2",
                )}
              >
                {a.done ? <Check className="size-5" strokeWidth={2.5} /> : <Circle className="size-[18px]" />}
              </span>
              <div className="min-w-0 flex-1">
                <div className={cn("truncate text-[15px] font-semibold", a.done ? "text-muted-ink line-through" : "text-ink")}>
                  {a.title}
                </div>
                <div className="mt-0.5 truncate text-[13px] text-muted-ink">{a.detail}</div>
                {a.meta ? <div className="mt-0.5 truncate text-[11.5px] text-muted-ink-2">{a.meta}</div> : null}
              </div>
            </div>
          );
        })}
      </div>
      {n > 1 && (
        <div className="mt-3 flex justify-center">
          <button
            type="button"
            aria-expanded={open}
            aria-label={open ? "Show less" : `Show all ${n}`}
            onClick={() => setOpen((was) => !was)}
            className="flex items-center gap-1.5 rounded-full border-[1.2px] border-[#e6e6ef] bg-surface px-4 py-[9px] text-[14px] font-semibold text-ink transition-colors hover:bg-canvas"
          >
            {open ? "Show less" : `Show all ${n}`}
            <Chevron className="size-3.5" aria-hidden="true" />
          </button>
        </div>
      )}
    </section>
  );
}
