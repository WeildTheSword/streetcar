import { StyleSheet, Text, View } from "react-native";
import { Body, Card, Eyebrow, styles as ui } from "../ui";
import { creditsLabel, earnedCredits, groupByTerm } from "../../lib/pastCourses";
import { colors } from "../../theme";

/** The courses read from the student's degree audit, by term with the newest first, with a credits total
 *  for each term and for all of them. */
export function PastCourses({ courses }) {
  const total = earnedCredits(courses);
  return (
    <Card>
      <Eyebrow>Past courses{total > 0 ? ` · ${creditsLabel(total)} earned` : ""}</Eyebrow>
      {groupByTerm(courses).map((group, g) => (
        <View key={group.term} testID="past-term" style={g > 0 && { marginTop: 14 }}>
          <Text style={styles.term}>
            {group.term}
            {group.credits > 0 ? ` · ${creditsLabel(group.credits)}` : ""}
          </Text>
          {group.courses.map((c, i) => (
            <View key={`${c.code}-${i}`}>
              {i > 0 && <View style={ui.divider} />}
              <Text style={styles.title}>
                {c.code} · {c.title}
              </Text>
              <Text style={styles.detail}>
                {[c.grade, creditsLabel(c.credits), c.status === "IN_PROGRESS" ? "In progress" : null, c.status === "TRANSFER" ? "Transfer" : null]
                  .filter(Boolean)
                  .join(" · ")}
              </Text>
            </View>
          ))}
        </View>
      ))}
      {courses.length === 0 && <Body muted>No past courses yet.</Body>}
    </Card>
  );
}

const styles = StyleSheet.create({
  term: { fontSize: 13, fontWeight: "700", color: colors.ink, marginBottom: 6 },
  title: { fontSize: 14.5, fontWeight: "600", color: colors.ink },
  detail: { fontSize: 12, color: colors.muted2, marginTop: 2 },
});
