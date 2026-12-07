import { StyleSheet, View } from "react-native";
import { FaceFigure } from "./FaceFigure";
import { PEEP_IDS } from "./palette";

/* ══ AlumniIcon ══════════════════════════════════════════
   An alumnus as a round icon, cut to the face, drawn from the street
   crowd as the character page draws it (and PathDeck's Person badge cuts
   it). Without a character they get a drawing picked from their id, or
   their name when there is no id, with no colour: the same one every
   time. Labelled with their name. */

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
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={name}
      testID="alumni-icon"
      style={[styles.badge, { width: size, height: size, borderRadius: size / 2 }, style]}
    >
      <FaceFigure testID="alumni-icon-figure" peepId={shown.peepId} skin={shown.skin} clothes={shown.clothes} size={size} />
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { overflow: "hidden", backgroundColor: "#efece6" },
});
