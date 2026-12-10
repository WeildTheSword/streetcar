import { StyleSheet, Text, View } from "react-native";
import { colors } from "../../theme";

/* ══ PathFooter ══════════════════════════════════════════
   The last line of My Path (S23): the pilot, the consent and the version. */

export function PathFooter() {
  return (
    <View testID="path-footer" style={styles.footer}>
      <Text style={styles.text}>Tulane pilot · FERPA opt-in · v0.4</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  footer: { marginTop: 12, paddingTop: 16, borderTopWidth: 1, borderTopColor: colors.hairline, alignItems: "center" },
  text: { fontSize: 12, lineHeight: 18, color: colors.muted2, textAlign: "center" },
});
