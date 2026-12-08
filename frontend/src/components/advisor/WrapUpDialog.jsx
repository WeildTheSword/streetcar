import { useState } from "react";
import { Check, X } from "lucide-react";
import { PersonAvatar } from "@/components/chat/PersonAvatar";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { clockTime, firstNameOf } from "@/lib/advisingMeeting";
import { localInputToIso } from "@/lib/format";
import { finishAppointment } from "@/services/huddleService";

const FALLBACK = "Could not finish the meeting. Please try again.";

/**
 * The wrap-up when Bill finishes a meeting (frame 09): the session's tags,
 * private notes only advisors see, and an optional next session with its own
 * tags. Save and finish calls POST /advisor/appointments/{id}/finish, which
 * ends the huddle, and hands the result to `onFinished`; the page then moves
 * on to `nextUp`. Back to the huddle closes it without saving. `now` is in ms.
 */
export function WrapUpDialog({ open, appointment, nextUp, now, onBack, onFinished }) {
  const [tags, setTags] = useState(() => appointment?.tags ?? []);
  const [draft, setDraft] = useState("");
  const [notes, setNotes] = useState("");
  const [nextAt, setNextAt] = useState("");
  const [nextTags, setNextTags] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  if (!appointment) return null;
  const first = firstNameOf(appointment.studentName);
  const start = new Date(appointment.startsAt);

  function addDraft() {
    const tag = draft.trim().replace(/,$/, "").trim();
    if (tag && !tags.includes(tag)) setTags([...tags, tag]);
    setDraft("");
  }

  async function save(event) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    const pending = draft.trim();
    const allTags = pending && !tags.includes(pending) ? [...tags, pending] : tags;
    try {
      const result = await finishAppointment(appointment.id, {
        tags: allTags.join(", "),
        notes: notes.trim() || null,
        // The API wants an offset, so the picked local time goes as an ISO instant.
        nextStartsAt: nextAt ? localInputToIso(nextAt) : null,
        nextTags: nextTags.trim() || null,
      });
      onFinished?.(result);
    } catch (failure) {
      setError(failure?.body?.message || FALLBACK);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onBack?.()}>
      <DialogContent className="sm:max-w-[620px]">
        <form onSubmit={save} className="flex flex-col gap-4">
          <div className="eyebrow">
            Finish meeting · Today, {clockTime(start)} to {clockTime(new Date(now))}
          </div>
          <div className="flex items-start gap-4">
            <span className="size-14 shrink-0 overflow-hidden rounded-full bg-white">
              <PersonAvatar person={{ name: appointment.studentName, character: appointment.character ?? null }} size={56} />
            </span>
            <div>
              <DialogTitle className="text-[26px] leading-tight font-black tracking-[-0.03em] text-ink">
                Wrap up with {first}.
              </DialogTitle>
              <DialogDescription className="mt-1 text-[14.5px] text-muted-ink">
                Thirty seconds now saves digging later. This goes on {first}&apos;s record, under Sessions.
              </DialogDescription>
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="text-[13px] font-semibold text-ink">Tags</span>
            <div className="flex flex-wrap items-center gap-2 rounded-lg border border-hairline-strong bg-white p-2">
              {tags.map((tag) => (
                <span key={tag} className="inline-flex items-center gap-1 rounded-full bg-[#f1efea] px-3 py-1 text-[13.5px] font-medium text-ink">
                  {tag}
                  <button
                    type="button"
                    aria-label={`Remove ${tag}`}
                    onClick={() => setTags(tags.filter((t) => t !== tag))}
                    className="rounded-full p-0.5 text-muted-ink hover:text-ink"
                  >
                    <X className="size-3" aria-hidden="true" />
                  </button>
                </span>
              ))}
              <input
                aria-label="Add a tag"
                placeholder="Add a tag"
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === ",") {
                    event.preventDefault();
                    addDraft();
                  }
                }}
                className="min-w-[120px] flex-1 bg-transparent px-1 text-[14px] outline-none"
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="wrap-notes" className="text-[13px] font-semibold text-ink">
              Notes <span className="font-normal text-muted-ink">(only advisors see these)</span>
            </Label>
            <textarea
              id="wrap-notes"
              aria-label="Notes (only advisors see these)"
              rows={4}
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              className="rounded-lg border border-hairline-strong bg-white p-3 text-[14px] text-ink outline-none focus:border-ink"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="wrap-next" className="text-[13px] font-semibold text-ink">
                Next session (optional)
              </Label>
              <Input
                id="wrap-next"
                type="datetime-local"
                value={nextAt}
                onChange={(event) => setNextAt(event.target.value)}
                className="h-10 rounded-lg border-hairline-strong bg-white text-[14px]"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="wrap-next-tags" className="text-[13px] font-semibold text-ink">
                Tags for it
              </Label>
              <Input
                id="wrap-next-tags"
                placeholder="Mock technical screen"
                value={nextTags}
                onChange={(event) => setNextTags(event.target.value)}
                className="h-10 rounded-lg border-hairline-strong bg-white text-[14px]"
              />
            </div>
          </div>

          {error && <p role="alert" className="text-[13px] text-rose">{error}</p>}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="max-w-[260px] text-[13px] text-muted-ink">
              {nextUp
                ? `Saving ends the huddle. Today moves on to ${firstNameOf(nextUp.studentName)} at ${clockTime(new Date(nextUp.startsAt))}.`
                : "Saving ends the huddle."}
            </p>
            <div className="flex items-center gap-2">
              <Button type="button" variant="outline" onClick={onBack} className="h-10">
                Back to the huddle
              </Button>
              <Button type="submit" disabled={saving} className="h-10 bg-ink hover:bg-ink-2">
                <Check className="size-4" aria-hidden="true" />
                {saving ? "Saving…" : "Save and finish"}
              </Button>
            </div>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
