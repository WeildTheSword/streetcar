import { useCallback, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router, useLocalSearchParams } from "expo-router";
import { AlumniIcon } from "../character/AlumniIcon";
import { Portrait } from "../character/Portrait";
import { StartHuddleButton } from "../huddle/StartHuddleButton";
import { TicketCard, classLine } from "../ticket/TicketCard";
import { Card, ErrorText, Loadable, Screen } from "../ui";
import { BookSessionSheet } from "./BookSessionSheet";
import { Pill } from "./parts";
import { formatDate, formatDateTime } from "./format";
import { applicationStatus } from "./status";
import { api } from "../../lib/api";
import { useChat } from "../../lib/useChat";
import { useLoad } from "../../lib/useLoad";
import { useNow } from "../../lib/useNow";
import { colors, type } from "../../theme";

/* ══ The student record ═════════════════════════════════
   One student as the advisor sees them (A24 to A28), after the web's
   StudentRecord: the Roster back button, their name with the next milestone,
   Message, Start huddle and Open resume, the header card with the goal from
   their latest profile and the next session, their ticket from their own
   records, then on their mind, profiles, applications, the resume read from
   their PDF, who they are talking to and their sessions, with Book a session. */

const plural = (count, one, many) => `${count} ${count === 1 ? one : many}`;
const byStart = (a, b) => new Date(a.startsAt) - new Date(b.startsAt);

/** The soonest session not yet finished and not yet past, or null. */
function nextSession(appointments, now) {
  return appointments.filter((a) => !a.endedAt && new Date(a.startsAt) >= now).sort(byStart)[0] ?? null;
}

/** The caps line under the name: an interview under way, else an offer, else the next session. */
function milestoneLine(applications, next) {
  const interview = applications.find((a) => a.status === "interview");
  if (interview) return `INTERVIEWING AT ${interview.company.toUpperCase()}.`;
  const offer = applications.find((a) => a.status === "offer");
  if (offer) return `OFFER FROM ${offer.company.toUpperCase()}.`;
  if (next) return `NEXT SESSION ${formatDateTime(next.startsAt).toUpperCase()}.`;
  return "NO SESSION BOOKED YET.";
}

/** "‹ Roster": back to the list it came from, or to the roster when opened straight onto the record. */
function BackToRoster() {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Back to Roster"
      hitSlop={8}
      onPress={() => (router.canGoBack() ? router.back() : router.replace("/advisor/students"))}
      style={styles.back}
    >
      <Ionicons name="chevron-back" size={22} color={colors.burgundy} />
      <Text style={styles.backText}>Roster</Text>
    </Pressable>
  );
}

/** "Message": opens the conversation with the student and goes to it. */
function MessageStudent({ studentId }) {
  const { openChat } = useChat();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  async function open() {
    setBusy(true);
    setError(null);
    try {
      const chat = await openChat({ studentId: Number(studentId) });
      router.push(`/messages/${chat.id}`);
    } catch {
      setError("Could not open the chat.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={styles.grow}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Message"
        accessibilityState={{ disabled: busy }}
        disabled={busy}
        onPress={() => void open()}
        style={[styles.outline, busy && styles.busy]}
      >
        <Ionicons name="chatbox-outline" size={18} color={colors.ink} />
        <Text style={styles.outlineText}>Message</Text>
      </Pressable>
      <ErrorText>{error}</ErrorText>
    </View>
  );
}

/** The dark Open resume button, to the full resume read from their PDF. */
function OpenResume({ studentId, icon = "document-text-outline" }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Open resume"
      onPress={() => router.push(`/resumes/${studentId}`)}
      style={styles.dark}
    >
      <Ionicons name={icon} size={18} color="#fff" />
      <Text style={styles.darkText}>Open resume</Text>
    </Pressable>
  );
}

/** The top: the name in heavy caps with the milestone line, then the record's actions. */
function RecordHero({ student, milestone }) {
  return (
    <View testID="record-hero" style={styles.hero}>
      <Text accessibilityRole="header" numberOfLines={3} adjustsFontSizeToFit minimumFontScale={0.5} style={type.hero}>
        {`${student.name.toUpperCase()}.`}
      </Text>
      <Text style={type.heroSub}>{milestone}</Text>
      <View style={styles.actions}>
        <MessageStudent studentId={student.id} />
        <View style={styles.grow}>
          <StartHuddleButton userId={student.id} />
        </View>
      </View>
      {student.hasResume ? <OpenResume studentId={student.id} /> : null}
    </View>
  );
}

/** The header card: who they are, the goal from their latest profile and the next session. */
function RecordHeader({ student, latest, next }) {
  return (
    <Card style={styles.headerCard}>
      <View testID="record-header" style={{ gap: 14 }}>
        <View style={styles.who}>
          <Portrait testID="record-portrait" name={student.name} character={student.character ?? null} size={56} />
          <View style={styles.grow}>
            <Text style={styles.headerName}>{student.name}</Text>
            <Text style={styles.sub}>{student.classYear ? `${student.email} · ${classLine(student.classYear)}` : student.email}</Text>
            {latest ? <Text style={styles.sub}>{latest.major}</Text> : null}
          </View>
        </View>
        {latest ? (
          <View style={styles.ruled}>
            <Text style={type.eyebrow}>Goal, from their latest profile</Text>
            <Text style={styles.big}>{latest.careerGoal}</Text>
          </View>
        ) : null}
        <View style={styles.ruled}>
          <Text style={type.eyebrow}>Next session</Text>
          <Text testID="next-session-time" style={styles.big}>
            {next ? formatDateTime(next.startsAt) : "None booked"}
          </Text>
          {next?.tags?.length > 0 ? <Text style={styles.sub}>{next.tags.join(", ")}</Text> : null}
        </View>
      </View>
    </Card>
  );
}

/** Their ticket, the student ID card, built only from their own records. */
function RecordTicket({ student, latest }) {
  const applications = student.applications ?? [];
  const offers = applications.filter((a) => a.status === "offer").length;
  const rows = [
    { label: "GPA", value: latest ? Number(latest.gpa).toFixed(2) : "Not on file" },
    { label: "Applications", value: `${applications.length} tracked, ${plural(offers, "offer", "offers")}` },
    { label: "Talking to", value: plural((student.conversations ?? []).length, "alum", "alumni") },
  ];
  return (
    <View style={{ gap: 8 }}>
      <View style={styles.eyebrowRow}>
        <Ionicons name="ticket-outline" size={14} color={colors.muted2} />
        <Text style={type.eyebrow}>Ticket</Text>
      </View>
      <TicketCard
        name={student.name}
        program={latest?.major ?? null}
        classOf={student.classYear ?? null}
        character={student.character ?? null}
        rows={rows}
      />
    </View>
  );
}

/** A white card with its eyebrow title and, at its right, a count or an action. */
function Section({ title, meta, testID, children }) {
  return (
    <Card>
      <View testID={testID}>
        <View style={styles.sectionHead}>
          <Text style={type.eyebrow}>{title}</Text>
          {typeof meta === "string" ? <Text style={styles.meta}>{meta}</Text> : meta}
        </View>
        <View style={{ marginTop: 10 }}>{children}</View>
      </View>
    </Card>
  );
}

const Muted = ({ children }) => <Text style={styles.muted}>{children}</Text>;
const Divider = () => <View style={styles.divider} />;

/** What the student has saved as on their mind before advising, read-only, in their own words. */
function Concerns({ concerns }) {
  return (
    <Section testID="record-mind" title="On their mind" meta={`${concerns.length} shared`}>
      {concerns.length === 0 ? <Muted>Nothing shared yet.</Muted> : null}
      {concerns.map((concern, i) => (
        <View key={`${i}-${concern.title}`}>
          {i > 0 ? <Divider /> : null}
          <Text style={styles.itemTitle}>{`${concern.title}.`}</Text>
          <Text style={styles.body}>{concern.detail}</Text>
        </View>
      ))}
    </Section>
  );
}

/** Every profile they have submitted, newest first, and the way to manage them. */
function Profiles({ submissions }) {
  return (
    <Section testID="record-profiles" title="Submitted profiles" meta={`${submissions.length} on file`}>
      {submissions.length === 0 ? <Muted>No profiles submitted yet.</Muted> : null}
      {submissions.map((s, i) => (
        <View key={s.id}>
          {i > 0 ? <Divider /> : null}
          <Text style={styles.itemTitle}>{`${s.major}: ${s.careerGoal}`}</Text>
          <Text style={styles.sub}>{`GPA ${s.gpa} · Completed ${s.completedCourses}`}</Text>
          <Text style={styles.meta}>{`Submitted ${formatDateTime(s.createdAt)}`}</Text>
        </View>
      ))}
      <Pressable
        accessibilityRole="link"
        accessibilityLabel="Manage in Profiles"
        onPress={() => router.push("/advisor/students?tab=profiles")}
        style={styles.link}
      >
        <Text style={styles.linkText}>Manage in Profiles</Text>
      </Pressable>
    </Section>
  );
}

/** Their tracked applications with their status. */
function Applications({ applications }) {
  return (
    <Section testID="record-applications" title="Applications" meta={`${applications.length} tracked`}>
      {applications.length === 0 ? <Muted>No applications tracked yet.</Muted> : null}
      {applications.map((a, i) => {
        const status = applicationStatus(a.status);
        return (
          <View key={a.id}>
            {i > 0 ? <Divider /> : null}
            <View style={styles.row}>
              <View style={styles.grow}>
                <Text style={styles.itemTitle}>{`${a.company} · ${a.roleTitle}`}</Text>
                {a.notes ? (
                  <Text style={styles.sub} numberOfLines={1}>
                    {a.notes}
                  </Text>
                ) : null}
              </View>
              <View style={styles.end}>
                <Pill tone={status.tone}>{status.label}</Pill>
                <Text style={styles.meta}>{formatDate(a.appliedOn)}</Text>
              </View>
            </View>
          </View>
        );
      })}
    </Section>
  );
}

/* the resume as the API answers it, or none (204) */
const loadResume = (studentId) => api.studentResume(studentId).then((resume) => resume ?? { none: true });

/** One section of the resume in a line: each entry's heading with its role. */
const sectionLine = (section) => section.entries.map((e) => [e.heading, e.role].filter(Boolean).join(", ")).join(". ");

/** The resume read from their PDF: the file, each section in a line, and Open resume. */
function PdfResume({ studentId }) {
  const load = useCallback(() => loadResume(studentId), [studentId]);
  const { data, error, reload } = useLoad(load);
  if (error && !data) {
    return (
      <View style={{ gap: 8 }}>
        <ErrorText>{error}</ErrorText>
        <Pressable accessibilityRole="button" accessibilityLabel="Try again" onPress={reload} style={styles.link}>
          <Text style={styles.linkText}>Try again</Text>
        </Pressable>
      </View>
    );
  }
  if (!data) return <Muted>Loading the resume…</Muted>;
  if (data.none) return <Muted>No resume read from a PDF yet.</Muted>;
  return (
    <View style={{ gap: 12 }}>
      <View style={styles.file}>
        <Ionicons name="document-text-outline" size={26} color={colors.ink} />
        <View style={styles.grow}>
          <Text numberOfLines={1} style={styles.itemTitle}>
            {data.fileName ?? "Resume"}
          </Text>
          {data.header?.contactLine ? (
            <Text numberOfLines={1} style={styles.sub}>
              {data.header.contactLine}
            </Text>
          ) : null}
        </View>
      </View>
      {(data.sections ?? []).map((section, i) => (
        <View key={`${section.title}-${i}`} style={styles.ruled}>
          <Text style={type.eyebrow}>{section.title}</Text>
          <Text style={styles.body}>{sectionLine(section)}</Text>
        </View>
      ))}
      <OpenResume studentId={studentId} icon="eye-outline" />
    </View>
  );
}

function Resume({ student }) {
  return (
    <Section testID="record-resume" title="Resume" meta={student.hasResume ? "Read from their PDF" : undefined}>
      {student.hasResume ? <PdfResume studentId={student.id} /> : <Muted>No resume read from a PDF yet.</Muted>}
    </Section>
  );
}

/** Their alumni conversations, as Messages has them. */
function TalkingTo({ conversations }) {
  return (
    <Section testID="record-talking" title="Talking to" meta={`${plural(conversations.length, "alum", "alumni")} · from Messages`}>
      {conversations.length === 0 ? <Muted>No alumni conversations yet.</Muted> : null}
      {conversations.map((c, i) => (
        <View key={`${c.name}-${c.time}`}>
          {i > 0 ? <Divider /> : null}
          <View style={[styles.row, { alignItems: "flex-start" }]}>
            <AlumniIcon name={c.name} character={c.character} size={40} />
            <View style={styles.grow}>
              <View style={styles.row}>
                <Text style={[styles.itemTitle, styles.grow]}>{c.name}</Text>
                <Pill>{c.statusLabel}</Pill>
              </View>
              <Text style={styles.sub}>{c.role}</Text>
              <Text style={styles.body} numberOfLines={2}>
                {c.snippet}
              </Text>
            </View>
          </View>
        </View>
      ))}
    </Section>
  );
}

/** Every session with them, newest first, with its tags and the notes from the wrap-up. */
function Sessions({ appointments, now, onBook }) {
  const sessions = [...appointments].sort((a, b) => byStart(b, a));
  const stateOf = (a) => {
    if (a.endedAt) return <Pill>Completed</Pill>;
    if (new Date(a.startsAt) >= now) return <Pill tone="mint">Upcoming</Pill>;
    return <Pill>Past</Pill>;
  };
  const book = (
    <Pressable accessibilityRole="button" accessibilityLabel="Book a session" onPress={onBook} style={styles.book}>
      <Ionicons name="add" size={18} color="#fff" />
      <Text style={styles.darkText}>Book a session</Text>
    </Pressable>
  );
  return (
    <Section testID="record-sessions" title="Sessions" meta={book}>
      {sessions.length === 0 ? <Muted>No sessions yet.</Muted> : null}
      {sessions.map((a, i) => (
        <View key={a.id} testID={`record-session-${a.id}`}>
          {i > 0 ? <Divider /> : null}
          <View style={styles.row}>
            <Text style={[styles.itemTitle, styles.grow]}>{formatDateTime(a.startsAt)}</Text>
            {stateOf(a)}
          </View>
          {a.tags?.length > 0 ? (
            <View style={styles.tags}>
              {a.tags.map((tag) => (
                <Pill key={tag}>{tag}</Pill>
              ))}
            </View>
          ) : null}
          {a.notes ? <Text style={[styles.body, { marginTop: 6 }]}>{a.notes}</Text> : null}
        </View>
      ))}
    </Section>
  );
}

function Record({ student, now, onBooked }) {
  const [booking, setBooking] = useState(false);
  const submissions = student.submissions ?? [];
  const applications = student.applications ?? [];
  const appointments = student.appointments ?? [];
  const latest = submissions[0] ?? null;
  const next = nextSession(appointments, now);
  return (
    <>
      <RecordHero student={student} milestone={milestoneLine(applications, next)} />
      <RecordHeader student={student} latest={latest} next={next} />
      <RecordTicket student={student} latest={latest} />
      <Concerns concerns={student.concerns ?? []} />
      <Profiles submissions={submissions} />
      <Applications applications={applications} />
      <Resume student={student} />
      <TalkingTo conversations={student.conversations ?? []} />
      <Sessions appointments={appointments} now={now} onBook={() => setBooking(true)} />
      <BookSessionSheet
        visible={booking}
        onClose={() => setBooking(false)}
        students={[{ id: student.id, name: student.name, email: student.email, character: student.character ?? null }]}
        studentId={student.id}
        onBooked={() => {
          setBooking(false);
          onBooked();
        }}
      />
    </>
  );
}

/** One student's record as the advisor sees it, pushed from the roster at /advisor-records/student?id=<id>. */
export function StudentDetailPage() {
  const { id } = useLocalSearchParams();
  const load = useCallback(() => api.advisorStudent(id), [id]);
  const { data, error, loading, reload } = useLoad(load);
  const now = useNow();

  return (
    <Screen refreshing={loading && !!data} onRefresh={reload}>
      <BackToRoster />
      <Loadable loading={loading} error={error} data={data} onRetry={reload}>
        {(student) => <Record student={student} now={now} onBooked={reload} />}
      </Loadable>
    </Screen>
  );
}

const styles = StyleSheet.create({
  back: { flexDirection: "row", alignItems: "center", alignSelf: "flex-start", minHeight: 44, marginLeft: -6 },
  backText: { fontSize: 17, fontWeight: "500", color: colors.burgundy },
  hero: { gap: 12, paddingBottom: 20, marginBottom: 4, borderBottomWidth: 2, borderBottomColor: colors.ink },
  actions: { flexDirection: "row", gap: 10, alignItems: "flex-start" },
  grow: { flex: 1, minWidth: 0 },
  outline: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.hairlineStrong,
    backgroundColor: colors.surface,
  },
  outlineText: { fontSize: 15, fontWeight: "600", color: colors.ink },
  busy: { opacity: 0.6 },
  dark: {
    minHeight: 44,
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    borderRadius: 14,
    backgroundColor: colors.ink,
  },
  darkText: { fontSize: 15, fontWeight: "600", color: "#fff" },
  headerCard: { borderRadius: 16 },
  who: { flexDirection: "row", alignItems: "center", gap: 14 },
  headerName: { fontSize: 22, fontWeight: "800", letterSpacing: -0.4, color: colors.ink },
  ruled: { gap: 4, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.hairline },
  big: { fontSize: 17, fontWeight: "700", color: colors.ink },
  eyebrowRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  sectionHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  meta: { fontSize: 12.5, color: colors.muted2 },
  muted: { fontSize: 14, lineHeight: 20, color: colors.muted },
  divider: { height: 1, backgroundColor: colors.hairline, marginVertical: 12 },
  itemTitle: { fontSize: 15, fontWeight: "600", color: colors.ink },
  sub: { fontSize: 13.5, lineHeight: 19, color: colors.muted },
  body: { fontSize: 14, lineHeight: 20, color: colors.ink2 },
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  end: { alignItems: "flex-end", gap: 6 },
  link: { minHeight: 44, justifyContent: "center", alignSelf: "flex-start", marginTop: 6 },
  linkText: { fontSize: 15, fontWeight: "600", color: colors.burgundy },
  file: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderRadius: 14, borderWidth: 1, borderColor: colors.hairline },
  tags: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 6 },
  book: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: colors.ink,
  },
});
