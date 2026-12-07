/* What Dawn says on each side's tour (SCRUM-162), one step per tab after her
   introduction. Each step names the `tab` it is about, so she glances down at
   it in the tab bar. Several lines are the website's walkthrough
   (frontend/src/data/guideSteps.js) cut down to a phone's length. App copy:
   no exclamation points and no long dashes. */

const INTRO = {
  title: "Hi, I'm Dawn.",
  body: "I'll show you around Streetcar, one tab at a time. It takes a minute, and you can skip me whenever you like.",
};

export const STUDENT_TOUR = [
  INTRO,
  {
    tab: "index",
    title: "Your portal",
    body: "This is home. Your best career match sits at the top, with the paths beside it, so you see a ranked set of options rather than one verdict.",
  },
  {
    tab: "schedule",
    title: "Your schedule",
    body: "Courses you save land here as a week. If two of them clash, the time conflict is flagged before you register.",
  },
  {
    tab: "courses",
    title: "Courses ranked by fit, not popularity",
    body: "Each course carries the reason it's there: the skill it gives you for the job you want. Search the whole catalogue from here too.",
  },
  {
    tab: "profiles",
    title: "Your profiles",
    body: "Your career profile, the one your advisor reads before you meet. Add one, edit it, and keep it current.",
  },
  {
    tab: "account",
    title: "Your account",
    body: "What Streetcar has on file, your character, and sign out. If you ever want this tour again, it's here.",
  },
];

export const ADVISOR_TOUR = [
  INTRO,
  {
    tab: "index",
    title: "Your console",
    body: "The pre-brief for your next appointment is already put together from the student's own record. You didn't request it and they didn't prepare it.",
  },
  {
    tab: "students",
    title: "Your students",
    body: "Everyone you advise, with the goal they're working toward. Open one to see their full record.",
  },
  {
    tab: "appointments",
    title: "Your appointments",
    body: "Upcoming sessions, and booking new ones. Each starts at what the student is actually worried about instead of the catch-up.",
  },
  {
    tab: "profiles",
    title: "Student profiles",
    body: "Every student's career profile in one list. You can read, edit and remove them.",
  },
  {
    tab: "account",
    title: "Your account",
    body: "What Streetcar has on file, your character, and sign out. If you ever want this tour again, it's here.",
  },
];

export const tourFor = (role) => (role === "ADVISOR" ? ADVISOR_TOUR : STUDENT_TOUR);
