import { request } from "./httpClient";

/*
 * The huddle of the signed-in user's appointment under way (SCRUM-163), for
 * students, advisors and alumni alike. Each resolves to the huddle,
 * { appointmentId, startsAt, endsAt, you, with }, or null when none is under
 * way. A person is { id, name, initials, role, character, joined }, and
 * character is { peepId, skin, clothes } or null.
 */

/** GET /me/huddle: 204 (null) when no appointment is under way. */
export const fetchHuddle = () => request("/me/huddle");

/** Joins it. The API answers 404 when the session has ended, which reads as null here. */
export async function joinHuddle() {
  try {
    return await request("/me/huddle/join", { method: "POST" });
  } catch (error) {
    if (error?.status === 404) return null;
    throw error;
  }
}

/** Leaves it; null when it has already ended. */
export const leaveHuddle = () => request("/me/huddle/leave", { method: "POST" });

/**
 * Starts a huddle now with a student or an alum (SCRUM-215): POST /advisor/huddles,
 * resolving the huddle with the advisor already in it. Rejects with an HttpError,
 * whose body.message says why (409 when a session is already under way).
 */
export const startHuddle = (userId) => request("/advisor/huddles", { method: "POST", body: { userId } });

/**
 * Finishes one of the advisor's sessions with its tags (a comma list), private
 * notes and, if wanted, the next session's ISO-8601 start and its tags (a comma
 * list). Resolves { finished, next }, each an appointment entry, and next null
 * when no time was given.
 */
export const finishAppointment = (id, { tags, notes = null, nextStartsAt = null, nextTags = null } = {}) =>
  request(`/advisor/appointments/${id}/finish`, { method: "POST", body: { tags, notes, nextStartsAt, nextTags } });
