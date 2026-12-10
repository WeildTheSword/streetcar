import { Pressable, StyleSheet, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { conflicts } from "../../lib/meeting";
import { creditsLabel } from "../../lib/pastCourses";
import { nowCourses } from "../../lib/terms";
import { colors, radius } from "../../theme";

const creditSum = (list) => list.reduce((sum, item) => sum + Number(item.credits || 0), 0);

/** "2 saved, no clashes", "3 saved, 1 clash": what is planned for the term and how much of it clashes. */
export function savedSummary(planned) {
  const clashes = conflicts(planned).length;
  const clashText = clashes === 0 ? "no clashes" : `${clashes} ${clashes === 1 ? "clash" : "clashes"}`;
  return `${planned.length} saved, ${clashText}`;
}

/** "5 in progress, 15 credits": the courses the record says are being taken this term. */
export function inProgressSummary(record) {
  const taking = nowCourses(record);
  return `${taking.length} in progress, ${creditsLabel(creditSum(taking))}`;
}

/**
 * The one-line My schedule row at the top of Catalogue (S28, S30): the term's
 * schedule summed up, and Open, which switches to My schedule.
 */
export function ScheduleRow({ term, record, planned, onOpen }) {
  const summary = term.kind === "planning" ? savedSummary(planned) : inProgressSummary(record);
  return (
    <View testID="schedule-row" style={styles.row}>
      <Ionicons name="calendar-outline" size={22} color={colors.burgundy} />
      <View style={{ flex: 1 }}>
        <Text style={styles.eyebrow}>{`My schedule · ${term.name}`}</Text>
        <Text style={styles.summary}>{summary}</Text>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel="Open" onPress={onOpen} style={styles.open}>
        <Text style={styles.openText}>Open</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 10,
    paddingLeft: 16,
    paddingRight: 8,
    borderRadius: radius,
    borderWidth: 1,
    borderColor: colors.hairline,
    backgroundColor: colors.surface,
  },
  eyebrow: { fontSize: 11, fontWeight: "600", letterSpacing: 1.4, textTransform: "uppercase", color: colors.muted2 },
  summary: { fontSize: 15, fontWeight: "600", color: colors.ink, marginTop: 3 },
  open: { minHeight: 44, minWidth: 44, paddingHorizontal: 8, alignItems: "center", justifyContent: "center" },
  openText: { fontSize: 15, fontWeight: "700", color: colors.burgundy },
});
