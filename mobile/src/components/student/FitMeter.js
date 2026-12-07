import { StyleSheet, View } from "react-native";
import { colors } from "../../theme";

/* bars of five for a course's fit letter: A+ fills them all */
const FIT_BARS = { "A+": 5, A: 4, "A-": 3, "A−": 3, "B+": 2, B: 2, "B-": 1, "B−": 1 };
export const fitBars = (letter) => FIT_BARS[letter] ?? 1;

/** How well a course fits the target role, as a meter of five bars: the API's
 *  letter (A+ best) would read as a grade. */
export function FitMeter({ fit }) {
  const on = fitBars(fit);
  return (
    <View accessible accessibilityLabel={`Fit for your target role: ${on} of 5`} style={styles.meter}>
      {[1, 2, 3, 4, 5].map((n) => (
        <View key={n} style={[styles.fitBar, n <= on && styles.fitBarOn]} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  meter: { flexDirection: "row", gap: 3, paddingTop: 4 },
  fitBar: { width: 6, height: 14, borderRadius: 2, backgroundColor: "#e6e5e0" },
  fitBarOn: { backgroundColor: colors.green },
});
