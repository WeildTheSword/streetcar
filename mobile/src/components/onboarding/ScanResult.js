import { StyleSheet, Text, View } from "react-native";
import { CharacterFigure } from "../character/CharacterFigure";
import { FrozenFrame } from "../crowd/FrozenFrame";
import { Effect } from "../Effect";
import { colors, radius } from "../../theme";

/* ══ ScanResult ══════════════════════════════════════════
   Where the scan lands: the student's own character standing on a
   pastel stage (or, until it has loaded or for someone without one, the
   welcome's streetcar and its line of people), and under it the
   strongest path with its match. The card comes in with an Effect, and
   the figure steps up into the stage a beat after it. */

/* the green of the welcome's line, and the match pill's colours, as PathDeck's */
const STAGE_TINT = "#BFE8CF";
const MATCH = { color: "#0a7a52", backgroundColor: "#E7F7EE" };

/** `character` { peepId, skin, clothes } or null; `matchPercent` left out when unknown. */
export function ScanResult({ targetRole, matchPercent, character }) {
  const hasMatch = typeof matchPercent === "number";
  return (
    <Effect testID="scan-result" style={styles.card}>
      <View style={styles.stage}>
        <Effect testID="scan-result-figure" delay={140} slide={36} zoom={0.9}>
          {character ? (
            <CharacterFigure
              testID="scan-character"
              peepId={character.peepId}
              skin={character.skin}
              clothes={character.clothes}
              size={150}
              style={styles.figure}
            />
          ) : (
            <FrozenFrame height={132} style={styles.frame} />
          )}
        </Effect>
      </View>
      <View
        accessible
        accessibilityLabel={`Your strongest path is ${targetRole}${hasMatch ? `, ${matchPercent}% match` : ""}.`}
        style={styles.copy}
      >
        <Text style={styles.eyebrow}>Your strongest path</Text>
        <Text style={styles.role}>{targetRole}</Text>
        {hasMatch && (
          <View style={styles.pill}>
            <Text style={styles.pillText}>{`${matchPercent}% match`}</Text>
          </View>
        )}
      </View>
    </Effect>
  );
}

const styles = StyleSheet.create({
  card: {
    marginTop: 20,
    backgroundColor: colors.surface,
    borderColor: colors.hairline,
    borderWidth: 1,
    borderRadius: 16,
    overflow: "hidden",
  },
  stage: {
    height: 150,
    alignItems: "center",
    justifyContent: "flex-end",
    backgroundColor: STAGE_TINT,
    overflow: "hidden",
  },
  /* sunk a little below the stage's foot, as the crowd stands on the welcome */
  figure: { marginBottom: -14 },
  frame: { marginBottom: -2 },
  copy: { padding: 18, paddingTop: 16 },
  eyebrow: { fontSize: 11, fontWeight: "600", letterSpacing: 1.4, textTransform: "uppercase", color: colors.muted2 },
  role: { marginTop: 6, fontSize: 24, lineHeight: 29, fontWeight: "800", letterSpacing: -0.5, color: colors.ink },
  pill: { alignSelf: "flex-start", marginTop: 10, paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius, backgroundColor: MATCH.backgroundColor },
  pillText: { fontSize: 13, fontWeight: "700", color: MATCH.color },
});
