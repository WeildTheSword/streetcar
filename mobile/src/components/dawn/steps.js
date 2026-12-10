import { clockTime, firstNameOf } from "../../lib/advisingMeeting";
import { PLANNING_TERM } from "../../lib/terms";

/* What Dawn says on each side's tour (S26, A11): her introduction, then the
   website's steps (`studentTour` in frontend/src/pages/StudentDashboard.jsx and
   `todaySteps` in AdvisorDashboard.jsx). Each step names the `tab` it is on, so
   Next switches there first (with its `params`, every time, when it has some),
   and the `target` it rings (TourTarget). The
   counter numbers the steps only, never the introduction. App copy: no
   exclamation points and no long dashes. */

export const INTRO = {
  intro: true,
  title: "Hi, I'm Dawn.",
  body: "I'll walk you through Streetcar one piece at a time and look at whatever I'm talking about. Press Next when you're ready, or close me any time.",
};

/** The student's four steps, from the fit for the goal's role (`GET /students/{id}` and the goal). */
export const studentSteps = ({ percent, role }) => [
  {
    tab: "index",
    /* back here from further down My Path, the page goes back to the top */
    params: { section: "top" },
    target: "hero",
    title: "The match score, and its alternatives",
    body: `${percent}% to ${role}, but the adjacent paths sit right beside it. You see a ranked set of options, never a single verdict.`,
  },
  {
    tab: "courses",
    /* Recommended for you leads only the planning term's catalogue, below the fold: Courses
       opens that term and scrolls the strip to the top for this, then forgets it */
    params: { term: PLANNING_TERM.code, tab: "catalogue", section: "recommended" },
    target: "recommended",
    title: "Courses ranked by fit",
    body: `Recommended for you: the ${PLANNING_TERM.name} courses that move your ${percent}% most, best fit first. Heart one to put it in your plan.`,
  },
  {
    tab: "index",
    /* My Path scrolls Advising sessions to the top for this, then forgets it */
    params: { section: "sessions" },
    target: "sessions",
    title: "The advisor is already in the loop",
    body: "Your sessions with your advisor run off this same record. You walk in and the conversation starts at the real problem instead of the catch-up.",
  },
  {
    tab: "index",
    target: "account",
    title: "Now switch sides",
    body: "Open your account from your character at the top right and sign out, then sign back in as your advisor to see what the advisor gets.",
  },
];

/** The advisor's three steps on Today. `next` is the meeting still to come ({ startsAt, studentName }), or null. */
export function advisorSteps({ advisorName, next }) {
  const card = next
    ? `the card for the ${clockTime(new Date(next.startsAt))} is ready: ${firstNameOf(next.studentName)}'s goal, fit and agenda`
    : "the card for the next meeting is ready: the student's goal, fit and agenda";
  return [
    {
      tab: "index",
      target: "next-up",
      params: { section: "next-up" },
      title: "Whoever is next, already briefed",
      body: `${firstNameOf(advisorName)} opens Today and ${card}. When the meeting ends, it moves on to the next student by itself.`,
    },
    {
      tab: "index",
      target: "concerns",
      params: { section: "concerns" },
      title: "What the student is actually worried about",
      body: "On the prep sheet, in the student's own words from My Path. The session starts at the real problem instead of the catch-up.",
    },
    {
      tab: "index",
      target: "radar",
      params: { section: "radar" },
      title: "Alumni radar",
      body: "Recent alumni role changes matched against open student tracks, with an intro ready to draft. This is the network working without anyone remembering to check it.",
    },
  ];
}
