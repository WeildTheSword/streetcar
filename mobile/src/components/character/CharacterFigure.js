import { Image, StyleSheet, View } from "react-native";
import { PEOPLE, PICTURE_H, PICTURE_W } from "../crowd/people";
import { TINTS } from "../crowd/tints";

/* ══ CharacterFigure ═════════════════════════════════════
   Someone's character: one of the street crowd's people, `size` pt tall,
   drawn as the crowd draws them. The picture, then a mask for the skin
   and one for the clothes laid over it, each tinted with its colour, so
   the colour fills that part and leaves the lines alone. A part with no
   colour (null) stays white and gets no mask. */

export function CharacterFigure({ peepId, skin = null, clothes = null, size = 64, style, testID = "character-figure" }) {
  const person = PEOPLE.find((p) => p.id === peepId);
  const masks = TINTS[peepId];
  if (!person || !masks) return null;
  const colours = { skin, clothes };
  return (
    <View
      testID={testID}
      nativeID={String(peepId)}
      style={[{ width: (PICTURE_W * size) / PICTURE_H, height: size }, style]}
    >
      <Image source={person.picture} style={styles.fill} accessibilityIgnoresInvertColors />
      {["skin", "clothes"].map(
        (part) =>
          colours[part] && (
            <Image
              /* keyed by colour too: iOS does not always repaint an image whose tint alone changed */
              key={`${part}-${colours[part]}`}
              testID={`${testID}-${part}`}
              source={masks[part]}
              style={[StyleSheet.absoluteFill, styles.fill, { tintColor: colours[part] }]}
              accessibilityIgnoresInvertColors
            />
          ),
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { width: "100%", height: "100%" },
});
