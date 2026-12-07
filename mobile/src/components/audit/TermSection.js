import { StyleSheet, Text, View } from "react-native";
import { creditsLabel } from "../../lib/pastCourses";
import { colors } from "../../theme";
import { gpaLabel } from "./termGroups";

const totals = (row) =>
  [creditsLabel(row.hours), row.gpa != null ? gpaLabel(row.gpa) : null].filter(Boolean).join(" · ");

/** One transcript term (a group from termGroups): its name under a solid bold rule with a Dean's
 *  List badge when it has one, its notes, its courses (`children`), then a small footer with This
 *  term and Cumulative. `complete` false hides the footer while the term's rows are still coming in. */
export function TermSection({ group, complete = true, children }) {
  const notes = [
    group.program,
    ...group.transferCredits.map((t) => `Transfer credit: ${creditsLabel(t.hours)} from ${t.institution}`),
    group.withdrawnOn ? `Withdrawn ${group.withdrawnOn}` : null,
  ].filter(Boolean);
  return (
    <View testID="term-section" style={styles.section}>
      <View style={styles.rule}>
        <Text accessibilityRole="header" style={styles.term}>{group.term}</Text>
        {group.deansList && (
          <View style={styles.badge}>
            <Text style={styles.badgeText}>Dean&apos;s List</Text>
          </View>
        )}
      </View>
      {notes.map((note) => (
        <Text key={note} style={styles.note}>{note}</Text>
      ))}
      {children}
      {complete && (group.thisTerm || group.cumulative) && (
        <View testID="term-footer" style={styles.footer}>
          {group.thisTerm && <Text style={styles.total}>This term: {totals(group.thisTerm)}</Text>}
          {group.cumulative && <Text style={styles.total}>Cumulative: {totals(group.cumulative)}</Text>}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { marginTop: 10 },
  rule: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingTop: 8,
    paddingBottom: 4,
    borderTopWidth: 2,
    borderTopColor: colors.ink,
  },
  term: { fontSize: 15, fontWeight: "800", color: colors.ink },
  badge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, backgroundColor: colors.brass },
  badgeText: { fontSize: 11, fontWeight: "700", color: "#fff" },
  note: { fontSize: 12.5, color: colors.muted, marginBottom: 2 },
  footer: { marginTop: 6, paddingTop: 6, borderTopWidth: 1, borderTopColor: colors.hairline, gap: 2 },
  total: { fontSize: 12, fontWeight: "600", color: colors.muted },
});
