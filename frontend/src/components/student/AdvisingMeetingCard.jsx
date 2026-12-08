import { useEffect, useState } from "react";
import { ArrowDown } from "lucide-react";
import { MessageButton } from "@/components/chat/MessageButton";
import { PersonAvatar } from "@/components/chat/PersonAvatar";
import { useNow } from "@/hooks/useNow";
import {
  ADVISING_ROOM,
  clockTime,
  countdownDigits,
  dayLabel,
  firstNameOf,
  nextMeeting,
} from "@/lib/advisingMeeting";
import { cn } from "@/lib/utils";
import { fetchMyAppointments } from "@/services/studentService";

/**
 * "HH:MM:SS" as white tiles. A digit that changed since the last tick is a
 * new tile (its key holds the digit), so its flip plays once.
 */
function FlipDigits({ text }) {
  const [seen, setSeen] = useState({ text, before: text });
  if (seen.text !== text) setSeen({ text, before: seen.text });

  return (
    <span aria-hidden="true" className="flex items-center gap-[3px] [perspective:200px]">
      {[...text].map((ch, i) =>
        ch === ":" ? (
          <b key={`c${i}`} className="font-bold text-[#3f6b55]">
            :
          </b>
        ) : (
          <span
            key={`${i}-${ch}`}
            data-testid="flip-digit"
            className={cn(
              "inline-block h-7 w-5 rounded-[6px] border border-[#cfe3d5] bg-white text-center text-[16px] leading-[26px] font-extrabold text-[#1e3d2f] tabular-nums",
              seen.before[i] !== ch && "meeting-flip",
            )}
          >
            {ch}
          </span>
        ),
      )}
    </span>
  );
}

const stillness = () =>
  typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/** Down My Path to the Advising sessions section: smoothly, or at once under reduced motion. */
function toSessions(event) {
  event.preventDefault();
  document
    .getElementById("sessions")
    ?.scrollIntoView({ behavior: stillness() ? "auto" : "smooth", block: "start" });
}

/** The pill itself, moving on every second until the meeting is over. */
function MeetingPill({ appointments, className }) {
  const now = useNow(1000);
  const next = nextMeeting(appointments, now);
  if (!next) return null;

  const { appointment, start } = next;
  const advisor = { name: appointment.withName, character: appointment.withCharacter ?? null };
  const first = firstNameOf(appointment.withName);
  const digits = countdownDigits(start, now);

  return (
    <section
      aria-label="Your next advising meeting"
      data-tour="meeting"
      className={cn(
        "meeting-pill relative flex flex-wrap items-center gap-3 overflow-hidden rounded-full border border-[#d3e6d8] bg-[linear-gradient(135deg,#e3f1e7,#f2f8ee)] py-2 pr-2.5 pl-2",
        className,
      )}
    >
      <span aria-hidden="true" className="pointer-events-none absolute inset-0">
        <span className="meeting-pill-shine block h-full w-[30%] bg-[linear-gradient(100deg,transparent,rgba(255,255,255,0.75),transparent)]" />
      </span>

      <span className="meeting-pill-avatar relative size-10 shrink-0 overflow-hidden rounded-full bg-white">
        <PersonAvatar person={advisor} size={40} />
      </span>

      <div className="relative flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-0.5">
        <span className="font-[Georgia,serif] text-[19px] font-bold text-[#1e3d2f]">
          Meet {first} at {clockTime(start)}
        </span>
        <span className="text-[14px] text-[#2f4d3e]">
          {dayLabel(start, now)} in {ADVISING_ROOM}
        </span>
        <a
          href="#sessions"
          onClick={toSessions}
          className="inline-flex items-center gap-1 text-[13.5px] font-semibold text-[#1e3d2f] underline underline-offset-2 hover:text-[#2f5d4b]"
        >
          All sessions
          <ArrowDown className="size-3.5" aria-hidden="true" />
        </a>
      </div>

      <span className="relative ml-auto flex items-center gap-3">
        {digits ? (
          <span role="timer" aria-label={`Starts in ${digits}`} className="flex items-center gap-2">
            <span aria-hidden="true" className="text-[12px] font-bold tracking-[0.12em] text-[#3f6b55] uppercase">
              Starts in
            </span>
            <FlipDigits text={digits} />
          </span>
        ) : (
          <span
            role="timer"
            aria-label="Under way now"
            className="flex h-7 items-center gap-2 rounded-full border border-[#cfe3d5] bg-white px-3 text-[13.5px] font-bold text-[#1e3d2f]"
          >
            <span aria-hidden="true" className="meeting-now-dot size-2 rounded-full bg-[#1f7a4d]" />
            Now
          </span>
        )}
        {appointment.withId != null && (
          <MessageButton
            userId={appointment.withId}
            label={`Message ${first}`}
            variant="default"
            className="h-[34px] rounded-full border-[#2f5d4b] bg-[#2f5d4b] px-3.5 text-[13.5px] text-white hover:bg-[#264d3e]"
          />
        )}
      </span>
    </section>
  );
}

/**
 * The student's next advising meeting, at the top of My Path: who with, when
 * and where, All sessions down to the Advising sessions section, a live
 * countdown to its start (Now once it is under way) and a button to message
 * the advisor. Nothing shows while it loads, when none is booked, once the
 * last one is over, or when the appointments cannot be read. A page that has
 * the appointments already passes them as `appointments`; otherwise the card
 * fetches its own.
 */
export function AdvisingMeetingCard({ className, appointments: given }) {
  const [fetched, setAppointments] = useState(null);
  const appointments = given ?? fetched;

  useEffect(() => {
    if (given !== undefined) return undefined;
    let cancelled = false;
    (async () => {
      try {
        const list = await fetchMyAppointments();
        if (!cancelled) setAppointments(list ?? []);
      } catch {
        // The pill is a shortcut; the Appointments page reports the error.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [given]);

  if (!appointments?.length) return null;
  return <MeetingPill appointments={appointments} className={className} />;
}
