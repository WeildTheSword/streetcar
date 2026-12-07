import { PICTURE_H, PICTURE_W } from "./crowd";

/* ══ The line on the card ═════════════════════════════════
   Where the welcome's six stand (SCRUM-170). On the phone they stand across
   the screen in front of the streetcar; on the web they stand on the sign-in
   card's top edge, and nobody may hang past the card's sides: the line's box
   is the card's width less its corner radius on each side, and the six are
   spaced to fill exactly that box, so they stay inside it at any width. */

/* the six who stop, left to right, and who walks ahead of them */
export const LINE = [48, 23, 42, 45, 68, 98];
export const AHEAD = [13, 91, 2, 37, 69, 102];

/* a person in the line, and the step from one to the next, in the line's
   own units (the phone's points: 170 tall, a step a little closer than the
   phone's 66 so six fit a card) */
export const PERSON_H = 170;
export const PERSON_W = (PICTURE_W * PERSON_H) / PICTURE_H;
export const STEP = 56;
/* the whole line, first person's left edge to the last one's right */
export const LINE_SPAN = (LINE.length - 1) * STEP + PERSON_W;

/* how far in from each side of the card the line's box starts: the card's
   corner radius (px), so nobody stands over a rounded corner */
export const CARD_INSET_PX = 28;
/* how far down the people the card's top edge comes */
export const CARD_AT = 0.55;

/** Each person's left and right edges, as shares (0 to 1) of the line's box. */
export function lineShares() {
  return LINE.map((_, i) => [(i * STEP) / LINE_SPAN, (i * STEP + PERSON_W) / LINE_SPAN]);
}
