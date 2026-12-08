import { Check } from "lucide-react";
import { Link } from "react-router-dom";
import { MessageButton } from "@/components/chat/MessageButton";
import { PersonAvatar } from "@/components/chat/PersonAvatar";
import { StartHuddleButton } from "@/components/advisor/StartHuddleButton";
import { ADVISING_ROOM, clockTime, countdownDigits, dayLabel, firstNameOf } from "@/lib/advisingMeeting";
import { cn } from "@/lib/utils";

/**
 * The advisor's next meeting as the student's pill draws it (frame 04): who,
 * when and where, a countdown to the start, Message and All sessions.
 * `appointment` is a board entry ({ studentId, studentName, startsAt }); `now` is in ms.
 */
export function NextMeetingPill({ appointment, now }) {
  const start = new Date(appointment.startsAt);
  const first = firstNameOf(appointment.studentName);
  const digits = countdownDigits(start, now);

  return (
    <section
      aria-label="Your next meeting"
      className="flex flex-wrap items-center gap-3 rounded-[28px] border border-[#d3e6d8] bg-[linear-gradient(135deg,#e3f1e7,#f2f8ee)] py-2 pr-2.5 pl-2"
    >
      <span className="size-10 shrink-0 overflow-hidden rounded-full bg-white">
        <PersonAvatar person={{ name: appointment.studentName, character: appointment.character ?? null }} size={40} />
      </span>
      <div className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-0.5">
        <span className="font-[Georgia,serif] text-[19px] font-bold text-[#1e3d2f]">
          Meet {first} at {clockTime(start)}
        </span>
        <span className="text-[14px] text-[#2f4d3e]">
          {dayLabel(start, now)} in {ADVISING_ROOM}
        </span>
      </div>
      <span className="ml-auto flex flex-wrap items-center gap-3">
        {digits ? (
          <span role="timer" aria-label={`Starts in ${digits}`} className="flex items-center gap-2">
            <span aria-hidden="true" className="text-[12px] font-bold tracking-[0.12em] text-[#3f6b55] uppercase">
              Starts in
            </span>
            <span aria-hidden="true" className="flex items-center gap-[3px]">
              {[...digits].map((ch, i) =>
                ch === ":" ? (
                  <b key={`c${i}`} className="font-bold text-[#3f6b55]">:</b>
                ) : (
                  <span
                    key={`d${i}`}
                    className="inline-block h-7 w-5 rounded-[6px] border border-[#cfe3d5] bg-white text-center text-[16px] leading-[26px] font-extrabold text-[#1e3d2f] tabular-nums"
                  >
                    {ch}
                  </span>
                ),
              )}
            </span>
          </span>
        ) : (
          <span
            role="timer"
            aria-label="Under way now"
            className="flex h-7 items-center gap-2 rounded-full border border-[#cfe3d5] bg-white px-3 text-[13.5px] font-bold text-[#1e3d2f]"
          >
            <span aria-hidden="true" className="size-2 rounded-full bg-[#1f7a4d]" />
            Now
          </span>
        )}
        <MessageButton
          userId={appointment.studentId}
          label={`Message ${first}`}
          variant="default"
          className="h-[34px] rounded-full border-[#2f5d4b] bg-[#2f5d4b] px-3.5 text-[13.5px] text-white hover:bg-[#264d3e]"
        />
        <Link to="/advisor?view=sessions" className="text-[13.5px] font-semibold text-burgundy hover:underline">
          All sessions
        </Link>
      </span>
    </section>
  );
}

const STATE_LABEL = { next: "Next", live: "In session" };

/**
 * Every session today in time order, under the pill (frame 04): the done ones
 * ticked and struck through, the next one ringed. Each one still to come has
 * Start huddle, whose refusal (a session already under way) shows on its row.
 * `sessions` are board entries with `done`, sorted by the page.
 */
export function TodayStrip({ sessions, nextId, liveId, onStarted }) {
  if (sessions.length === 0) {
    return (
      <div className="flex items-center gap-3">
        <span className="eyebrow">Today</span>
        <p className="text-[13.5px] text-muted-ink">No sessions booked today.</p>
      </div>
    );
  }

  return (
    <div className="flex items-start gap-3">
      <span className="eyebrow pt-3">Today</span>
      <ol aria-label="Today's sessions" className="flex min-w-0 flex-1 flex-wrap gap-2">
        {sessions.map((session) => {
          const state = session.done ? "done" : session.id === liveId ? "live" : session.id === nextId ? "next" : "later";
          const ringed = state === "next" || state === "live";
          return (
            <li
              key={session.id}
              data-state={state}
              className={cn(
                "flex min-w-[200px] flex-1 items-center gap-2 rounded-[12px] border bg-surface px-3 py-2",
                ringed ? "border-2 border-[#2f5d4b]" : "border-hairline",
                state === "done" && "opacity-70",
              )}
            >
              {session.done ? (
                <span className="grid size-5 shrink-0 place-items-center rounded-full bg-[#1f9d6b] text-white">
                  <Check className="size-3" aria-hidden="true" />
                  <span className="sr-only">Done</span>
                </span>
              ) : (
                <span aria-hidden="true" className="size-5 shrink-0 rounded-full border-2 border-hairline-strong" />
              )}
              <span className="text-[13px] font-semibold text-ink-2 tabular-nums">
                {clockTime(new Date(session.startsAt))}
              </span>
              <span
                className={cn(
                  "min-w-0 flex-1 truncate text-[13.5px] font-medium text-ink",
                  session.done && "text-muted-ink line-through",
                )}
              >
                {session.studentName}
              </span>
              {STATE_LABEL[state] && (
                <span className="shrink-0 text-[12px] font-semibold text-[#1f7a4d]">{STATE_LABEL[state]}</span>
              )}
              {!session.done && state !== "live" && (
                <StartHuddleButton userId={session.studentId} onStarted={onStarted} size="icon" />
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
