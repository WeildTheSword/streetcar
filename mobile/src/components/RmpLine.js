import { Pressable, StyleSheet, Text } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import * as WebBrowser from "expo-web-browser";
import { colors } from "../theme";

/* ══ RmpLine ═════════════════════════════════════════════
   A professor's RateMyProfessors figures, as tulanecourses.com gathers
   them: the score out of 5, how many ratings it rests on and the
   difficulty. Tapping it opens the professor's RMP page. When the API
   has no rating (the name was not on RMP, or the section has more than
   one primary instructor) it says so rather than guess. */

const STAR = "#E9A23B";

/** One line for `rating` ({ score, count, difficulty, wouldTakeAgain, url } or null). */
export function RmpLine({ rating, instructor, style }) {
  if (!rating) return <Text style={[styles.none, style]}>No RMP rating</Text>;
  const parts = [`${rating.score.toFixed(1)} RMP`, `${rating.count} ${rating.count === 1 ? "rating" : "ratings"}`];
  if (rating.difficulty != null) parts.push(`difficulty ${rating.difficulty.toFixed(1)}`);
  const who = instructor ? ` for ${instructor}` : "";
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`Rate My Professors: ${rating.score.toFixed(1)} out of 5 from ${rating.count} ratings${who}`}
      onPress={() => rating.url && WebBrowser.openBrowserAsync(rating.url)}
      hitSlop={6}
      style={[styles.row, style]}
    >
      <Ionicons name="star" size={12} color={STAR} />
      <Text style={styles.text}>{parts.join(" · ")}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 4, alignSelf: "flex-start" },
  text: { fontSize: 12, fontWeight: "600", color: colors.ink2 },
  none: { fontSize: 12, color: colors.muted2, marginTop: 4 },
});
