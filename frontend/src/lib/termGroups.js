// Copied from mobile/src/components/audit/termGroups.js so the website groups a transcript the way the phone does.
/* Courses read from a transcript, grouped by term with what the transcript says about each term
   (Dean's List, program, withdrawal, transfer credit) and its This term and Cumulative totals.
   Totals the transcript prints win; otherwise they are computed, credit-weighted, on Tulane's
   4.0 scale with the registrar's two-decimal grade points. */
import { earnedCredits, groupByTerm } from "./pastCourses";

/** Grade points per credit. Anything else (W, S, P, IP, blank) does not count toward a GPA. */
export const GRADE_POINTS = {
  A: 4.0,
  "A-": 3.67,
  "B+": 3.33,
  B: 3.0,
  "B-": 2.67,
  "C+": 2.33,
  C: 2.0,
  "C-": 1.67,
  "D+": 1.33,
  D: 1.0,
  "D-": 0.67,
  F: 0,
};

/** The credit-weighted GPA of `courses`, or null when none has a graded letter. Courses in progress
 *  and transfer credit are left out, as are W, S, P, IP and blank grades. */
export function termGpa(courses) {
  let points = 0;
  let hours = 0;
  for (const c of courses) {
    if (c.status === "IN_PROGRESS" || c.status === "TRANSFER") continue;
    const grade = (c.grade ?? "").trim().toUpperCase();
    const credits = Number(c.credits || 0);
    if (!(grade in GRADE_POINTS) || credits <= 0) continue;
    points += GRADE_POINTS[grade] * credits;
    hours += credits;
  }
  return hours > 0 ? points / hours : null;
}

const key = (term) => (term ?? "").trim().toLowerCase();
const printed = (row) => (row ? { hours: row.earnedHours, gpa: row.gpa } : null);

/** [{term, courses, deansList, program, withdrawnOn, transferCredits, thisTerm, cumulative}], newest
 *  term first. `terms` is the reading's per-term list ([] for none). thisTerm and cumulative are
 *  {hours, gpa}: as printed when the transcript prints them, else computed (gpa null when nothing in
 *  them is graded). A term still in progress has no This term row printed, and none is computed. */
export function termGroups(courses, terms = []) {
  const info = new Map((terms ?? []).map((t) => [key(t.term), t]));
  const groups = groupByTerm(courses);
  return groups.map((group, i) => {
    const t = info.get(key(group.term));
    const older = groups.slice(i).flatMap((g) => g.courses);
    const inProgress = group.courses.every((c) => c.status === "IN_PROGRESS");
    return {
      term: group.term,
      courses: group.courses,
      deansList: t?.deansList ?? false,
      program: t?.program ?? null,
      withdrawnOn: t?.withdrawnOn ?? null,
      transferCredits: t?.transferCredits ?? [],
      thisTerm:
        printed(t?.current) ??
        (t || inProgress ? null : { hours: group.credits, gpa: termGpa(group.courses) }),
      cumulative: printed(t?.cumulative) ?? (t ? null : { hours: earnedCredits(older), gpa: termGpa(older) }),
    };
  });
}

/** The courses in term order (newest term first), so a term's courses sit together. */
export const inTermOrder = (courses) => groupByTerm(courses).flatMap((group) => group.courses);

/** "GPA 3.075", to three places as the registrar prints it. */
export const gpaLabel = (gpa) => `GPA ${gpa.toFixed(3)}`;
