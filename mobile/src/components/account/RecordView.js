import { useCallback } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { TicketCard } from "../ticket/TicketCard";
import { api } from "../../lib/api";
import { colons } from "../../lib/prose";
import { transcriptLine } from "../../lib/ticket";
import { useLoad } from "../../lib/useLoad";
import { Fact, SectionError, SectionLabel, SectionLoading } from "./AccountHeader";
import { colors, radius } from "../../theme";

/* the answers the onboarding profile step asks for, by the label the record shows them under */
const ANSWERS = [
  ["major", "Major / program"],
  ["expectedGraduation", "Expected graduation"],
  ["careerGoal", "Where you want to end up"],
];

/** The record's reads: the student (GET /students/{id}) must come; the answers and the saved
 *  courses are extras that may fail on their own. */
const loadRecord = (profileId) =>
  Promise.all([
    api.student(profileId),
    api.onboarding().catch(() => null),
    api
      .completedCourses()
      .then((courses) => (Array.isArray(courses) ? courses : []))
      .catch(() => []),
  ]).then(([student, answers, courses]) => ({ student, answers, courses }));

/**
 * Your record (S56): YOUR TICKET, the card the onboarding scan printed, with
 * only the student's own figures, Transcript and Path (no ticket number, no
 * cohort figures); the strongest path and why; Reprint your ticket, which runs
 * onboarding again; and YOUR ONBOARDING ANSWERS with Edit.
 */
export function RecordView({ session, character, onOnboarding }) {
  const profileId = session.profileId;
  const load = useCallback(() => loadRecord(profileId), [profileId]);
  const { data, error, reload } = useLoad(load);

  if (error && !data) return <SectionError onRetry={reload} />;
  if (!data) return <SectionLoading>Loading your record.</SectionLoading>;

  const { student, answers, courses } = data;
  const role = student.targetRole;
  const percent = student.matchPercent;
  const hasPath = Boolean(role) && typeof percent === "number";
  const line = transcriptLine(courses, student);

  return (
    <View style={{ gap: 20 }}>
      <View>
        <SectionLabel>YOUR TICKET</SectionLabel>
        <TicketCard
          name={session.displayName ?? student.name}
          program={answers?.major ?? student.major}
          classOf={answers?.expectedGraduation}
          character={character}
          rows={[
            { label: "Transcript", value: line || "No graded courses yet" },
            { label: "Path", value: hasPath ? `${role} · ${percent}%` : "Not chosen yet" },
          ]}
        />
      </View>

      {hasPath ? (
        <View>
          <Text style={styles.path}>{`Strongest path: ${role}, ${percent}%`}</Text>
          {student.matchBasis ? <Text style={styles.basis}>{colons(student.matchBasis)}</Text> : null}
        </View>
      ) : null}

      <View style={styles.reprintRow}>
        <Pressable accessibilityRole="button" accessibilityLabel="Reprint your ticket" onPress={onOnboarding} style={styles.reprint}>
          <Ionicons name="ticket-outline" size={18} color="#fff" />
          <Text style={styles.reprintText}>Reprint your ticket</Text>
        </Pressable>
        <Text style={styles.reprintNote}>Runs onboarding again: profile, transcript, scan.</Text>
      </View>

      <View>
        <SectionLabel
          right={
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Edit your onboarding answers"
              onPress={onOnboarding}
              hitSlop={8}
              style={styles.edit}
            >
              <Text style={styles.editText}>Edit</Text>
            </Pressable>
          }
        >
          YOUR ONBOARDING ANSWERS
        </SectionLabel>
        {answers ? (
          ANSWERS.map(([key, label]) => <Fact key={key} testID={`answer-${key}`} label={label} value={answers[key] || "Not answered"} />)
        ) : (
          <Text style={styles.basis}>No answers saved yet.</Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  path: { fontSize: 18, fontWeight: "700", color: colors.ink },
  basis: { marginTop: 4, fontSize: 14.5, lineHeight: 21, color: colors.muted },
  reprintRow: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 12 },
  reprint: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    minHeight: 44,
    paddingHorizontal: 18,
    borderRadius: radius,
    backgroundColor: colors.ink,
  },
  reprintText: { fontSize: 15, fontWeight: "600", color: "#fff" },
  reprintNote: { flexShrink: 1, flexBasis: 160, flexGrow: 1, fontSize: 13, lineHeight: 18, color: colors.muted },
  edit: { minHeight: 44, minWidth: 44, alignItems: "flex-end", justifyContent: "center" },
  editText: { fontSize: 15, fontWeight: "600", color: colors.burgundy },
});
