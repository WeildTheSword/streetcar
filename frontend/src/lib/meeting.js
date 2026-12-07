// Copied from mobile/src/lib/meeting.js so the website plans a week the way the phone does.
/* Reading a course's meeting string ("MW 3:30-4:45 pm") into days and minutes. */

export const DAY_NAMES = { M: "Monday", T: "Tuesday", W: "Wednesday", R: "Thursday", F: "Friday" };

const PATTERN = /^\s*([MTWRF]+)\s+(\d{1,2}):(\d{2})\s*(am|pm)?\s*(?:[-–—]\s*(\d{1,2}):(\d{2})\s*(am|pm)?)?\s*$/i;

function toMinutes(h, m, meridiem) {
  const hour = h % 12;
  return (meridiem === "pm" ? hour + 12 : hour) * 60 + m;
}

/** {days: ["M","W"], start, end} in minutes since midnight, or null when the text is not a meeting time. */
export function parseMeeting(text) {
  const match = typeof text === "string" ? PATTERN.exec(text) : null;
  if (!match) return null;
  const days = [...new Set(match[1].toUpperCase().split(""))];
  const sh = Number(match[2]);
  const sm = Number(match[3]);
  let startMer = match[4]?.toLowerCase();
  const hasEnd = match[5] !== undefined;
  const eh = hasEnd ? Number(match[5]) : 0;
  const em = hasEnd ? Number(match[6]) : 0;
  const endMer = match[7]?.toLowerCase();
  if (sh > 23 || sm > 59 || eh > 23 || em > 59) return null;

  let start;
  if (sh >= 13 || (sh === 0 && !startMer)) {
    start = sh * 60 + sm; // 24-hour clock ("W 14:00")
  } else {
    if (!startMer) {
      // "3:30-4:45 pm": the start shares the end's am/pm, unless that would put it after the end.
      startMer = endMer ?? (sh >= 1 && sh <= 7 ? "pm" : "am"); // bare "9:30" is morning, bare "3:30" is afternoon
    }
    start = toMinutes(sh, sm, startMer);
    if (!match[4] && endMer && hasEnd && start >= toMinutes(eh, em, endMer)) start = toMinutes(sh, sm, "am");
  }

  let end;
  if (hasEnd) {
    end = eh >= 13 ? eh * 60 + em : toMinutes(eh, em, endMer ?? (start >= 12 * 60 ? "pm" : "am"));
  } else {
    // No end given: assume the usual block, 50 minutes for MWF-style patterns (three days or a Friday), 75 for TR-style.
    end = start + (days.length >= 3 || days.includes("F") ? 50 : 75);
  }
  if (end <= start) return null;
  return { days, start, end };
}

/** Pairs [codeA, codeB] of courses that meet at overlapping times on a shared day. */
export function conflicts(courses) {
  const parsed = courses.map((c) => ({ code: c.code, slot: parseMeeting(c.meeting) })).filter((c) => c.slot);
  const pairs = [];
  for (let i = 0; i < parsed.length; i += 1) {
    for (let j = i + 1; j < parsed.length; j += 1) {
      const a = parsed[i].slot;
      const b = parsed[j].slot;
      if (a.days.some((d) => b.days.includes(d)) && a.start < b.end && b.start < a.end) {
        pairs.push([parsed[i].code, parsed[j].code]);
      }
    }
  }
  return pairs;
}

/** Minutes since midnight as a clock time: 930 is "3:30 pm". */
export function formatTime(minutes) {
  const h24 = Math.floor(minutes / 60) % 24;
  const m = minutes % 60;
  const h = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h}:${String(m).padStart(2, "0")} ${h24 >= 12 ? "pm" : "am"}`;
}
