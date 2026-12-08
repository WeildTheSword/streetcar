import { CharacterFigure } from "./CharacterFigure";

/* ══ FaceFigure ══════════════════════════════════════════
   Someone's character cut to the face, to sit inside a round frame that
   clips (overflow hidden) and is `size` square. The crowd's drawings are
   240 x 324, and each one's head sits somewhere else in it, so one fixed
   crop left faces off centre (mostly to the right) and cut tall hair off.
   FACE_CROP holds, per drawing, the top-left corner of a FACE_SIDE square
   centred on that drawing's head, measured from its outline; the square
   leaves room for hair, buns and hats. A drawing with no entry gets the
   fallback square. The website's components/character/ cuts the same part. */

export const FACE_SIDE = 172;
export const FACE_CROP = {
  "001": [40, 17], "002": [36, 21], "004": [37, 18], "013": [42, 12], "020": [38, 28],
  "022": [42, 14], "023": [40, 10], "026": [36, 0], "035": [42, 18], "037": [42, 14],
  "042": [40, 22], "044": [38, 22], "045": [43, 23], "048": [42, 14], "054": [39, 24],
  "068": [40, 24], "069": [42, 21], "071": [40, 21], "078": [37, 18], "081": [38, 6],
  "091": [42, 7], "094": [34, 10], "098": [42, 18], "102": [39, 18], "105": [40, 4],
};
const FALLBACK = [40, 16];
const PICTURE_H = 324;

/** The face square for a drawing: its top-left corner (x, y) and its side, in drawing pixels. */
export function faceCrop(peepId) {
  const [x, y] = FACE_CROP[String(peepId).padStart(3, "0")] ?? FALLBACK;
  return { x, y, size: FACE_SIDE };
}

export function FaceFigure({ peepId, skin = null, clothes = null, size, testID = "face-figure" }) {
  const face = faceCrop(peepId);
  const k = size / face.size;
  return (
    <CharacterFigure
      testID={testID}
      peepId={peepId}
      skin={skin}
      clothes={clothes}
      size={PICTURE_H * k}
      style={{ position: "absolute", left: -face.x * k, top: -face.y * k }}
    />
  );
}
