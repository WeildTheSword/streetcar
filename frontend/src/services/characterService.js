import { request } from "./httpClient";

/**
 * The signed-in user's character (GET /me/character), as the phone app made
 * it: { peepId, skin, clothes }. null when they have not made one (204).
 */
export const fetchCharacter = () => request("/me/character");

/** Saves the signed-in user's character (PUT /me/character) and returns it as saved. */
export const saveCharacter = ({ peepId, skin, clothes }) =>
  request("/me/character", { method: "PUT", body: { peepId, skin, clothes } });
