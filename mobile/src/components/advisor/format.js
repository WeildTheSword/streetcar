/* Date and name helpers for the advisor pages, as frontend/src/lib/format.js. */

/** "Tue, Nov 17, 11:30 AM" in the viewer's time zone, or "" for a missing value. */
export function formatDateTime(iso) {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

/** A "YYYY-MM-DD" date as "Nov 3, 2026", read as a calendar day so no time zone shifts it. */
export function formatDate(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value ?? "");
  if (!match) return "";
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

/** Today in the viewer's time zone, as "YYYY-MM-DD". */
export function todayIsoDate(now = new Date()) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** "YYYY-MM-DD" plus `days`, as a calendar date. */
export function addDays(isoDate, days) {
  const [y, m, d] = isoDate.split("-").map(Number);
  return todayIsoDate(new Date(y, m - 1, d + days));
}

/** How long ago an instant was: "just now", "5 min ago", "3 h ago", "2 days ago", or the date past a week. */
export function formatRelative(iso, now = new Date()) {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const minutes = Math.round((now.getTime() - date.getTime()) / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  if (days < 7) return days === 1 ? "1 day ago" : `${days} days ago`;
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

/** First and last initials, as the backend makes them: "Morgan A. Thibodaux" is "MT". */
export function initialsOf(name) {
  const parts = (name ?? "").split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  const last = parts.length > 1 ? parts[parts.length - 1][0] : "";
  return (parts[0][0] + last).toUpperCase();
}

/**
 * A typed date ("2026-11-17") and 24-hour time ("14:30") as an ISO instant in the
 * viewer's time zone, or null when either is not a real calendar date and clock time.
 */
export function localToIso(dateText, timeText) {
  const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec((dateText ?? "").trim());
  const t = /^(\d{1,2}):(\d{2})$/.exec((timeText ?? "").trim());
  if (!d || !t) return null;
  const [year, month, day, hour, minute] = [d[1], d[2], d[3], t[1], t[2]].map(Number);
  const date = new Date(year, month - 1, day, hour, minute);
  const real =
    date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day && hour < 24 && minute < 60;
  return real ? date.toISOString() : null;
}
