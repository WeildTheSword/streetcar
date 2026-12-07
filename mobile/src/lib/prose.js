/** The API's prose as the phone shows it: a spaced long dash (" — ")
 *  becomes a colon. The API keeps its dashes for the website. */
export const colons = (text) => (text ?? "").replace(/\s+—\s+/g, ": ");
