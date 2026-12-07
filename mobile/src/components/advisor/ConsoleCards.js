import { Pressable, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { Body, Button, Card, Eyebrow, Title, styles as ui } from "../ui";
import { colors } from "../../theme";
import { Countdown, Initials, Pill, text } from "./parts";
import { openStudent } from "./StudentLink";
import { condenseSchedule } from "../../lib/countdown";
import { useNow } from "../../lib/useNow";

/* The advisor console's cards, after frontend/src/components/advisor/: PreBriefHero,
   ConcernsCard, TopFirmCard, StrategiesCard, TodaySchedule and AlumniRadar. */

/* the dot beside each concern, by the tone the API gives it */
export const TONE_DOT = {
  rose: "#e11d48",
  amber: "#f59e0b",
  violet: "#7c3aed",
  sky: "#0ea5e9",
};

const HIGHLIGHT = "#fff8ea";

/** A plain text link, for the console's shortcuts. */
function TextLink({ title, label, onPress }) {
  return (
    <Pressable accessibilityRole="link" accessibilityLabel={label ?? title} onPress={onPress} hitSlop={8}>
      <Text style={styles.link}>{title}</Text>
    </Pressable>
  );
}

/** The auto-assembled pre-brief for the next student: match, adjacent paths and their record. */
export function PreBrief({ student, appointment }) {
  return (
    <Card>
      <Eyebrow>Pre-brief · {appointment ? appointment.time : "No appointment booked today"}</Eyebrow>
      <Title>{student.name}</Title>
      <Body muted>
        {student.year} · {student.major} · GPA {student.gpa}
      </Body>
      <View style={ui.divider} />
      <View style={ui.row}>
        <Text style={[styles.itemTitle, { flex: 1 }]}>{student.targetRole}</Text>
        <Text style={styles.match}>{student.matchPercent}% match</Text>
      </View>
      <Body muted style={{ marginTop: 6, fontSize: 13 }}>{student.matchBasis}</Body>
      {student.adjacentPaths?.length > 0 && (
        <>
          <Eyebrow style={{ marginTop: 14 }}>Adjacent paths</Eyebrow>
          {student.adjacentPaths.map((p) => (
            <View key={p.title} style={[ui.row, { paddingVertical: 3 }]}>
              <Text style={[styles.path, { flex: 1 }]}>{p.title}</Text>
              <Text style={styles.pathFit}>{p.fitPercent}%</Text>
            </View>
          ))}
        </>
      )}
      <Button
        title="See Student View"
        variant="secondary"
        onPress={() => openStudent(appointment?.studentId)}
        style={{ marginTop: 14 }}
      />
    </Card>
  );
}

/** What the student said they are worried about, each with its tone dot. */
export function Concerns({ firstName, concerns }) {
  return (
    <Card>
      <Eyebrow>{firstName} is concerned about</Eyebrow>
      {concerns.map((c) => (
        <View key={c.title} style={styles.concern}>
          <View testID={`tone-dot-${c.title}`} style={[styles.dot, { backgroundColor: TONE_DOT[c.tone] ?? colors.muted2 }]} />
          <Text style={[styles.concernText, { flex: 1 }]}>
            <Text style={styles.concernTitle}>{c.title}:</Text> {c.detail}
          </Text>
        </View>
      ))}
    </Card>
  );
}

/** A figure in a hairline box, for the top firm card. */
function Figure({ label, value, unit, note }) {
  return (
    <View style={styles.figure}>
      <Text style={styles.figureLabel}>{label}</Text>
      <Text style={styles.figureValue}>
        {value}
        {unit ? <Text style={styles.figureUnit}>{unit}</Text> : null}
        {note ? <Text style={styles.figureNote}> {note}</Text> : null}
      </Text>
    </View>
  );
}

/** The student's first-choice firm, with the website's placement and fit figures. */
export function TopFirm({ firstName, firm, matchPercent }) {
  return (
    <Card>
      <Eyebrow>{firstName}&apos;s top firm pick</Eyebrow>
      <View style={styles.firm}>
        <View style={styles.firmMark}>
          <Text style={styles.firmMarkText}>{firm.mark ?? firm.name.slice(0, 2).toUpperCase()}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.firmName}>{firm.name}</Text>
          <Text style={styles.firmRole}>IB Summer Analyst · NYC</Text>
        </View>
      </View>
      <View style={[ui.row, { marginTop: 8, gap: 8 }]}>
        <Figure label="Freeman placement" value="73" unit="%" />
        <Figure label={`${firstName}'s fit`} value={String(matchPercent)} unit="%" />
      </View>
      <View style={{ marginTop: 8, flexDirection: "row" }}>
        <Figure label="Hired from Tulane '24" value="5" note="in IBD role" />
      </View>
    </Card>
  );
}

/** The suggested plays for the session, each on its own small card. */
export function Strategies({ firstName, strategies }) {
  return (
    <Card style={styles.strategiesCard}>
      <Eyebrow>Strategies for {firstName}</Eyebrow>
      <View style={{ gap: 8 }}>
        {strategies.map((st) => (
          <View key={st.number} testID="strategy-card" style={styles.strategy}>
            <Text style={styles.strategyNumber}>{st.number}</Text>
            <Text style={[styles.strategyText, { flex: 1 }]}>{st.text}</Text>
          </View>
        ))}
      </View>
    </Card>
  );
}

const bookAppointment = () => router.push({ pathname: "/advisor/appointments", params: { book: "1" } });
const fullSchedule = () => router.push({ pathname: "/advisor/appointments", params: { book: "0" } });

/** The next session in full, outlined in brass, with its live countdown. */
function NextSlot({ a, start, now }) {
  return (
    <Pressable accessibilityRole="link" accessibilityLabel={`Open ${a.studentName}`} onPress={() => openStudent(a.studentId)}>
      {({ pressed }) => (
        <View testID="schedule-next" style={[styles.slot, styles.slotNext, pressed && { opacity: 0.8 }]}>
          <View style={ui.row}>
            <Initials>{a.initials}</Initials>
            <View style={{ flex: 1 }}>
              <Text style={styles.itemTitle}>{a.studentName}</Text>
              <Text style={text.sub}>
                {[a.major, a.year, a.gpa != null ? `GPA ${a.gpa}` : null].filter(Boolean).join(" · ")}
              </Text>
            </View>
            <Text style={styles.time}>{a.time}</Text>
          </View>
          <View style={[ui.row, { justifyContent: "space-between", marginTop: 6 }]}>
            <Text style={styles.nextLabel}>Next up</Text>
            <Countdown start={start} now={now} testID="schedule-next-countdown" />
          </View>
          {a.track ? <Text style={styles.track}>Track: {a.track}</Text> : null}
          {a.tags?.length > 0 && (
            <View style={styles.tags}>
              {a.tags.map((t) => (
                <Pill key={t}>{t}</Pill>
              ))}
            </View>
          )}
        </View>
      )}
    </Pressable>
  );
}

/** A later session on one line: initials, name, time and countdown. */
function CompactSlot({ a, start, now }) {
  return (
    <Pressable accessibilityRole="link" accessibilityLabel={`Open ${a.studentName}`} onPress={() => openStudent(a.studentId)}>
      {({ pressed }) => (
        <View testID="schedule-row" style={[styles.compact, pressed && { opacity: 0.8 }]}>
          <Initials small>{a.initials}</Initials>
          <Text style={[styles.compactName, { flex: 1 }]} numberOfLines={1}>
            {a.studentName}
          </Text>
          <Text style={styles.compactTime}>{a.time}</Text>
          <Countdown start={start} now={now} style={styles.compactCountdown} />
        </View>
      )}
    </Pressable>
  );
}

/** Today's appointments, condensed: the next in full, a few more on one line each, the rest on the Appointments page. */
export function TodaySchedule({ schedule, nextStudentId }) {
  const now = new Date(useNow());
  const { next, rows, more } = condenseSchedule(schedule, nextStudentId, now);
  return (
    <Card>
      <View style={[ui.row, { justifyContent: "space-between", marginBottom: 6 }]}>
        <Eyebrow style={{ marginBottom: 0 }}>Today&apos;s schedule</Eyebrow>
        <TextLink title="View full schedule" onPress={fullSchedule} />
      </View>
      <Button title="New appointment" onPress={bookAppointment} style={styles.small} />
      {schedule.length === 0 && <Body muted style={{ marginTop: 10 }}>No appointments booked for today.</Body>}
      {schedule.length > 0 && !next && <Body muted style={{ marginTop: 10 }}>Today&apos;s appointments are all done.</Body>}
      {next && (
        <View style={{ marginTop: 10 }}>
          <NextSlot a={next.a} start={next.start} now={now} />
          {rows.map((r, i) => (
            <View key={r.a.id}>
              {i > 0 && <View style={styles.rowDivider} />}
              <CompactSlot a={r.a} start={r.start} now={now} />
            </View>
          ))}
          {more > 0 && (
            <Pressable
              accessibilityRole="link"
              accessibilityLabel={`See ${more} more on the full schedule`}
              onPress={fullSchedule}
              hitSlop={8}
              style={styles.more}
            >
              <Text style={styles.moreText}>+{more} more</Text>
            </Pressable>
          )}
        </View>
      )}
    </Card>
  );
}

const openAlumni = () => router.push("/advisor-records/alumni");

/** Recent alumni role changes matched against open student tracks. */
export function AlumniRadar({ rows }) {
  return (
    <Card>
      <View style={[ui.row, { justifyContent: "space-between" }]}>
        <Eyebrow style={{ marginBottom: 0 }}>Alumni radar</Eyebrow>
        <TextLink title="View all" label="View all alumni" onPress={openAlumni} />
      </View>
      <Body muted style={{ fontSize: 12.5, marginTop: 4 }}>Recent role announcements matching open student tracks</Body>
      {rows.map((r) => (
        <View key={r.name} style={[ui.row, { paddingVertical: 8, alignItems: "flex-start" }]}>
          <Initials>{r.initials}</Initials>
          <View style={{ flex: 1 }}>
            <Text style={styles.itemTitle}>{r.name}</Text>
            {r.school ? <Text style={text.meta}>{r.school}</Text> : null}
            <Body muted style={{ fontSize: 13 }}>
              {r.newRole} · {r.city}
            </Body>
            <View style={[ui.row, { gap: 6, marginTop: 2 }]}>
              {r.matches > 0 && <View style={[styles.dot, { backgroundColor: colors.green, marginTop: 0 }]} />}
              <Text style={styles.meta}>{r.matchLabel}</Text>
            </View>
          </View>
          {r.matches > 0 && <TextLink title="Draft intro" label={`Draft intro to ${r.name}`} onPress={openAlumni} />}
        </View>
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  itemTitle: { fontSize: 14.5, fontWeight: "600", color: colors.ink },
  match: { fontSize: 14, fontWeight: "700", color: colors.green },
  time: { fontSize: 13, fontWeight: "600", color: colors.burgundy },
  meta: { fontSize: 11.5, color: colors.muted2 },
  link: { fontSize: 13, fontWeight: "600", color: colors.ink },
  path: { fontSize: 13.5, color: colors.ink2 },
  pathFit: { fontSize: 13.5, fontWeight: "700", color: colors.ink },
  concern: { flexDirection: "row", gap: 8, paddingVertical: 4 },
  dot: { width: 7, height: 7, borderRadius: 4, marginTop: 6 },
  concernText: { fontSize: 13, color: colors.muted, lineHeight: 18 },
  concernTitle: { fontWeight: "600", color: colors.ink },
  firm: { flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: colors.ink, borderRadius: 8, padding: 12 },
  firmMark: { width: 34, height: 34, borderRadius: 6, backgroundColor: "rgba(255,255,255,0.12)", alignItems: "center", justifyContent: "center" },
  firmMarkText: { fontSize: 11, fontWeight: "700", color: "#fff" },
  firmName: { fontSize: 14, fontWeight: "600", color: "#fff" },
  firmRole: { fontSize: 11.5, color: "rgba(255,255,255,0.55)" },
  figure: { flex: 1, borderWidth: 1, borderColor: colors.hairline, borderRadius: 8, padding: 10 },
  figureLabel: { fontSize: 10, fontWeight: "500", letterSpacing: 0.5, color: colors.muted2, textTransform: "uppercase" },
  figureValue: { fontSize: 20, fontWeight: "600", color: colors.ink, marginTop: 2 },
  figureUnit: { fontSize: 12, color: colors.muted2 },
  figureNote: { fontSize: 12, fontWeight: "400", color: colors.muted },
  strategiesCard: { backgroundColor: HIGHLIGHT, borderColor: "rgba(184,147,90,0.35)" },
  strategy: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderWidth: 1,
    borderColor: "rgba(184,147,90,0.25)",
    borderRadius: 8,
    backgroundColor: colors.surface,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  strategyNumber: {
    fontSize: 10.5,
    fontWeight: "600",
    color: colors.muted,
    backgroundColor: colors.hairline,
    borderRadius: 4,
    paddingHorizontal: 5,
    paddingVertical: 2,
    overflow: "hidden",
  },
  strategyText: { fontSize: 13.5, fontWeight: "500", color: colors.ink },
  small: { minHeight: 36, paddingVertical: 6, paddingHorizontal: 14, alignSelf: "flex-start" },
  slot: { borderWidth: 1, borderColor: colors.hairline, borderRadius: 10, padding: 12, backgroundColor: colors.surface },
  slotNext: { borderColor: colors.brass, backgroundColor: HIGHLIGHT },
  nextLabel: { fontSize: 11, fontWeight: "600", color: colors.brass, letterSpacing: 0.5, textTransform: "uppercase" },
  compact: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 9, paddingHorizontal: 4 },
  compactName: { fontSize: 13.5, fontWeight: "600", color: colors.ink },
  compactTime: { fontSize: 12.5, fontWeight: "600", color: colors.burgundy },
  compactCountdown: { minWidth: 76, textAlign: "right" },
  rowDivider: { height: 1, backgroundColor: colors.hairline },
  more: { paddingTop: 8, paddingHorizontal: 4, alignSelf: "flex-start" },
  moreText: { fontSize: 13, fontWeight: "600", color: colors.ink },
  track: { fontSize: 12.5, color: colors.ink2, marginTop: 6 },
  tags: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 6 },
});
