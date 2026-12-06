import { Image } from "react-native";
import baked from "../../../assets/streetcar-frozen.json";

/* ══ FrozenFrame ═════════════════════════════════════════
   The welcome's last frame as one small picture: the streetcar with its
   name down its side and the seven people of the line standing in front
   of it in their colours, exactly where they froze, cut where a 390 pt
   screen cuts them. Baked from LINE by scripts/bake_frozen_frame.py
   (shrinking each drawing on the phone lost the faces); rerun it after
   recasting the line. */

/* 390 x 200 pt of the welcome, at the scale it was baked */
export const FROZEN_W = Math.round(390 * baked.scale);
export const FROZEN_H = Math.round(200 * baked.scale);

/** The welcome's frozen frame, as baked, or `height` pt tall. */
export function FrozenFrame({ height = FROZEN_H, style }) {
  return (
    <Image
      source={require("../../../assets/streetcar-frozen.png")}
      accessible
      accessibilityRole="image"
      accessibilityLabel="Streetcar"
      accessibilityIgnoresInvertColors
      style={[{ width: (FROZEN_W * height) / FROZEN_H, height }, style]}
    />
  );
}
