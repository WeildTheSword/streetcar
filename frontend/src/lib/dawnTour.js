/* Which of Dawn's walkthroughs (SCRUM-162) an account has already seen, kept
   in localStorage per account so each one shows once: her introduction, and
   each screen's tour, named after its first step. My Account's "Show the tour
   again" forgets them all for that account. */

const PREFIX = "streetcar.dawn.";

/** The `sub` of a Supabase token: the account's own id. Null for anything else. */
function subject(token) {
  try {
    const part = String(token).split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const sub = JSON.parse(atob(part.padEnd(Math.ceil(part.length / 4) * 4, "="))).sub;
    return typeof sub === "string" && sub ? sub : null;
  } catch {
    return null;
  }
}

/** The storage key for one account. The session names a fixture profile that
 *  many accounts share, so the token's id is used where there is one. */
export function tourKey(session) {
  if (!session) return `${PREFIX}guest`;
  return `${PREFIX}${subject(session.token) ?? `${session.role ?? ""}-${session.displayName ?? session.profileId ?? ""}`}`;
}

function read(session) {
  try {
    const seen = JSON.parse(localStorage.getItem(tourKey(session)) ?? "[]");
    return Array.isArray(seen) ? seen : [];
  } catch {
    return [];
  }
}

/** Whether this account has seen the walkthrough called `name`. */
export const hasSeenTour = (session, name) => read(session).includes(name);

/** Remembers that this account has seen the walkthrough called `name`. */
export function markTourSeen(session, name) {
  const seen = read(session);
  if (seen.includes(name)) return;
  try {
    localStorage.setItem(tourKey(session), JSON.stringify([...seen, name]));
  } catch {
    // Blocked storage only means she shows again next time.
  }
}

/** My Account's "Show the tour again": every walkthrough shows once more. */
export function forgetTours(session) {
  try {
    localStorage.removeItem(tourKey(session));
  } catch {
    // Nothing stored, nothing to forget.
  }
}
