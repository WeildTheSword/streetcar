/* A transcript in the structure of Tulane's unofficial transcript: the terms oldest first, each with its
   notes (program, transfer credit, Dean's List, a withdrawal), its courses with their hours and quality
   points, and a This term and a Cumulative row of earned hours (EHRS), quality hours (QHRS), quality
   points (QPTS) and GPA.

   Grade points are the registrar's, to two decimals: A 4.00, A- 3.67, B+ 3.33, B 3.00, B- 2.67, C+ 2.33,
   C 2.00, C- 1.67, D+ 1.33, D 1.00, D- 0.67, F 0. Tulane gives no A+; one is counted as an A.
   A course's quality points are its grade points times its hours, to two decimals, and a GPA is the
   quality points over the quality hours, to three.

   S (satisfactory) and P earn their hours but carry no quality hours. W (withdrawn) and any other mark
   are attempted only: no hours earned. A blank grade (or IP) is in progress. F earns nothing, but its
   hours count as quality hours. Transfer credit counts toward the cumulative earned hours, never toward
   the quality hours. Where the data carries the registrar's printed figures (a course's qualityPoints or
   earnedCredits, a term's current or cumulative row), those win over the computed ones. */

const GRADE_POINTS = {
  "A+": 4,
  A: 4,
  "A-": 3.67,
  "B+": 3.33,
  B: 3,
  "B-": 2.67,
  "C+": 2.33,
  C: 2,
  "C-": 1.67,
  "D+": 1.33,
  D: 1,
  "D-": 0.67,
  F: 0,
};

const EARNED_WITHOUT_QUALITY = new Set(["S", "P"]);
const IN_PROGRESS = new Set(["", "IP"]);

const clean = (grade) => String(grade ?? "").trim().toUpperCase().replace("−", "-");
const round = (n, places) => Math.round((n + Number.EPSILON) * 10 ** places) / 10 ** places;
const isNumber = (n) => typeof n === "number" && Number.isFinite(n);

/** The grade's points on the 4.0 scale, or null when it does not count toward the GPA. */
export function gradePoints(grade) {
  const points = GRADE_POINTS[clean(grade)];
  return points === undefined ? null : points;
}

/** "CMPS 1500", from "CMPS-1500" as the registrar prints it or "CMPS 1500" as the app does. */
export const courseCode = (code) => String(code ?? "").replace(/^([A-Za-z]+)\s*-\s*(\w)/, "$1 $2");

/** "graded", "satisfactory", "withdrawn", "inProgress" or "attempted" (a mark that earns nothing). */
export function courseStatus(grade) {
  const g = clean(grade);
  if (IN_PROGRESS.has(g)) return "inProgress";
  if (GRADE_POINTS[g] !== undefined) return "graded";
  if (EARNED_WITHOUT_QUALITY.has(g)) return "satisfactory";
  if (g === "W") return "withdrawn";
  return "attempted";
}

/** One course as the registrar reads it: its hours, what it earns, its quality hours and points,
 *  and whether its hours are attempted only (shown in parentheses). */
export function courseLine(row) {
  const hours = Number(row.credits || 0);
  const status = courseStatus(row.grade);
  let earned = 0;
  let qualityHours = 0;
  let qualityPoints = status === "inProgress" ? null : 0;
  if (status === "graded") {
    const points = gradePoints(row.grade);
    earned = points > 0 ? hours : 0;
    qualityHours = hours;
    qualityPoints = round(points * hours, 2);
  } else if (status === "satisfactory") {
    earned = hours;
  }
  if (isNumber(row.earnedCredits)) earned = row.earnedCredits;
  if (isNumber(row.qualityPoints)) qualityPoints = row.qualityPoints;
  const attemptedOnly = status === "satisfactory" ? earned === 0 : status !== "graded";
  return {
    ...row,
    code: courseCode(row.code),
    grade: status === "inProgress" ? "" : clean(row.grade),
    hours,
    status,
    earned,
    qualityHours,
    qualityPoints,
    attemptedOnly,
  };
}

const gpaOf = (qpts, qhrs) => (qhrs > 0 ? round(qpts / qhrs, 3) : null);

/** { ehrs, qhrs, qpts, gpa } over the course lines; the GPA is null with no quality hours. */
export function totals(lines) {
  let ehrs = 0;
  let qhrs = 0;
  let qpts = 0;
  for (const l of lines) {
    ehrs += l.earned;
    qhrs += l.qualityHours;
    qpts += l.qualityPoints ?? 0;
  }
  ehrs = round(ehrs, 2);
  qhrs = round(qhrs, 2);
  qpts = round(qpts, 2);
  return { ehrs, qhrs, qpts, gpa: gpaOf(qpts, qhrs) };
}

/** A printed CURRENT or CUMULATIVE row ({printed, earnedHours, qualityHours, qualityPoints, gpa}, the
 *  server's TermTotals) as { ehrs, qhrs, qpts, gpa }, or null when the term does not print it. */
function printedFigures(row) {
  if (!row || row.printed === false) return null;
  return { ehrs: row.earnedHours, qhrs: row.qualityHours, qpts: row.qualityPoints, gpa: row.gpa };
}

/** The computed figures with any the registrar printed laid over them. */
function withPrinted(computed, print) {
  if (!print) return computed;
  const out = { ...computed };
  for (const key of ["ehrs", "qhrs", "qpts", "gpa"]) if (isNumber(print[key])) out[key] = print[key];
  if (!isNumber(print.gpa)) out.gpa = gpaOf(out.qpts, out.qhrs);
  return out;
}

/** The year of "Fall '23", "Fall 2023" or "2023 Fall", with the season after it, so later terms sort higher; null without a year. */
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

const text = (value) => String(value ?? "").trim() || null;

/** A term's notes, each optional: deansList, program (one line, or null), transferCredits
 *  ([{institution, hours}]) with their transferHours (their sum), and withdrawnOn (or null). */
function termNotes(note) {
  const transferCredits = (note.transferCredits ?? [])
    .filter(Boolean)
    .map((t) => ({ ...t, hours: Number(t.hours || 0) }));
  return {
    deansList: note.deansList === true,
    program: text(note.program),
    transferCredits,
    transferHours: round(transferCredits.reduce((sum, t) => sum + t.hours, 0), 2),
    withdrawnOn: text(note.withdrawnOn),
  };
}

/** { terms, cumulative }: the terms oldest first (a term with no year keeps its place after the dated
 *  ones), each { term, courses, notes, inProgress, thisTerm, cumulative }. A term whose courses are all in
 *  progress, or that has none (transfer credit alone), has no This term row, only a Cumulative one.
 *  `notes` is the student's transcriptTerms, the server's TranscriptTerm: [{term, deansList, program,
 *  withdrawnOn, transferCredits, current, cumulative}], where current and cumulative are the printed
 *  rows (null, or printed false, when not printed) that win over this term's and the cumulative figures. */
export function transcriptByTerm(transcript = [], notes = []) {
  const byTerm = new Map();
  for (const c of transcript) byTerm.set(c.term, [...(byTerm.get(c.term) ?? []), c]);
  const noteFor = new Map();
  for (const n of notes ?? []) {
    noteFor.set(n.term, n);
    if (!byTerm.has(n.term)) byTerm.set(n.term, []);
  }

  const ordered = [...byTerm.keys()]
    .map((term, i) => ({ term, i, rank: termRank(term) }))
    .sort((a, b) => {
      if (a.rank !== null && b.rank !== null) return a.rank - b.rank || a.i - b.i;
      if (a.rank !== null) return -1;
      if (b.rank !== null) return 1;
      return a.i - b.i;
    });

  let running = { ehrs: 0, qhrs: 0, qpts: 0, gpa: null };
  const terms = ordered.map(({ term }) => {
    const note = noteFor.get(term) ?? {};
    const courses = byTerm.get(term).map(courseLine);
    const termNote = termNotes(note);
    const inProgress = courses.length > 0 && courses.every((c) => c.status === "inProgress");
    const thisTerm =
      inProgress || courses.length === 0 ? null : withPrinted(totals(courses), printedFigures(note.current));
    const ehrs = round(running.ehrs + (thisTerm?.ehrs ?? 0) + termNote.transferHours, 2);
    const qhrs = round(running.qhrs + (thisTerm?.qhrs ?? 0), 2);
    const qpts = round(running.qpts + (thisTerm?.qpts ?? 0), 2);
    running = withPrinted({ ehrs, qhrs, qpts, gpa: gpaOf(qpts, qhrs) }, printedFigures(note.cumulative));
    return { term, courses, notes: termNote, inProgress, thisTerm, cumulative: running };
  });
  return { terms, cumulative: running };
}

/** "4.00" (or to the places given), or null when there is no GPA. */
export const formatGpa = (value, places = 2) =>
  value === null || value === undefined ? null : Number(value).toFixed(places);

/** Hours and quality points as the registrar prints them: "3.00". */
export const formatHours = (value) => Number(value || 0).toFixed(2);

/** A course's hours, in parentheses when they are attempted only: "3.00" or "(3.00)". */
export const hoursLabel = (line) => (line.attemptedOnly ? `(${formatHours(line.hours)})` : formatHours(line.hours));

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** "March 15, 2024" from "2024-03-15"; any other text as it is. */
export function formatDate(value) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(value ?? ""));
  const month = m ? MONTHS[Number(m[2]) - 1] : undefined;
  return month ? `${month} ${Number(m[3])}, ${m[1]}` : String(value ?? "");
}

/** The quiet lines under a term's name: its program, its transfer credit and their total, and a withdrawal. */
export function noteLines(notes) {
  const lines = [];
  if (notes.program) lines.push(notes.program);
  for (const t of notes.transferCredits) lines.push(`Transfer credit: ${t.institution}, ${formatHours(t.hours)} hours`);
  if (notes.transferHours > 0) lines.push(`Transfer total: ${formatHours(notes.transferHours)} hours`);
  if (notes.withdrawnOn) lines.push(`Withdrew from the term on ${formatDate(notes.withdrawnOn)}`);
  return lines;
}
