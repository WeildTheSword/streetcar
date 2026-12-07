import { Pressable, StyleSheet, Text, View } from "react-native";
import { Eyebrow, styles as ui } from "../ui";
import { creditsLabel, groupByTerm } from "../../lib/pastCourses";
import { colors } from "../../theme";
import { TermSection } from "./TermSection";
import { termGroups } from "./termGroups";

/** What was read from the audit, by term, each course removable before anything is saved.
 *  Given `terms` (the onboarding's transcript: the reading's per-term notes and totals), each term
 *  is its own section under a bold rule with its notes and its This term and Cumulative footer
 *  (see TermSection and termGroups). */
export function AuditReview({ courses, onRemove, terms }) {
  const rows = (group) =>
    group.courses.map((c, i) => (
      <View key={`${c.code}-${i}`} testID="audit-course">
        {i > 0 && <View style={ui.divider} />}
        <View style={ui.row}>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>
              {c.code} · {c.title}
            </Text>
            <Text style={styles.detail}>
              {[c.grade, creditsLabel(c.credits), c.status === "IN_PROGRESS" ? "In progress" : null, c.status === "TRANSFER" ? "Transfer" : null]
                .filter(Boolean)
                .join(" · ")}
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Remove ${c.code}`}
            onPress={() => onRemove(c)}
            hitSlop={8}
            style={styles.remove}
          >
            <Text style={styles.removeText}>Remove</Text>
          </Pressable>
        </View>
      </View>
    ));

  if (terms) {
    return (
      <View style={{ gap: 6 }}>
        {termGroups(courses, terms).map((group) => (
          <TermSection key={group.term} group={group}>
            {rows(group)}
          </TermSection>
        ))}
      </View>
    );
  }

  return (
    <View style={{ gap: 14 }}>
      {groupByTerm(courses).map((group) => (
        <View key={group.term}>
          <Eyebrow>
            {group.term}
            {group.credits > 0 ? ` · ${creditsLabel(group.credits)}` : ""}
          </Eyebrow>
          {rows(group)}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 14.5, fontWeight: "600", color: colors.ink },
  detail: { fontSize: 12, color: colors.muted2, marginTop: 2 },
  remove: { paddingVertical: 6, paddingHorizontal: 8 },
  removeText: { fontSize: 13, fontWeight: "600", color: colors.danger },
});
