/* A transcript grouped by term, with each term's credits and GPA and the cumulative figures.

   The GPA uses Tulane's 4.0 scale: A 4.0, A- 3.667, B+ 3.333, B 3.0, B- 2.667, C+ 2.333,
   C 2.0, C- 1.667, D+ 1.333, D 1.0, D- 0.667, F 0. Tulane gives no A+; one is counted as an A.
   Grades not on the scale (W, P, IP, a blank) are left out of the GPA. */

const GRADE_POINTS = {
  "A+": 4,
  A: 4,
  "A-": 3.667,
  "B+": 3.333,
  B: 3,
  "B-": 2.667,
  "C+": 2.333,
  C: 2,
  "C-": 1.667,
  "D+": 1.333,
  D: 1,
  "D-": 0.667,
  F: 0,
};

const clean = (grade) => String(grade ?? "").trim().toUpperCase().replace("−", "-");

/** The grade's points on the 4.0 scale, or null when it does not count toward the GPA. */
export function gradePoints(grade) {
  const points = GRADE_POINTS[clean(grade)];
  return points === undefined ? null : points;
}

/** The credit-weighted GPA of the graded courses, or null when none is graded. */
export function gpa(courses) {
  let points = 0;
  let hours = 0;
  for (const c of courses) {
    const p = gradePoints(c.grade);
    const credits = Number(c.credits || 0);
    if (p === null || credits <= 0) continue;
    points += p * credits;
    hours += credits;
  }
  return hours > 0 ? points / hours : null;
}

/** The credits the courses carry; a withdrawal (W) carries none. */
export const termCredits = (courses) =>
  courses.filter((c) => clean(c.grade) !== "W").reduce((sum, c) => sum + Number(c.credits || 0), 0);

/** "4.00", or null when there is no GPA. */
export const formatGpa = (value) => (value === null || value === undefined ? null : Number(value).toFixed(2));

/** The year of "Fall '23" or "Fall 2023", with the season after it, so later terms sort higher; null without a year. */
const SEASONS = { winter: 0, spring: 1, summer: 2, fall: 3 };
function termRank(term) {
  const text = String(term ?? "");
  const full = /\b(\d{4})\b/.exec(text);
  const short = /['’](\d{2})\b/.exec(text);
  const year = full ? Number(full[1]) : short ? 2000 + Number(short[1]) : null;
  if (year === null) return null;
  const season = Object.keys(SEASONS).find((s) => text.toLowerCase().includes(s));
  return year * 10 + (season ? SEASONS[season] : 0);
}

/** { terms: [{term, courses, credits, gpa}], credits, gpa }: the terms oldest first, as a transcript reads
 *  (a term with no year keeps its place after the dated ones), each term's courses in their order. */
export function transcriptByTerm(transcript) {
  const byTerm = new Map();
  for (const c of transcript) byTerm.set(c.term, [...(byTerm.get(c.term) ?? []), c]);
  const order = [...byTerm.keys()];
  const terms = order
    .map((term, i) => ({ term, i, rank: termRank(term) }))
    .sort((a, b) => {
      if (a.rank !== null && b.rank !== null) return a.rank - b.rank || a.i - b.i;
      if (a.rank !== null) return -1;
      if (b.rank !== null) return 1;
      return a.i - b.i;
    })
    .map(({ term }) => {
      const courses = byTerm.get(term);
      return { term, courses, credits: termCredits(courses), gpa: gpa(courses) };
    });
  return { terms, credits: termCredits(transcript), gpa: gpa(transcript) };
}
