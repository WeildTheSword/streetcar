import { Pressable, StyleSheet, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { formatDateTime } from "../advisor/format";
import { termGpa } from "../audit/termGroups";
import { Pill } from "./CourseRow";
import { TitledCard } from "./ScheduleView";
import { earnedCredits } from "../../lib/pastCourses";
import { profileCodes, updatePastCoursesHref } from "../../lib/terms";
import { colors } from "../../theme";

/* "CMPS 1500", "cmps-1500" and "CMPS1500" are the same course */
const normalize = (code) => (code ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");

/** Whether the profile lists every course taken this term (in progress is not taken yet). */
function profileCheck(term, courses, profile) {
  if (!profile) return "No academic profile submitted yet. Submit one to check this term against it.";
  const listed = new Set(profileCodes(profile).map(normalize));
  const missing = courses
    .filter((course) => course.status !== "IN_PROGRESS" && !listed.has(normalize(course.code)))
    .map((course) => course.code);
  const when = formatDateTime(profile.createdAt);
  const from = when ? `From your profile submitted ${when}.` : "From your latest profile.";
  return missing.length === 0 ? `${from} ${term.name} matches.` : `${from} Not on it yet: ${missing.join(", ")}.`;
}

/** A big figure over its label: the term's credits or GPA. */
function Figure({ testID, value, label }) {
  return (
    <View testID={testID}>
      <Text style={styles.figure}>{value}</Text>
      <Text style={styles.figureLabel}>{label}</Text>
    </View>
  );
}

/**
 * A past term on My schedule (S35, S36), as the web's PastTermView: what the
 * record says was taken, with grades, credits and the term's GPA, read only.
 * The record has no meeting times, so there is no week grid (Decision 6).
 * Update past courses goes back to the transcript step; the second card
 * checks the term against the latest academic profile.
 */
export function PastTermView({ term, courses, profile, profileLoaded }) {
  const gpa = termGpa(courses);
  return (
    <View style={{ gap: 12 }}>
      <TitledCard title={`Taken · ${term.name}`} meta={`${courses.length} ${courses.length === 1 ? "course" : "courses"}`}>
        <Text style={styles.muted}>Class times are not on file for past terms.</Text>
        {courses.length === 0 ? (
          <Text style={[styles.muted, { marginTop: 8 }]}>{`No courses on file for ${term.name}.`}</Text>
        ) : (
          <>
            {courses.map((course, at) => (
              <View key={`${course.code}-${at}`} testID="past-course" style={[styles.row, at > 0 && styles.rule]}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.title}>{`${course.code} · ${course.title}`}</Text>
                  {course.status === "IN_PROGRESS" || course.status === "TRANSFER" || course.inCatalogue === false ? (
                    <View style={styles.pills}>
                      {course.status === "IN_PROGRESS" ? <Pill tone="sky">In progress</Pill> : null}
                      {course.status === "TRANSFER" ? <Pill tone="amber">Transfer</Pill> : null}
                      {course.inCatalogue === false ? <Pill tone="grey">Not in the catalogue</Pill> : null}
                    </View>
                  ) : null}
                </View>
                <Text style={styles.credits}>{`${course.credits} cr`}</Text>
                <Text style={styles.grade}>{course.grade ?? ""}</Text>
              </View>
            ))}
            <View style={styles.figures}>
              <Figure testID="term-credits" value={String(earnedCredits(courses))} label="credits" />
              {gpa !== null ? <Figure testID="term-gpa" value={gpa.toFixed(2)} label="term GPA" /> : null}
            </View>
          </>
        )}
        <Text style={styles.foot}>From your transcript. Nothing to add or heart here: you have taken this term.</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Update past courses"
          onPress={() => router.push(updatePastCoursesHref(term.code))}
          style={styles.update}
        >
          <Ionicons name="share-outline" size={18} color={colors.ink} />
          <Text style={styles.updateText}>Update past courses</Text>
        </Pressable>
      </TitledCard>

      <TitledCard title="Checked against your academic profile">
        <Text style={styles.check}>{profileLoaded ? profileCheck(term, courses, profile) : "Loading your profile…"}</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Open academic profile"
          onPress={() => router.push("/account?view=academic")}
          style={styles.link}
        >
          <Text style={styles.linkText}>Open academic profile</Text>
        </Pressable>
      </TitledCard>
    </View>
  );
}

const styles = StyleSheet.create({
  muted: { fontSize: 13, color: colors.muted },
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10 },
  rule: { borderTopWidth: 1, borderTopColor: colors.hairline },
  title: { fontSize: 15, fontWeight: "700", color: colors.ink },
  pills: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 4 },
  credits: { width: 44, textAlign: "right", fontSize: 14, color: colors.muted, fontVariant: ["tabular-nums"] },
  grade: { width: 32, textAlign: "right", fontSize: 17, fontWeight: "800", color: colors.ink },
  figures: { flexDirection: "row", gap: 32, marginTop: 12 },
  figure: { fontSize: 36, lineHeight: 38, fontWeight: "900", letterSpacing: -1, color: colors.ink, fontVariant: ["tabular-nums"] },
  figureLabel: { fontSize: 13, color: colors.muted, marginTop: 2 },
  foot: { fontSize: 13, color: colors.muted, marginTop: 14, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.hairline },
  update: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginTop: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.hairlineStrong,
    backgroundColor: colors.surface,
  },
  updateText: { fontSize: 16, fontWeight: "600", color: colors.ink },
  check: { fontSize: 14, lineHeight: 20, color: colors.muted },
  link: { minHeight: 44, justifyContent: "center", alignSelf: "flex-start" },
  linkText: { fontSize: 15, fontWeight: "700", color: colors.burgundy },
});
