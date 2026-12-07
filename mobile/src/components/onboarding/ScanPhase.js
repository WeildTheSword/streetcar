import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { Body, Button, ErrorText } from "../ui";
import { colors } from "../../theme";
import { STAGES } from "./data";

/** Phases three and four: the scan stepping through its stages, then the
 *  strongest path and the way on to the app. */
export function ScanPhase({ firstName, targetRole, stage, complete, busy, error, onContinue }) {
  return (
    <View style={styles.dark}>
      <Text style={styles.eyebrow}>{complete ? "Fingerprint complete" : "Building your fingerprint"}</Text>
      <Text accessibilityRole="header" style={styles.headline}>
        {complete
          ? `${firstName}, your strongest path is ${targetRole}.`
          : `Hold still, ${firstName}. This takes a moment.`}
      </Text>
      {STAGES.map((item, index) => {
        const done = index < stage;
        const active = index === stage;
        return (
          <View key={item.label} style={[styles.stage, !(done || active) && { opacity: 0.3 }]}>
            <View style={[styles.dot, done && styles.dotDone]}>
              {active && !complete && <ActivityIndicator size="small" color="#fff" />}
              {done && <Text style={styles.dotTick}>x</Text>}
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.stageLabel}>{item.label}</Text>
              {(done || active) && <Text style={styles.stageDetail}>{item.detail}</Text>}
            </View>
          </View>
        );
      })}
      <ErrorText>{error}</ErrorText>
      {complete && (
        <Button
          title="Continue to my path"
          onPress={onContinue}
          busy={busy}
          variant="secondary"
          style={{ marginTop: 24, backgroundColor: "#fff" }}
        />
      )}
      <Body style={styles.fine}>
        Streetcar reads only what you opted in to share under the FERPA School-Official
        Authorization. Every view is attributable.
      </Body>
    </View>
  );
}

const styles = StyleSheet.create({
  dark: { flexGrow: 1, padding: 24, paddingTop: 60, backgroundColor: colors.ink },
  eyebrow: { fontSize: 11, fontWeight: "600", letterSpacing: 1.6, textTransform: "uppercase", color: colors.brass },
  headline: { marginTop: 12, marginBottom: 28, fontSize: 28, lineHeight: 34, fontWeight: "700", color: "#fff" },
  stage: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 16 },
  dot: { width: 22, height: 22, borderRadius: 11, borderWidth: 1, borderColor: "rgba(255,255,255,0.3)", alignItems: "center", justifyContent: "center" },
  dotDone: { backgroundColor: colors.green, borderColor: colors.green },
  dotTick: { fontSize: 11, fontWeight: "700", color: colors.ink },
  stageLabel: { fontSize: 14, color: "rgba(255,255,255,0.88)" },
  stageDetail: { fontSize: 12, color: "rgba(255,255,255,0.45)" },
  fine: { marginTop: 36, fontSize: 11.5, color: "rgba(255,255,255,0.35)" },
});
