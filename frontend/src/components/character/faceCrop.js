/*
 * Where each drawing's face is. Every 240 by 324 drawing has its head in a
 * different place, so one fixed crop put faces off centre (mostly to the
 * right) and cut tall hair and hats off. FACE_CROP holds, per drawing, the
 * top-left corner of a FACE_SIDE square centred on that drawing's head,
 * measured from its outline (the head's middle, row by row down to the neck).
 * The square leaves room for hair, buns and hats. The numbers are the design
 * prototype's (streetcar-design, advisor-alum src/common.js, 2026-12-08); the
 * bundled drawings are the same art at four times the size.
 */
export const FACE_SIDE = 172;

const FACE_CROP = {
  "001": [40, 17], "002": [36, 21], "004": [37, 18], "013": [42, 12], "020": [38, 28],
  "022": [42, 14], "023": [40, 10], "026": [36, 0], "035": [42, 18], "037": [42, 14],
  "042": [40, 22], "044": [38, 22], "045": [43, 23], "048": [42, 14], "054": [39, 24],
  "068": [40, 24], "069": [42, 21], "071": [40, 21], "078": [37, 18], "081": [38, 6],
  "091": [42, 7], "094": [34, 10], "098": [42, 18], "102": [39, 18], "105": [40, 4],
};

/** Where most heads sit, for a drawing with no measurement. */
const USUAL = [40, 16];

/** The square to cut from a drawing so its face sits in the middle: { x, y, size } in drawing pixels. */
export function faceCrop(peepId) {
  const [x, y] = FACE_CROP[String(peepId).padStart(3, "0")] ?? USUAL;
  return { x, y, size: FACE_SIDE };
}
