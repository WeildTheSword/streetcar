import goldmanSachs from "@/assets/firms/goldman-sachs.png";
import morganStanley from "@/assets/firms/morgan-stanley.png";
import stifel from "@/assets/firms/stifel.png";

/* The firms' own wordmarks, the same files as mobile/assets/firms (from
   Wikimedia Commons, public domain there), each with its width over height
   and a height that evens out how big the three look. A firm missing here
   keeps its initials. */
export const FIRM_LOGOS = {
  "Goldman Sachs": { src: goldmanSachs, ratio: 490 / 211, height: 18 },
  "Morgan Stanley": { src: morganStanley, ratio: 500 / 72, height: 10 },
  Stifel: { src: stifel, ratio: 492 / 149, height: 13 },
};

/** Whether a firm has a wordmark to draw. */
export const hasFirmLogo = (name) => name in FIRM_LOGOS;
