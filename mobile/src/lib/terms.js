// Ported from frontend/src/lib/terms.js so the phone names, codes and lists terms the way the website does.
import { termGpa } from "../components/audit/termGroups";
import { creditsLabel, earnedCredits, newestTermFirst } from "./pastCourses";

/**
 * The two terms the site knows by name. The planning term is the one students
 * build next semester's schedule for; the current term is the one in session.
 * 202710 is the expected Tulane code for Spring 2027.
 */
export const PLANNING_TERM = { code: "202710", name: "Spring 2027" };
export const CURRENT_TERM = { code: "202630", name: "Fall 2026" };

/* Tulane's term codes end in the season: 10 spring, 20 summer, 30 fall (202630 is Fall 2026). */
const SEASON_CODES = { spring: "10", summer: "20", fall: "30" };
const SEASON_OF = Object.fromEntries(Object.entries(SEASON_CODES).map(([season, code]) => [code, season]));
const SEASON_YEAR = /^\s*(?:(spring|summer|fall|winter)\s+(\d{4})|(\d{4})\s+(spring|summer|fall|winter))\s*$/i;

const capital = (word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();

/** A term as the site prints it: the transcript's "2026 Fall" and "fall 2026" are both "Fall 2026". */
export function termName(text) {
  const match = SEASON_YEAR.exec(String(text ?? ""));
  if (!match) return String(text ?? "").trim();
  return `${capital(match[1] ?? match[4])} ${match[2] ?? match[3]}`;
}

/** The term's code for `?term=`: Tulane's own for spring, summer and fall, else the name in lower case with dashes. */
export function termCode(name) {
  const match = SEASON_YEAR.exec(termName(name));
  const season = match && SEASON_CODES[match[1].toLowerCase()];
  if (season) return `${match[2]}${season}`;
  return termName(name).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

/** The name a code stands for, when the record has not said: "202510" is Spring 2025, "winter-2026" is Winter 2026. */
function nameOfCode(code) {
  const tulane = /^(\d{4})(\d{2})$/.exec(code ?? "");
  if (tulane && SEASON_OF[tulane[2]]) return `${capital(SEASON_OF[tulane[2]])} ${tulane[1]}`;
  return String(code ?? "").split("-").filter(Boolean).map(capital).join(" ");
}

const sameName = (a, b) => termName(a).toLowerCase() === termName(b).toLowerCase();
const isNamed = (name) => sameName(name, PLANNING_TERM.name) || sameName(name, CURRENT_TERM.name);

/**
 * Every term the semester dropdown offers, `[{ code, name, kind }]`: the
 * planning term, then the current one, then each other term in the student's
 * record (the transcript courses saved at onboarding), newest first.
 */
export function termsFor(record) {
  const past = new Map();
  for (const course of record ?? []) {
    const name = termName(course.term);
    if (name && !isNamed(name)) past.set(name.toLowerCase(), name);
  }
  return [
    { ...PLANNING_TERM, kind: "planning" },
    { ...CURRENT_TERM, kind: "now" },
    ...[...past.values()].sort(newestTermFirst).map((name) => ({ code: termCode(name), name, kind: "past" })),
  ];
}

/** The term `?term=<code>` names: the listed one, or for a code the list lacks (the record still loading), a past term named from its code. */
export function resolveTerm(code, terms) {
  const listed = (terms ?? []).find((term) => term.code === code);
  if (listed) return listed;
  if (code === PLANNING_TERM.code) return { ...PLANNING_TERM, kind: "planning" };
  if (code === CURRENT_TERM.code) return { ...CURRENT_TERM, kind: "now" };
  return { code, name: nameOfCode(code), kind: "past" };
}

/** The record's courses taken in `term`, however the transcript wrote the term. */
export const coursesIn = (record, term) => (record ?? []).filter((course) => sameName(course.term, term.name));

/** The courses in progress this term, from the record. */
export const nowCourses = (record) =>
  coursesIn(record, CURRENT_TERM).filter((course) => course.status === "IN_PROGRESS");

/** The schedule's entries planned for next term: every one but the courses the student is taking now. */
export function plannedEntries(entries, record) {
  const taking = new Set(nowCourses(record).map((course) => course.code));
  return (entries ?? []).filter((entry) => !taking.has(entry.code));
}

const creditSum = (list) => list.reduce((sum, item) => sum + Number(item.credits || 0), 0);

/**
 * What the dropdown says beside a term. Planning: what is saved for it. Now:
 * the courses in progress. A past term: its earned credits, its GPA and the
 * In progress and Transfer tags its courses carry. Only fields the record has
 * are used: it says nothing about study abroad, so that tag is never shown.
 */
export function termMeta(term, record, planned) {
  if (term.kind === "planning") {
    return { meta: `${(planned ?? []).length} saved, ${creditsLabel(creditSum(planned ?? []))}`, tags: [] };
  }
  if (term.kind === "now") {
    const now = nowCourses(record);
    return { meta: `${now.length} ${now.length === 1 ? "course" : "courses"}, ${creditsLabel(creditSum(now))}`, tags: [] };
  }
  const courses = coursesIn(record, term);
  const gpa = termGpa(courses);
  const tags = [
    courses.some((course) => course.status === "IN_PROGRESS") && "In progress",
    courses.some((course) => course.status === "TRANSFER") && "Transfer",
  ].filter(Boolean);
  return {
    meta: `${creditsLabel(earnedCredits(courses))} · ${gpa === null ? "no term GPA" : `GPA ${gpa.toFixed(2)}`}`,
    tags,
  };
}

/** The student's most recent academic profile (submission), by createdAt and then id. */
export const latestProfile = (submissions) =>
  [...(submissions ?? [])].sort(
    (a, b) => new Date(b.createdAt ?? 0) - new Date(a.createdAt ?? 0) || (b.id ?? 0) - (a.id ?? 0),
  )[0];

/** The course codes a profile lists as completed, trimmed and without blanks. */
export const profileCodes = (profile) =>
  (profile?.completedCourses ?? "")
    .split(",")
    .map((code) => code.trim())
    .filter(Boolean);

/** Where Update past courses goes: onboarding's transcript step, coming back to this term's schedule. */
export const updatePastCoursesHref = (code) =>
  `/onboarding?step=transcript&return=${encodeURIComponent(`/student/courses?term=${code}&tab=schedule`)}`;
