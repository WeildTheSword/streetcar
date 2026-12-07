/* The student's next advising meeting, as the pill at the top of My Path
   shows it (SCRUM-204). The same rules as mobile/src/lib/advisingMeeting.js.
   Every time here is the browser's own local time. */

import { isOver, startOf } from "@/lib/countdown";

/* Appointments are booked without a room; every advising session is held in the career office. */
export const ADVISING_ROOM = "Goldring-Woldenberg 340";

/**
 * The appointment that is running or still to come, soonest first, with its
 * start as a Date; null when every one is over or there are none.
 */
export function nextMeeting(appointments, now = Date.now()) {
  return (
    (appointments ?? [])
      .map((appointment) => ({ appointment, start: startOf(appointment) }))
      .filter(({ start }) => start && !isOver(start, now))
      .sort((a, b) => a.start - b.start)[0] ?? null
  );
}

const pad = (n) => String(n).padStart(2, "0");

/**
 * How long until `start` as "HH:MM:SS" (hours may run past 99), or null once
 * it has begun, so a countdown never shows a negative number.
 */
export function countdownDigits(start, now = Date.now()) {
  const left = Math.ceil((start.getTime() - now) / 1000);
  if (left <= 0) return null;
  const hours = Math.floor(left / 3600);
  const minutes = Math.floor((left % 3600) / 60);
  return `${pad(hours)}:${pad(minutes)}:${pad(left % 60)}`;
}

/** "11:30 AM" */
export const clockTime = (start) => start.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });

const midnight = (t) => {
  const d = new Date(t);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
};

/** "today", "tomorrow", or "Wednesday, December 9". */
export function dayLabel(start, now = Date.now()) {
  const days = Math.round((midnight(start) - midnight(now)) / 86_400_000);
  if (days === 0) return "today";
  if (days === 1) return "tomorrow";
  return start.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });
}

/** The first word of a name: "Bill" for "Bill Hudlow". */
export const firstNameOf = (name) => (name ?? "").trim().split(/\s+/)[0] || "your advisor";
