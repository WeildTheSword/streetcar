import { SessionError } from "@/auth/sessionError";

/** Refusals that are not about the credentials being wrong or the email taken; the server says why. */
const EXPLAINED_STATUSES = [400, 403, 503];

/**
 * What to tell someone whose sign-in or sign-up failed. `rejected` is the
 * message for the credentials or email themselves; a failure with another
 * cause is never blamed on what was typed.
 */
export function messageFor(failure, rejected) {
  if (failure instanceof SessionError) return failure.message;
  if (EXPLAINED_STATUSES.includes(failure.status)) {
    return failure.serverMessage || "Something went wrong. Please try again.";
  }
  return rejected;
}
