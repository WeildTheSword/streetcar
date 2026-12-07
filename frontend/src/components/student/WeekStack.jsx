import { useState } from "react";
import { Check, ChevronDown, ChevronUp, Circle, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { addWeeklyAction, removeWeeklyAction, setWeeklyAction } from "@/services/studentService";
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

const EMPTY_FORM = { title: "", detail: "", due: "" };

/** An action the student added themselves; only these can be removed. */
const isOwn = (action) => action.key?.startsWith("c-");

/**
 * `actions`: { key, title, detail, meta, done }, the first in front. A tick, an add and a remove
 * save through the API; a tick shows at once and is put back, with an error line, if the save fails.
 */
export function WeekStack({ actions: given, ...rest }) {
  const [actions, setActions] = useState(given);
  const [seen, setSeen] = useState(given);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  /* a fresh list from the page replaces ours */
  if (given !== seen) {
    setSeen(given);
    setActions(given);
  }

  const save = async (change, call) => {
    const before = actions;
    setError("");
    setActions(change(before));
    try {
      setActions(await call());
    } catch (failure) {
      setActions(before);
      setError(failure.message);
    }
  };
  const toggle = (a) => save((list) => list.map((x) => (x.key === a.key ? { ...x, done: !a.done } : x)), () => setWeeklyAction(a.key, !a.done));
  const remove = (a) => save((list) => list.filter((x) => x.key !== a.key), () => removeWeeklyAction(a.key));

  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      setActions(await addWeeklyAction({ title: form.title, detail: form.detail, due: form.due }));
      setForm(EMPTY_FORM);
      setAdding(false);
    } catch (failure) {
      setError(failure.message);
    } finally {
      setSaving(false);
    }
  };
  const field = (name) => (event) => setForm((was) => ({ ...was, [name]: event.target.value }));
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
              key={a.key ?? a.title}
              className="absolute inset-x-0 top-0 flex items-center gap-3.5 rounded-[18px] border-[1.2px] border-[#e6e6ef] bg-surface px-4 shadow-[0_4px_10px_rgb(0_0_0/0.06)] transition-[transform,opacity] duration-300 ease-out motion-reduce:transition-none"
              style={{ height: ROW_H, zIndex: n - k, opacity: faded ? 0 : 1, transform: `translateY(${y}px) scale(${scale})` }}
            >
              <button
                type="button"
                aria-pressed={a.done}
                aria-label={a.done ? `Mark ${a.title} not done` : `Mark ${a.title} done`}
                onClick={() => toggle(a)}
                className={cn(
                  "flex size-[38px] shrink-0 items-center justify-center rounded-xl",
                  a.done ? "bg-mint text-white" : "bg-[#f1f0ec] text-muted-ink-2",
                )}
              >
                {a.done ? <Check className="size-5" strokeWidth={2.5} aria-hidden="true" /> : <Circle className="size-[18px]" aria-hidden="true" />}
              </button>
              <div className="min-w-0 flex-1">
                <div className={cn("truncate text-[15px] font-semibold", a.done ? "text-muted-ink line-through" : "text-ink")}>
                  {a.title}
                </div>
                <div className="mt-0.5 truncate text-[13px] text-muted-ink">{a.detail}</div>
                {a.meta ? <div className="mt-0.5 truncate text-[11.5px] text-muted-ink-2">{a.meta}</div> : null}
              </div>
              {isOwn(a) && (
                <button
                  type="button"
                  aria-label={`Remove ${a.title}`}
                  onClick={() => remove(a)}
                  className="flex size-7 shrink-0 items-center justify-center rounded-full text-muted-ink-2 hover:bg-canvas hover:text-ink"
                >
                  <X className="size-4" aria-hidden="true" />
                </button>
              )}
            </div>
          );
        })}
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-center gap-2.5">
        {n > 1 && (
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
        )}
        {!adding && (
          <button
            type="button"
            onClick={() => setAdding(true)}
            className="flex items-center gap-1.5 rounded-full border-[1.2px] border-[#e6e6ef] bg-surface px-4 py-[9px] text-[14px] font-semibold text-ink transition-colors hover:bg-canvas"
          >
            <Plus className="size-3.5" aria-hidden="true" />
            Add an action
          </button>
        )}
      </div>
      {adding && (
        <form onSubmit={submit} className="mt-3 flex flex-col gap-3 rounded-[18px] border-[1.2px] border-[#e6e6ef] bg-surface p-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="week-title">Title</Label>
            <Input id="week-title" value={form.title} maxLength={120} onChange={field("title")} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="week-detail">Details</Label>
            <Input id="week-detail" value={form.detail} maxLength={300} onChange={field("detail")} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="week-due">Due</Label>
            <Input id="week-due" value={form.due} maxLength={60} placeholder="Fri" onChange={field("due")} />
          </div>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setAdding(false);
                setForm(EMPTY_FORM);
                setError("");
              }}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              Save
            </Button>
          </div>
        </form>
      )}
      {error && (
        <p role="alert" className="mt-2 text-center text-[13px] text-rose">
          {error}
        </p>
      )}
    </section>
  );
}
