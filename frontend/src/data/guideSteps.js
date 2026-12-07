/**
 * Walkthrough copy for each screen after sign-in.
 *
 * Kept here rather than inline so the narration reads as one script, and so a
 * presenter can adjust wording without touching page markup.
 */

export const STUDENT_STEPS = [
  {
    title: "The match score, and its alternatives",
    target: "hero",
    body: "87% to Investment Banker, but the adjacent paths sit right beside it. The student sees a ranked set of options, never a single verdict.",
  },
  {
    title: "Courses ranked by fit, not popularity",
    target: "courses",
    body: "Each row carries the reason it's there. FINE 4170 is first because spreadsheet financial modeling is the skill an investment banking analyst needs on day one.",
  },
  {
    title: "The advisor is already in the loop",
    target: "meeting",
    body: "That 11:30 with Bill runs off this same record. The student walks in and the conversation starts at the real problem instead of the catch-up.",
  },
  {
    title: "Now switch sides",
    target: "account",
    body: "Open the account menu at the bottom of the sidebar and sign out, then sign back in as Bill to see what the advisor gets.",
  },
];

export const ADVISOR_STEPS = [
  {
    title: "The same record, the other side",
    target: "prebrief",
    body: "Bill opens his console and the pre-brief for his 11:30 is already assembled. He didn't request it and Morgan didn't prepare it.",
  },
  {
    title: "What the student is actually worried about",
    target: "concerns",
    body: "Surfaced from onboarding and from their own words: the frozen LBO walk-through, the NYC cost-of-living math. The session starts at the real problem.",
  },
  {
    title: "Alumni radar",
    target: "radar",
    body: "Recent alumni role changes matched against open student tracks, with an intro ready to draft. This is the network working without anyone remembering to check it.",
  },
];
