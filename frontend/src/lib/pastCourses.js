// Copied from mobile/src/lib/pastCourses.js so the website lists past courses the way the phone does.
/* Helpers for a student's past courses (from their degree audit): which term is newer,
   grouping by term, and credit totals. Credits in progress are not earned yet, so no total counts them. */

const SEASON_ORDER = { winter: 0, spring: 1, summer: 2, fall: 3 };

/** A number that is higher for a later term ("Fall 2024" above "Spring 2024"), or null when the term has no year. */
function termRank(term) {
  const year = /\b(\d{4})\b/.exec(term);
  if (!year) return null;
  const season = Object.keys(SEASON_ORDER).find((s) => term.toLowerCase().includes(s));
  return Number(year[1]) * 10 + (season ? SEASON_ORDER[season] : 0);
}

/** Orders terms newest first; a term with no year goes last, alphabetically. */
export function newestTermFirst(a, b) {
  const ra = termRank(a);
  const rb = termRank(b);
  if (ra !== null && rb !== null) return rb - ra || a.localeCompare(b);
  if (ra !== null) return -1;
  if (rb !== null) return 1;
  return a.localeCompare(b);
}

/** The credits that count: everything but a course still in progress. */
export const earnedCredits = (courses) =>
  courses.filter((c) => c.status !== "IN_PROGRESS").reduce((sum, c) => sum + Number(c.credits || 0), 0);

/** [{term, courses, credits}] newest term first, each term's courses keeping their order. */
export function groupByTerm(courses) {
  const byTerm = new Map();
  for (const c of courses) byTerm.set(c.term, [...(byTerm.get(c.term) ?? []), c]);
  return [...byTerm.keys()].sort(newestTermFirst).map((term) => {
    const list = byTerm.get(term);
    return { term, courses: list, credits: earnedCredits(list) };
  });
}

/** "3 credits", "1 credit", "0.5 credits". */
export const creditsLabel = (n) => `${n} ${n === 1 ? "credit" : "credits"}`;

/** The catalogue's term, as the backend names it: the schedule page's term. */
export const CURRENT_TERM = "Fall 2026";

/** Whether a printed term, "Fall 2026" or the transcript's "2026 Fall", is the catalogue's term. */
export function isCurrentTerm(term) {
  const words = (text) => String(text ?? "").toLowerCase().split(/\s+/).filter(Boolean).sort().join(" ");
  return words(term) === words(CURRENT_TERM);
}

/** The past courses without those still in progress this term: the schedule holds them now (SCRUM-188). */
export const leaveOutCurrent = (courses) =>
  courses.filter((c) => !(c.status === "IN_PROGRESS" && isCurrentTerm(c.term)));
