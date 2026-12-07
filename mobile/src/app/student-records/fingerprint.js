import { useCallback } from "react";
import { StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { Body, Button, Card, Eyebrow, Loadable, Screen, styles as ui } from "../../components/ui";
import { StudentPageHeader } from "../../components/student/StudentPage";
import { FitMeter } from "../../components/student/FitMeter";
import { api } from "../../lib/api";
import { colons } from "../../lib/prose";
import { creditsLabel } from "../../lib/pastCourses";
import { formatGpa, transcriptByTerm } from "../../lib/transcript";
import { useLoad } from "../../lib/useLoad";
import { useSession } from "../../lib/session";
import { colors } from "../../theme";

/** One figure from the fingerprint, as the website's StatTile. */
function StatTile({ label, value, hint }) {
  return (
    <View testID="stat-tile" style={styles.tile}>
      <Text style={styles.tileLabel}>{label}</Text>
      <Text style={styles.tileValue} numberOfLines={2}>
        {value}
      </Text>
      {hint ? (
        <Text style={styles.tileHint} numberOfLines={1}>
          {hint}
        </Text>
      ) : null}
    </View>
  );
}

/** A card's heading with its count on the right, as the website's Panel title and meta. */
function Heading({ title, meta }) {
  return (
    <View style={[ui.row, { marginBottom: 6 }]}>
      <Eyebrow style={{ flex: 1, marginBottom: 0 }}>{title}</Eyebrow>
      {meta ? <Text style={styles.meta}>{meta}</Text> : null}
    </View>
  );
}

/** An adjacent path and how well it fits, as a bar out of 100. */
function PathBar({ title, percent }) {
  return (
    <View testID="adjacent-path" accessible accessibilityLabel={`${title}, ${percent}% fit`} style={{ marginTop: 8 }}>
      <View style={ui.row}>
        <Text style={[styles.name, { flex: 1 }]}>{title}</Text>
        <Text style={styles.figure}>{percent}%</Text>
      </View>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${Math.max(0, Math.min(100, percent))}%` }]} />
      </View>
    </View>
  );
}

/** A bold rule and a row of figures ("12 credits · GPA 4.00", the GPA left out when nothing is graded)
 *  that opens a term, or closes the table with the cumulative figures. */
function TermHeader({ title, credits, gpa, testID }) {
  const figures = [creditsLabel(credits), gpa === null ? null : `GPA ${formatGpa(gpa)}`].filter(Boolean);
  return (
    <View testID={testID} accessible accessibilityLabel={[title, ...figures].join(", ")} style={styles.termHead}>
      <Text style={[styles.termName, { flex: 1 }]}>{title}</Text>
      <Text style={styles.termFigures}>{figures.join(" · ")}</Text>
    </View>
  );
}

/** The transcript by term, oldest first: each term opens with a bold rule, its credits and its GPA,
 *  then its courses; the cumulative credits and GPA close it. */
function TranscriptTable({ transcript }) {
  const { terms, credits, gpa } = transcriptByTerm(transcript);
  return (
    <>
      <View style={[styles.tr, styles.th]}>
        <Text style={[styles.thText, styles.course]}>Course</Text>
        <Text style={[styles.thText, styles.credits]}>Credits</Text>
        <Text style={[styles.thText, styles.grade]}>Grade</Text>
      </View>
      {terms.map((t) => (
        <View key={t.term} testID="transcript-term-section">
          <TermHeader testID="transcript-term" title={t.term} credits={t.credits} gpa={t.gpa} />
          {t.courses.map((row, i) => (
            <View
              key={`${row.term}-${row.code}`}
              testID="transcript-row"
              accessible
              accessibilityLabel={`${row.code} ${row.title}, ${row.credits} credits, grade ${row.grade || "none"}`}
              style={[styles.tr, i < t.courses.length - 1 && styles.trLine]}
            >
              <Text style={[styles.cell, styles.course]}>
                <Text style={{ fontWeight: "600" }}>{row.code}</Text> {row.title}
              </Text>
              <Text style={[styles.cell, styles.credits]}>{row.credits}</Text>
              <Text style={[styles.cell, styles.grade, { fontWeight: "600" }]}>{row.grade}</Text>
            </View>
          ))}
        </View>
      ))}
      <TermHeader testID="transcript-cumulative" title="Cumulative" credits={credits} gpa={gpa} />
    </>
  );
}

/** Fingerprint: the career fingerprint Streetcar built from the student's record,
 *  as the website's StudentFingerprintPage, and a way to take it again. */
export default function StudentFingerprint() {
  const { session } = useSession();
  const load = useCallback(() => api.student(session.profileId), [session.profileId]);
  const { data, error, loading, reload } = useLoad(load);

  return (
    <Screen refreshing={loading && !!data} onRefresh={reload}>
      <StudentPageHeader title="Fingerprint" lede="The career fingerprint Streetcar built from your record." />
      <Button title="Retake fingerprint" variant="secondary" onPress={() => router.push("/onboarding")} />
      <Loadable loading={loading} error={error} data={data} onRetry={reload}>
        {(student) => {
          const adjacent = student.adjacentPaths ?? [];
          const courses = student.courses ?? [];
          const transcript = student.transcript ?? [];
          return (
            <>
              <View style={styles.tiles}>
                <StatTile label="Major" value={student.major} />
                <StatTile label="Year" value={student.year} />
                <StatTile label="GPA" value={formatGpa(student.gpa)} />
                <StatTile label="Match" value={`${student.matchPercent}%`} hint={student.targetRole} />
              </View>

              <Card>
                <Heading title="Target role" meta={student.targetRole} />
                <Body style={{ fontSize: 13.5 }}>{colons(student.matchBasis)}</Body>
              </Card>

              <Card>
                <Heading title="Adjacent paths" meta={`${adjacent.length} paths`} />
                {adjacent.length === 0 ? (
                  <Body muted style={{ fontSize: 13 }}>No adjacent paths yet.</Body>
                ) : (
                  adjacent.map((p) => <PathBar key={p.title} title={p.title} percent={p.fitPercent} />)
                )}
              </Card>

              <Card>
                <Heading title="Recommended courses" meta={`${courses.length} courses`} />
                {courses.length === 0 ? (
                  <Body muted style={{ fontSize: 13 }}>No course recommendations yet.</Body>
                ) : (
                  courses.map((c, i) => (
                    <View key={c.code} testID="fingerprint-course">
                      {i > 0 && <View style={ui.divider} />}
                      <View style={ui.row}>
                        <Text style={[styles.name, { flex: 1 }]}>
                          {c.code}: {c.title}
                        </Text>
                        {c.fit ? <FitMeter fit={c.fit} /> : null}
                      </View>
                      {c.why ? <Text style={styles.why}>{colons(c.why)}</Text> : null}
                    </View>
                  ))
                )}
              </Card>

              <Card>
                <Heading title="Transcript" meta={`${transcript.length} courses`} />
                {transcript.length === 0 ? (
                  <Body muted style={{ fontSize: 13 }}>No transcript on file.</Body>
                ) : (
                  <TranscriptTable transcript={transcript} />
                )}
              </Card>
            </>
          );
        }}
      </Loadable>
    </Screen>
  );
}

const styles = StyleSheet.create({
  tiles: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  tile: {
    flexBasis: "47%",
    flexGrow: 1,
    backgroundColor: colors.surface,
    borderColor: colors.hairline,
    borderWidth: 1,
    borderRadius: 10,
    padding: 14,
  },
  tileLabel: { fontSize: 11, fontWeight: "600", letterSpacing: 1.2, textTransform: "uppercase", color: colors.muted2 },
  tileValue: { marginTop: 6, fontSize: 19, fontWeight: "700", color: colors.ink, fontVariant: ["tabular-nums"] },
  tileHint: { marginTop: 2, fontSize: 11.5, color: colors.muted },
  meta: { fontSize: 11.5, color: colors.muted2 },
  name: { fontSize: 13.5, fontWeight: "600", color: colors.ink },
  figure: { fontSize: 12.5, fontWeight: "600", color: colors.ink2, fontVariant: ["tabular-nums"] },
  track: { height: 6, borderRadius: 3, backgroundColor: "#eeede9", overflow: "hidden", marginTop: 5 },
  fill: { height: "100%", borderRadius: 3, backgroundColor: colors.ink },
  why: { marginTop: 4, fontSize: 12, lineHeight: 17, color: colors.muted },
  tr: { flexDirection: "row", alignItems: "flex-start", gap: 8, paddingVertical: 8 },
  trLine: { borderBottomWidth: 1, borderBottomColor: colors.hairline },
  th: { paddingTop: 0, borderBottomWidth: 1, borderBottomColor: colors.hairline },
  thText: { fontSize: 10.5, fontWeight: "600", letterSpacing: 0.8, textTransform: "uppercase", color: colors.muted2 },
  cell: { fontSize: 12.5, color: colors.ink },
  termHead: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 8,
    marginTop: 10,
    paddingTop: 8,
    paddingBottom: 4,
    borderTopWidth: 2,
    borderTopColor: colors.ink,
  },
  termName: { fontSize: 13.5, fontWeight: "700", color: colors.ink },
  termFigures: { fontSize: 12, fontWeight: "600", color: colors.ink2, fontVariant: ["tabular-nums"] },
  course: { flex: 1 },
  credits: { width: 58, textAlign: "right", fontVariant: ["tabular-nums"] },
  grade: { width: 42, textAlign: "right" },
});
