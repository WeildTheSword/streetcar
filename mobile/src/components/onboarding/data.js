/* the choices and the copy of the onboarding, as frontend/src/pages/OnboardingPage.jsx */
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

/* what Streetcar does with the record once the ticket is issued, as the web's */
export const PROMISES = [
  { icon: "flash-outline", title: "Tracked live", body: "Every course you add or finish updates your ticket automatically. You never re-enter anything." },
  {
    icon: "person-add-outline",
    title: "Shared with your advisor",
    body: "Bill Hudlow sees an assembled pre-brief before each session, so you spend the meeting deciding rather than catching him up.",
  },
  {
    icon: "server-outline",
    title: "Matched against outcomes",
    body: "Your record is compared with the paths Tulane alumni took and where Freeman graduates were placed.",
  },
  { icon: "shield-checkmark-outline", title: "So you always know where you stand", body: "Which courses move you toward the work you want, and what to do next to get there." },
];

/* the walk above the slip, one line at a time: what to do on each step, as the web's */
export const PROFILE_WALK = [
  "Choose your major and when you graduate.",
  "Pick where you want to end up.",
  "Press Next to upload your unofficial transcript.",
];
export const RECORD_WALK = [
  "Sign in to Tulane's student records.",
  "Download your unofficial transcript as a PDF.",
  "Tick the box so Streetcar may read it.",
  "Choose the PDF below.",
  "Check each course, then save.",
];
