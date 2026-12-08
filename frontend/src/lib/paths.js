/* The phone's path deck, dealt (mobile/src/components/PathDeck.js): the
   target role and the paths next to it as cards, best fit first. */

/* How many Freeman alumni a firm hired, from its subtitle ("... · 5 Freeman
   alumni"); the best sign in the data of how likely it is to take you. */
const alumni = (firm) => Number(/(\d+) Freeman alumni/.exec(firm.subtitle ?? "")?.[1] ?? 0);

/** Why a firm is likely, in a few words. */
export const firmWhy = (firm) => (alumni(firm) > 0 ? `${alumni(firm)} Freeman alumni` : "Freeman pipeline");

/** A student's firms, the likeliest to take them first. */
export const firmsByLikelihood = (firms = []) => [...firms].sort((a, b) => alumni(b) - alumni(a));

/** The cards for a student's portal (GET /students/{id}): the target role with its basis and firms, then each adjacent path, best fit first. */
export function dealPaths({ targetRole, matchPercent, matchBasis, matchSource, adjacentPaths = [], firms = [] }) {
  return [
    {
      title: targetRole,
      percent: matchPercent,
      target: true,
      body: matchBasis,
      source: matchSource,
      firms: firmsByLikelihood(firms),
    },
    ...adjacentPaths.map((p) => ({
      title: p.title,
      percent: p.fitPercent,
      target: false,
      body: `${Math.abs(matchPercent - p.fitPercent)} points from your target role. The skills overlap, so the work you do for one counts toward the other.`,
    })),
  ].sort((a, b) => b.percent - a.percent);
}

/**
 * The cards, with the target card named for the role the student chose. When
 * the chosen role is not one of the cards (the API's target is another), the
 * target card takes its name, so the deck never shows a role they did not pick.
 */
export function retitleTarget(cards, goalRole) {
  if (!goalRole || cards.some((card) => card.title === goalRole)) return cards;
  return cards.map((card) => (card.target ? { ...card, title: goalRole } : card));
}

/**
 * The card for the role the student chose: its own card when the deck deals
 * that role, otherwise the target card under the chosen role's name, as the
 * My Path deck shows it. My Path's hero and Your record both read it.
 */
export function pathFor(student, role) {
  const cards = retitleTarget(dealPaths(student), role);
  return cards.find((card) => card.title === role) ?? cards.find((card) => card.target) ?? null;
}

/** The fit for the student's goal: its card's in the roles deck, or the target's for a role the deck does not deal. */
export const fitFor = (student, role) => pathFor(student, role)?.percent ?? student.matchPercent;
