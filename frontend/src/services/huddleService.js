import { request } from "./httpClient";

/*
 * The huddle of the signed-in user's appointment under way (SCRUM-163), for
 * students and advisors alike. Each resolves to the huddle,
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
