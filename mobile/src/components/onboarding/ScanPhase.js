import { StyleSheet, Text, View } from "react-native";
import { Effect, Effects } from "../Effect";
import { Rise } from "../motion";
import { Button, ErrorText } from "../ui";
import { useCharacter } from "../../lib/useCharacter";
import { colors } from "../../theme";
import { STAGES } from "./data";
import { ScanResult } from "./ScanResult";
import { ScanStep, useStill } from "./ScanStep";

/* ══ ScanPhase ═══════════════════════════════════════════
   Phases three and four, on the light canvas: the scan's four steps as
   a timeline in a card, entering one after another, each checking off
   in turn as `stage` moves on (ScanStep); then, once `complete`, the
   headline turns over, the result lands under the steps (the student's
   own character and their strongest path, ScanResult), and Continue
   rises in. Nothing loops; under Reduce Motion it is all simply there. */

/** The scan, then the strongest path and the way on to the app. */
export function ScanPhase({ firstName, targetRole, matchPercent, stage, complete, busy, error, onContinue }) {
  const still = useStill();
  const [character] = useCharacter();
  const stateOf = (index) => (complete || index < stage ? "done" : index === stage ? "active" : "waiting");

  return (
    <View style={styles.page}>
      {/* keyed, so the turned-over headline enters afresh */}
      <Effect key={complete ? "complete" : "scanning"} testID="scan-head" slide={10} zoom={0.98}>
        <Text style={[styles.eyebrow, complete && styles.eyebrowDone]}>
          {complete ? "Fingerprint complete" : "Building your fingerprint"}
        </Text>
        <Text accessibilityRole="header" style={styles.headline}>
          {complete ? `${firstName}, your fingerprint is ready.` : `Hold still, ${firstName}. This takes a moment.`}
        </Text>
      </Effect>

      <View style={styles.steps}>
        <Effects holdDelay={90} slide={12} zoom={0.98} testID="scan-step-in">
          {STAGES.map((item, index) => (
            <ScanStep
              key={item.label}
              testID={`scan-step-${index}`}
              label={item.label}
              detail={item.detail}
              state={stateOf(index)}
              last={index === STAGES.length - 1}
              still={still}
            />
          ))}
        </Effects>
      </View>

      {complete && <ScanResult targetRole={targetRole} matchPercent={matchPercent} character={character} />}

      <ErrorText>{error}</ErrorText>
      {complete && (
        <Rise order={3} style={styles.continue}>
          <Button title="Continue to my path" onPress={onContinue} busy={busy} style={styles.big} />
        </Rise>
      )}
      <Text style={styles.fine}>
        Streetcar reads only what you opted in to share under the FERPA School-Official Authorization. Every view is
        attributable.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flexGrow: 1, paddingHorizontal: 24, paddingTop: 24, paddingBottom: 40, backgroundColor: colors.canvas },
  eyebrow: { fontSize: 11, fontWeight: "600", letterSpacing: 1.4, textTransform: "uppercase", color: colors.muted2 },
  eyebrowDone: { color: "#0a7a52" },
  headline: { marginTop: 8, fontSize: 30, lineHeight: 35, fontWeight: "800", letterSpacing: -0.8, color: colors.ink },
  steps: {
    marginTop: 22,
    padding: 18,
    paddingBottom: 14,
    backgroundColor: colors.surface,
    borderColor: colors.hairline,
    borderWidth: 1,
    borderRadius: 16,
  },
  continue: { marginTop: 20 },
  big: { paddingVertical: 17, borderRadius: 14 },
  fine: { marginTop: 24, fontSize: 11.5, lineHeight: 16, color: colors.muted2 },
});
