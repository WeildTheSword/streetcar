/* the choices and the copy of the onboarding, as frontend/src/pages/OnboardingPage.jsx */
export const STAGES = [
  { label: "Reading registrar degree audit", detail: "48 credits, GPA 3.89" },
  { label: "Matching cohort outcomes", detail: "Freeman '24, 73% placed" },
  { label: "Scanning alumni graph", detail: "1,204 alumni, 38 in IB" },
  { label: "Assembling career fingerprint", detail: "5 signals weighted" },
];

export const CAREER_GOALS = [
  "Investment Banking",
  "Private Equity",
  "Management Consulting",
  "Product Management",
  "Software Engineering",
  "Still exploring",
];

/* the first five are the website's; Accounting and Public Health are the
 * programmes of the seeded alumni and students (backend DirectorySeedData and
 * DemoFixtures). Anything else, the student types in. */
export const MAJORS = [
  "Finance + Computer Science",
  "Finance",
  "Computer Science",
  "Business Analytics",
  "Economics",
  "Accounting",
  "Public Health",
];

/** May and December terms from `today` on, for `years` calendar years. A
 *  May that has already gone by this year is left out. */
export function gradTerms(today = new Date(), years = 6) {
  const first = today.getFullYear();
  const terms = [];
  for (let year = first; year < first + years; year += 1) {
    if (year > first || today.getMonth() <= 4) terms.push(`May ${year}`);
    terms.push(`December ${year}`);
  }
  return terms;
}

export const GRAD_TERMS = gradTerms();

/* the term the form opened on before SCRUM-152, while it is still ahead */
export const DEFAULT_GRAD_TERM = GRAD_TERMS.includes("May 2027") ? "May 2027" : GRAD_TERMS[0];

export const PROMISES = [
  { title: "Tracked live", body: "Every course you add or finish updates your fingerprint automatically. You never re-enter anything." },
  { title: "Shared with your advisor", body: "Your advisor sees an assembled pre-brief before each session, so you spend the meeting deciding rather than catching up." },
  { title: "Matched against outcomes", body: "Your record is compared with 1,204 Tulane alumni records and Freeman placement data for your cohort." },
  { title: "So you always know where you stand", body: "Which courses move you toward the work you want, and what to do next to get there." },
];
