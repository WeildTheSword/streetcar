import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, CalendarDays, MessageSquare } from "lucide-react";
import { useChat } from "@/chat/useChat";
import { PersonAvatar } from "@/components/chat/PersonAvatar";
import { Button } from "@/components/ui/button";
import { clockTime, dayLabel, nextMeeting } from "@/lib/advisingMeeting";

/**
 * A student's advisor, above the thread with them under Messages > Advisors:
 * name, title, the next session with them from the student's appointments, and
 * a link to Advising sessions on My Path. Before any conversation exists
 * (`conversationId` null), Message opens one and goes to it.
 */
export function AdvisorCard({ advisor, appointments, conversationId }) {
  const navigate = useNavigate();
  const { start } = useChat();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const next = nextMeeting((appointments ?? []).filter((a) => a.withId === advisor.userId));

  async function open() {
    setBusy(true);
    setFailed(false);
    try {
      const summary = await start({ userId: advisor.userId });
      navigate(`/messages/${summary.id}?in=advisors`);
    } catch {
      setFailed(true);
      setBusy(false);
    }
  }

  return (
    <section aria-label="Your advisor" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-4">
        <span className="overflow-hidden rounded-full border-4 border-white shadow-[0_6px_18px_rgba(15,16,17,.08)]">
          <PersonAvatar person={advisor} size={84} />
        </span>
        <div className="min-w-0 flex-1 leading-tight">
          <p className="eyebrow">Your advisor</p>
          <h2 className="mt-1 text-[30px] leading-none font-black tracking-[-0.035em] text-ink">
            {`${advisor.name.toUpperCase()}.`}
          </h2>
          {advisor.subtitle && <p className="mt-1.5 text-[14px] text-ink-2">{advisor.subtitle}</p>}
        </div>
        {conversationId == null && (
          <span className="inline-flex items-center gap-2">
            <Button type="button" variant="outline" size="sm" disabled={busy} onClick={open}>
              <MessageSquare className="size-3.5" aria-hidden="true" />
              Message
            </Button>
            {failed && <span role="alert" className="text-[12px] text-rose">Could not open the chat.</span>}
          </span>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-3 rounded-[14px] border border-[#d3e6d8] bg-[#eef6f0] px-4 py-3">
        <span className="flex size-9 items-center justify-center rounded-[10px] bg-[#2f5d4b] text-white">
          <CalendarDays className="size-4" aria-hidden="true" />
        </span>
        <p className="min-w-0 flex-1 text-[15px] font-semibold text-[#1e3d2f]">
          {next ? `Next session: ${dayLabel(next.start)} at ${clockTime(next.start)}` : "No session booked yet."}
        </p>
        <Link
          to="/student#sessions"
          className="inline-flex items-center gap-1.5 rounded-full border border-[#cfe3d5] bg-white px-3 py-1.5 text-[13px] font-semibold text-[#2f5d4b] hover:bg-[#f6fbf7]"
        >
          Advising sessions on My Path
          <ArrowRight className="size-3.5" aria-hidden="true" />
        </Link>
      </div>
    </section>
  );
}
