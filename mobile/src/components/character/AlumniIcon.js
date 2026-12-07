import { StyleSheet, View } from "react-native";
import { CharacterFigure } from "./CharacterFigure";
import { PEEP_IDS } from "./palette";

/* ══ AlumniIcon ══════════════════════════════════════════
   An alumnus as a round icon, head and shoulders, drawn from the street
   crowd as the character page draws it (and PathDeck's Person badge cuts
   it). Without a character they get a drawing picked from their id, or
   their name when there is no id, with no colour: the same one every
   time. Labelled with their name. */

/* the part of a 240 x 324 drawing that is head and shoulders */
const HEAD = { x: 40, y: 30, size: 170 };
const PICTURE_H = 324;

/** A stable number for a string, so the same person always lands on the same drawing. */
function hash(text) {
  let h = 0;
  for (const ch of String(text)) h = (h * 31 + ch.codePointAt(0)) >>> 0;
  return h;
}

/** The drawing for someone who made none. */
export function fallbackPeep(id, name) {
  return PEEP_IDS[hash(id ?? name ?? "") % PEEP_IDS.length];
}

export function AlumniIcon({ name, id, character, size = 34, style }) {
  const shown =
    character?.peepId != null && PEEP_IDS.includes(character.peepId)
      ? character
      : { peepId: fallbackPeep(id, name), skin: null, clothes: null };
  const k = size / HEAD.size;
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={name}
      testID="alumni-icon"
      style={[styles.badge, { width: size, height: size, borderRadius: size / 2 }, style]}
    >
      <CharacterFigure
        testID="alumni-icon-figure"
        peepId={shown.peepId}
        skin={shown.skin}
        clothes={shown.clothes}
        size={PICTURE_H * k}
        style={{ position: "absolute", left: -HEAD.x * k, top: -HEAD.y * k }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { overflow: "hidden", backgroundColor: "#efece6" },
});
