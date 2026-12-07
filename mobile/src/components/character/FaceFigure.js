import { CharacterFigure } from "./CharacterFigure";

/* ══ FaceFigure ══════════════════════════════════════════
   Someone's character cut to the face, to sit inside a round frame that
   clips (overflow hidden) and is `size` square. The crowd's drawings are
   240 x 324; their faces centre on about (128, 96), and a 156 square around
   that keeps tall hair and hats in while the face fills the circle. The
   website's components/character/CharacterFigure.jsx cuts the same part. */

export const FACE = { x: 50, y: 18, size: 156 };
const PICTURE_H = 324;

export function FaceFigure({ peepId, skin = null, clothes = null, size, testID = "face-figure" }) {
  const k = size / FACE.size;
  return (
    <CharacterFigure
      testID={testID}
      peepId={peepId}
      skin={skin}
      clothes={clothes}
      size={PICTURE_H * k}
      style={{ position: "absolute", left: -FACE.x * k, top: -FACE.y * k }}
    />
  );
}
