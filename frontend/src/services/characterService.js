import { request } from "./httpClient";

/**
 * The signed-in user's character (GET /me/character), as the phone app made
 * it: { peepId, skin, clothes }. null when they have not made one (204).
 */
export const fetchCharacter = () => request("/me/character");
