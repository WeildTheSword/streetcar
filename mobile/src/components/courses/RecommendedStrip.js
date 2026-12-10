import { useCallback } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { TourTarget } from "../dawn/targets";
import { FitMeter } from "../student/FitMeter";
import { HeartButton } from "../HeartButton";
import { api } from "../../lib/api";
import { useLoad } from "../../lib/useLoad";
import { colors } from "../../theme";

const CARD_WIDTH = 236;

/** A recommended course as the schedule saves it. */
const asEntry = (course) => ({
  code: course.code,
  title: course.title,
  credits: course.credits ?? null,
  instructor: course.instructor ?? null,
  meeting: course.meeting ?? null,
  section: course.section ?? null,
  crn: course.crn ?? null,
  rating: course.rating ?? null,
});

/**
 * Recommended for you (S30), as the web's RecommendedStrip: the courses the
 * student's record ranks by fit to their target role, best first, each card
 * with its fit bars, why it is there, its meeting and a heart for the
 * schedule. It scrolls sideways, about a card and a half on screen. Dawn's
 * tour points at it (`TourTarget name="recommended"`).
 */
export function RecommendedStrip({ profileId, term, isSaved, onToggle }) {
  const load = useCallback(() => api.student(profileId), [profileId]);
  const { data: student, error } = useLoad(load);
  const courses = student?.courses ?? [];
  const loading = !student && !error;
  const title = `Recommended for you · ${term.name}`;
  const saved = courses.filter((course) => isSaved(course.crn ?? course.code)).length;

  return (
    <TourTarget name="recommended">
      <View accessibilityLabel={title} style={styles.box}>
        <View style={styles.head}>
          <Text style={styles.title}>{title}</Text>
          {saved > 0 ? <Text style={styles.saved}>{`${saved} already saved`}</Text> : null}
        </View>
        {loading ? (
          <Text style={styles.muted}>Loading recommendations…</Text>
        ) : courses.length === 0 ? (
          <Text style={styles.muted}>No course recommendations yet.</Text>
        ) : (
          <ScrollView
            testID="recommended-strip"
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.cards}
          >
            {courses.map((course) => (
              <View key={course.crn ?? course.code} style={styles.card}>
                <View style={styles.cardHead}>
                  <Text style={styles.code}>{course.code}</Text>
                  <FitMeter fit={course.fit} />
                </View>
                <Text style={styles.courseTitle}>{course.title}</Text>
                {course.why ? (
                  <Text numberOfLines={3} style={styles.why}>
                    {course.why}
                  </Text>
                ) : null}
                <View style={styles.cardFoot}>
                  <Text style={styles.meeting}>{course.meeting}</Text>
                  <HeartButton
                    on={isSaved(course.crn ?? course.code)}
                    onPress={() => onToggle(asEntry(course))}
                    label={`Save ${course.code} to your schedule`}
                  />
                </View>
              </View>
            ))}
          </ScrollView>
        )}
      </View>
    </TourTarget>
  );
}

const styles = StyleSheet.create({
  box: {
    borderWidth: 1,
    borderColor: "#f3dfa6",
    backgroundColor: "#fdf6e3",
    borderRadius: 14,
    paddingVertical: 14,
  },
  head: { flexDirection: "row", alignItems: "flex-start", gap: 12, paddingHorizontal: 14, marginBottom: 10 },
  title: {
    flex: 1,
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1.4,
    textTransform: "uppercase",
    color: "#7a5b00",
  },
  saved: { fontSize: 13, color: colors.muted },
  muted: { fontSize: 13, color: colors.muted, paddingHorizontal: 14 },
  cards: { gap: 10, paddingHorizontal: 14 },
  card: {
    width: CARD_WIDTH,
    borderWidth: 1,
    borderColor: colors.hairline,
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: 12,
  },
  cardHead: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 8 },
  code: { fontSize: 14, fontWeight: "700", color: colors.ink, fontVariant: ["tabular-nums"] },
  courseTitle: { fontSize: 14, fontWeight: "700", color: colors.ink, marginTop: 2 },
  why: { fontSize: 13, lineHeight: 18, color: colors.muted, marginTop: 4 },
  cardFoot: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8, marginTop: "auto", paddingTop: 10 },
  meeting: { flex: 1, fontSize: 12, color: colors.muted2 },
});
