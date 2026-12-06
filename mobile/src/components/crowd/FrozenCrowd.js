import { Image, StyleSheet, View } from "react-native";
import { PEOPLE, PICTURE_H, PICTURE_W } from "./people";
import { TINTS } from "./tints";

/* ══ FrozenCrowd ═════════════════════════════════════════
   People standing still around the log-in form, framing it: a group in
   each bottom corner turned in towards it, and two further back between
   them, in pastel colours like the welcome's line and none of the same
   faces as it, so nobody shows up twice beside the frozen frame at the
   top. Drawn behind everything; screen readers skip them. */

/* each person: who, their colours, how tall (pt), which side they stand
   from and how far in (pt, negative is off the edge), how far below the
   bottom edge they are cut (pt), and whether they look left (mirrored) */
export const FRAMING = [
  { id: 37, skin: "#BFE8CF", clothes: null, h: 170, side: "left", x: 112, sink: 10 },
  { id: 94, skin: "#F8E7A6", clothes: null, h: 170, side: "right", x: 112, sink: 10, mirror: true },
  { id: 91, skin: "#BFDDF3", clothes: null, h: 200, side: "left", x: 30, sink: 40 },
  { id: 2, skin: "#EBC5E6", clothes: null, h: 200, side: "right", x: 30, sink: 40, mirror: true },
  { id: 13, skin: "#FAD2B4", clothes: null, h: 250, side: "left", x: -50, sink: 60 },
  { id: 102, skin: "#CF9A7A", clothes: null, h: 250, side: "right", x: -50, sink: 60, mirror: true },
];

/** The people framing the form, frozen. */
export function FrozenCrowd({ style }) {
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[StyleSheet.absoluteFill, styles.clip, style]}
    >
      {FRAMING.map((who) => {
        const width = (PICTURE_W * who.h) / PICTURE_H;
        return (
          <View
            key={who.id}
            testID="frozen-person"
            nativeID={String(who.id)}
            style={[
              styles.person,
              { [who.side]: who.x, bottom: -who.sink, width, height: who.h },
              who.mirror && styles.mirror,
            ]}
          >
            <Image source={PEOPLE.find((p) => p.id === who.id).picture} style={styles.fill} accessibilityIgnoresInvertColors />
            {["skin", "clothes"].map(
              (part) =>
                who[part] && (
                  <Image
                    key={part}
                    source={TINTS[who.id][part]}
                    style={[StyleSheet.absoluteFill, styles.fill, { tintColor: who[part] }]}
                    accessibilityIgnoresInvertColors
                  />
                ),
            )}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  clip: { overflow: "hidden" },
  person: { position: "absolute" },
  mirror: { transform: [{ scaleX: -1 }] },
  fill: { width: "100%", height: "100%" },
});
