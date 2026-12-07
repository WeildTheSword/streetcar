import { useCallback } from "react";
import { StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { Body, Button, Card, Eyebrow, Loadable, Screen, styles as ui } from "../../components/ui";
import { StudentPageHeader } from "../../components/student/StudentPage";
import { FitMeter } from "../../components/student/FitMeter";
import { api } from "../../lib/api";
import { colons } from "../../lib/prose";
import { formatGpa, formatHours, hoursLabel, noteLines, transcriptByTerm } from "../../lib/transcript";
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

/** A This term or Cumulative row: the earned hours and the GPA, with the quality hours and points beneath. */
function TotalsRow({ label, figures, testID }) {
  const gpa = figures.gpa === null ? "No GPA" : `GPA ${formatGpa(figures.gpa, 3)}`;
  const hours = `${formatHours(figures.ehrs)} hours`;
  const quality = `${formatHours(figures.qhrs)} quality hours · ${formatHours(figures.qpts)} quality points`;
  return (
    <View testID={testID} accessible accessibilityLabel={`${label}: ${hours} earned, ${gpa}, ${quality}`} style={styles.totalsRow}>
      <View style={ui.row}>
        <Text style={[styles.totalsLabel, { flex: 1 }]}>{label}</Text>
        <Text style={styles.totalsFigure}>{hours}</Text>
        <Text style={[styles.totalsFigure, styles.totalsGpa]}>{gpa}</Text>
      </View>
      <Text style={styles.totalsQuality}>{quality}</Text>
    </View>
  );
}

/** One course: its code and title, its grade (blank in progress) and its hours, in parentheses when attempted only. */
function CourseRow({ line, last }) {
  const grade = line.grade ? `grade ${line.grade}` : "in progress";
  const hours = `${formatHours(line.hours)} hours${line.attemptedOnly ? " attempted" : ""}`;
  return (
    <View
      testID="transcript-row"
      accessible
      accessibilityLabel={`${line.code} ${line.title}, ${grade}, ${hours}`}
      style={[styles.tr, !last && styles.trLine]}
    >
      <Text style={[styles.cell, styles.course]}>
        <Text style={{ fontWeight: "600" }}>{line.code}</Text> {line.title}
      </Text>
      <Text style={[styles.cell, styles.grade, { fontWeight: "600" }]}>{line.grade}</Text>
      <Text style={[styles.cell, styles.hours, line.attemptedOnly && styles.attempted]}>{hoursLabel(line)}</Text>
    </View>
  );
}

/** A term as the registrar sets it out, made friendlier: a bold rule and the term's name (with a
 *  Dean's List or In progress badge), its program and transfer notes, its courses, and a footer with
 *  This term (when it is finished) and Cumulative. */
function TermSection({ t }) {
  const notes = noteLines(t.notes);
  const badges = [t.notes.deansList && "Dean's List", t.inProgress && "In progress"].filter(Boolean);
  return (
    <View testID="transcript-term-section">
      <View testID="transcript-term" accessible accessibilityLabel={[t.term, ...badges].join(", ")} style={styles.termHead}>
        <Text style={[styles.termName, { flex: 1 }]}>{t.term}</Text>
        {t.notes.deansList ? (
          <Text testID="deans-list" style={styles.badge}>
            Dean&apos;s List
          </Text>
        ) : null}
        {t.inProgress ? <Text style={[styles.badge, styles.badgeQuiet]}>In progress</Text> : null}
      </View>
      {notes.map((line) => (
        <Text key={line} testID="transcript-note" style={styles.note}>
          {line}
        </Text>
      ))}
      {t.courses.map((line, i) => (
        <CourseRow key={`${t.term}-${line.code}-${i}`} line={line} last={i === t.courses.length - 1} />
      ))}
      <View style={styles.totals}>
        {t.thisTerm ? <TotalsRow testID="transcript-this-term" label="This term" figures={t.thisTerm} /> : null}
        <TotalsRow testID="transcript-cumulative" label="Cumulative" figures={t.cumulative} />
      </View>
    </View>
  );
}

/** The transcript by term, oldest first, in the structure of Tulane's unofficial transcript. */
function TranscriptTable({ transcript, terms: notes }) {
  const { terms } = transcriptByTerm(transcript, notes);
  return (
    <>
      <View style={[styles.tr, styles.th]}>
        <Text style={[styles.thText, styles.course]}>Course</Text>
        <Text style={[styles.thText, styles.grade]}>Grade</Text>
        <Text style={[styles.thText, styles.hours]}>Hours</Text>
      </View>
      {terms.map((t) => (
        <TermSection key={t.term} t={t} />
      ))}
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
                  <TranscriptTable transcript={transcript} terms={student.transcriptTerms ?? []} />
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
    alignItems: "center",
    gap: 8,
    marginTop: 14,
    paddingTop: 8,
    paddingBottom: 4,
    borderTopWidth: 2,
    borderTopColor: colors.ink,
  },
  termName: { fontSize: 13.5, fontWeight: "700", color: colors.ink },
  badge: {
    overflow: "hidden",
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    backgroundColor: "#f6efdc",
    fontSize: 11,
    fontWeight: "600",
    color: colors.brass,
  },
  badgeQuiet: { backgroundColor: colors.sidebar, color: colors.muted },
  note: { fontSize: 12, lineHeight: 17, color: colors.muted, marginBottom: 2 },
  totals: { marginTop: 2, paddingTop: 6, borderTopWidth: 1, borderTopColor: colors.hairlineStrong, gap: 6 },
  totalsRow: { gap: 1 },
  totalsLabel: { fontSize: 12, fontWeight: "600", color: colors.ink2 },
  totalsFigure: { fontSize: 12, fontWeight: "600", color: colors.ink2, fontVariant: ["tabular-nums"] },
  totalsGpa: { minWidth: 72, textAlign: "right", color: colors.ink },
  totalsQuality: { fontSize: 11, color: colors.muted2, fontVariant: ["tabular-nums"] },
  course: { flex: 1 },
  grade: { width: 40, textAlign: "center" },
  hours: { width: 52, textAlign: "right", fontVariant: ["tabular-nums"] },
  attempted: { color: colors.muted },
});
