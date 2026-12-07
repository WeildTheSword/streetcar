/* When an appointment starts, and how long until it does, for the live countdown
   on the console's schedule. The same rules as mobile/src/lib/countdown.js.
   Every time here is the browser's own local time. */

/* the API books sessions without an end, so a session counts as running this long */
export const MEETING_MINUTES = 30;

const MINUTE_MS = 60_000;

/* "2:00 PM", as the dashboard's schedule gives a time */
const CLOCK = /^(\d{1,2}):(\d{2})\s*([AaPp])\.?[Mm]\.?$/;

/**
 * When `appointment` starts, as a Date, or null when that cannot be told.
 * An ISO `startsAt` is an exact instant. A bare `time`
 * such as "2:00 PM" (the dashboard's schedule, which is always today) is read
 * as that clock time today in the browser's local time zone.
 */
export function startOf(appointment, now = new Date()) {
  if (appointment?.startsAt) {
    const at = new Date(appointment.startsAt);
    return Number.isNaN(at.getTime()) ? null : at;
  }
  const match = CLOCK.exec((appointment?.time ?? "").trim());
  if (!match) return null;
  const hour12 = Number(match[1]);
  const minute = Number(match[2]);
  if (hour12 < 1 || hour12 > 12 || minute > 59) return null;
  const pm = match[3].toLowerCase() === "p";
  const hour = (hour12 % 12) + (pm ? 12 : 0);
  return new Date(now.getFullYear(), now.getMonth(), now.getDate(), hour, minute);
}

/** Whether two instants fall on the same calendar day, in the browser's local time. */
export function sameDay(a, b) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

/** Whether the session that starts at `start` is over by `now`. */
export function isOver(start, now) {
  return start.getTime() + MEETING_MINUTES * MINUTE_MS <= toMs(now);
}

const toMs = (t) => (t instanceof Date ? t.getTime() : t);

/**
 * How long until `start`, from `now`: "in 42 min", "in 1 hr", "in 1 hr 5 min",
 * "Now" while the session is running, "Done" once it is over, or null without a start.
 * Minutes round up, so a session 30 seconds away is "in 1 min" until it begins.
 */
export function formatCountdown(start, now) {
  if (!start) return null;
  const left = start.getTime() - toMs(now);
  if (left <= 0) return isOver(start, now) ? "Done" : "Now";
  const minutes = Math.ceil(left / MINUTE_MS);
  if (minutes < 60) return `in ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest === 0 ? `in ${hours} hr` : `in ${hours} hr ${rest} min`;
}

/* the console shows the next session in full and at most this many more on one line each */
export const SCHEDULE_ROWS = 3;

/**
 * Today's schedule as the console shows it: the next session that is not over
 * (by start time, else the server's pick), the others still to come after it,
 * at most SCHEDULE_ROWS of them, and how many more the full schedule holds.
 */
export function condenseSchedule(schedule, nextStudentId, now) {
  const timed = schedule.map((a) => ({ a, start: startOf(a, now) }));
  const live = timed.filter((t) => !t.start || !isOver(t.start, now));
  const next =
    live.find((t) => t.start) ??
    live.find((t) => nextStudentId != null && String(t.a.studentId) === String(nextStudentId)) ??
    live[0] ??
    null;
  const rows = live.filter((t) => t !== next).slice(0, SCHEDULE_ROWS);
  const more = next ? schedule.length - 1 - rows.length : 0;
  return { next, rows, more };
}
