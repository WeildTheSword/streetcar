/* The firms' own wordmarks, from Wikimedia Commons (public domain there),
   trimmed to their ink, with each one's width over height so it can be
   drawn at a set height:
   - Goldman Sachs: File:Goldman Sachs 2022 Black.svg
   - Morgan Stanley: File:Morgan Stanley Logo 2024.svg
   - Stifel: File:Stifel Financial logo.svg
   A firm missing here keeps its name and initials. */
export const FIRM_LOGOS = {
  "Goldman Sachs": { source: require("../../assets/firms/goldman-sachs.png"), ratio: 490 / 211, height: 30 },
  "Morgan Stanley": { source: require("../../assets/firms/morgan-stanley.png"), ratio: 500 / 72, height: 17 },
  Stifel: { source: require("../../assets/firms/stifel.png"), ratio: 492 / 149, height: 22 },
};
