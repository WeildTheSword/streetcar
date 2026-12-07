const sameDay = (a, b) =>
  a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

/** "2:05 PM" in the viewer's time zone. */
export function messageTime(iso) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
}

/** The day heading over a run of messages: Today, Yesterday, a weekday this week, else the date. */
export function dayLabel(iso, now = new Date()) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  if (sameDay(date, now)) return "Today";
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (sameDay(date, yesterday)) return "Yesterday";
  const days = (now - date) / 86_400_000;
  if (days < 6) return date.toLocaleDateString("en-US", { weekday: "long" });
  const sameYear = date.getFullYear() === now.getFullYear();
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    ...(sameYear ? {} : { year: "numeric" }),
  });
}

/** A short time for the conversation list: the clock today, otherwise the day. */
export function listTime(iso, now = new Date()) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return sameDay(date, now) ? messageTime(iso) : dayLabel(iso, now);
}

/** Groups a thread (oldest first) into runs under a day label. */
export function groupByDay(messages, now = new Date()) {
  const groups = [];
  for (const message of messages) {
    const label = dayLabel(message.sentAt, now);
    const last = groups[groups.length - 1];
    if (last && last.label === label) last.messages.push(message);
    else groups.push({ label, messages: [message] });
  }
  return groups;
}

/** Adds messages to a thread, keeping each id once and the thread oldest first. */
export function mergeMessages(thread = [], incoming) {
  const byId = new Map(thread.map((message) => [message.id, message]));
  for (const message of incoming) byId.set(message.id, message);
  return [...byId.values()].sort((a, b) => a.id - b.id);
}
