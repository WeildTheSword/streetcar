const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "3:07 PM" for an ISO time. */
export function clock(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const h = d.getHours();
  return `${h % 12 || 12}:${String(d.getMinutes()).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}

const sameDay = (a, b) => a.toDateString() === b.toDateString();

/** The list's short time: the clock today, "Yesterday", a weekday this week, else "Mar 4". */
export function listTime(iso, now = new Date()) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  if (sameDay(d, now)) return clock(iso);
  const days = Math.floor((new Date(now.getFullYear(), now.getMonth(), now.getDate()) - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 86400000);
  if (days === 1) return "Yesterday";
  if (days > 1 && days < 7) return WEEKDAYS[d.getDay()];
  return `${MONTHS[d.getMonth()]} ${d.getDate()}`;
}

/** "Mon, Mar 4" style day heading for a thread. */
export function dayLabel(iso, now = new Date()) {
  const d = new Date(iso);
  if (sameDay(d, now)) return "Today";
  return `${WEEKDAYS[d.getDay()]}, ${MONTHS[d.getMonth()]} ${d.getDate()}`;
}

export const ROLE_LABEL = { STUDENT: "Student", ALUMNI: "Alum", ADVISOR: "Advisor" };

/** "Alum · Analyst": the role, then the subtitle, unless the subtitle already starts with the role ("Student · Junior"). */
export function personLine({ role, subtitle }) {
  const label = ROLE_LABEL[role];
  if (subtitle && label && subtitle.startsWith(label)) return subtitle;
  return [label, subtitle].filter(Boolean).join(" · ");
}
