import { useCallback, useEffect, useRef, useState } from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router, useLocalSearchParams } from "expo-router";
import { ChatAvatar } from "../chat/ChatAvatar";
import { Portrait } from "../character/Portrait";
import { placeOfTourTarget, TourTarget } from "../dawn/targets";
import { HeroHeader } from "../kit";
import { PastelBackground } from "../PastelBackground";
import { Skyline } from "../student/Skyline";
import { Loadable } from "../ui";
import { AlumniRadarCards, ALUMNI_IN_MESSAGES } from "./AlumniRadarCards";
import { MessageStudent, NextMeetingPill } from "./NextMeetingPill";
import { NextUpCard, OpenRecord, PrepSheet } from "./PrepSheet";
import { TodayStrip } from "./TodayStrip";
import { Pill } from "./parts";
import { formatRelative } from "./format";
import { api } from "../../lib/api";
import { firstNameOf } from "../../lib/advisingMeeting";
import { syncAppointmentReminders } from "../../lib/appointmentReminders";
import { listTime, ROLE_LABEL } from "../../lib/chatTime";
import { isOver } from "../../lib/countdown";
import { partOfDay } from "../../lib/greeting";
import { useChat } from "../../lib/useChat";
import { useHuddleState } from "../../lib/useHuddle";
import { useLoad } from "../../lib/useLoad";
import { useNow } from "../../lib/useNow";
import { useSession } from "../../lib/session";
import { colors, type } from "../../theme";

/* ══ Today ══════════════════════════════════════════════
   The advisor's Today (A04 to A10, A13, A16), after the web's
   AdvisorDashboard: the next meeting as a pill (hidden while a huddle is under
   way, which pins above the screen), the strip of every session today, the
   hero, the views, Next up with the skyline under it and the prep sheet built from the next student's
   own records, then who needs attention, the latest messages, activity and the
   alumni radar. Every name comes from the API or the session. */

const WORDS = ["NO", "ONE", "TWO", "THREE", "FOUR", "FIVE", "SIX", "SEVEN", "EIGHT", "NINE", "TEN"];
const countWord = (n) => WORDS[n] ?? String(n);
const sessionsWord = (n) => `${countWord(n)} SESSION${n === 1 ? "" : "S"}`;

/* the latest this many activity entries and conversations show on Today */
const ACTIVITY_ROWS = 5;
const MESSAGE_ROWS = 3;

const ACTIVITY_TYPES = {
  signup: { label: "Sign-up", tone: "violet" },
  submission: { label: "Submission", tone: "sky" },
  application: { label: "Application", tone: "amber" },
  conversation: { label: "Conversation", tone: "mint" },
  resume: { label: "Resume", tone: "muted" },
  appointment: { label: "Appointment", tone: "rose" },
};

const byStart = (a, b) => new Date(a.startsAt) - new Date(b.startsAt);
const loadStudents = () => api.advisorStudents();
const loadLogs = () => api.logs();

/* a student who has submitted no academic profile has no ticket yet */
const needsTicket = (student) => !student.submissionCount;

/** The line under the greeting: how many sessions, and who is next or with you now. */
function dayLine(todays, focus, underWay) {
  const first = focus ? firstNameOf(focus.studentName).toUpperCase() : null;
  if (underWay) return `${first} IS WITH YOU RIGHT NOW.`;
  if (focus) return `${sessionsWord(todays.length)} TODAY. ${first} IS NEXT.`;
  if (todays.length > 0) return "ALL DONE FOR TODAY.";
  return "NO SESSIONS TODAY.";
}

/** A heavy caps heading for a lower section, with a link or a count at its right. */
function SectionHead({ title, right }) {
  return (
    <View style={styles.sectionHead}>
      <Text accessibilityRole="header" style={styles.sectionTitle}>
        {title}
      </Text>
      {right}
    </View>
  );
}

function HeadLink({ label, name, onPress }) {
  return (
    <Pressable accessibilityRole="link" accessibilityLabel={name ?? label} onPress={onPress} hitSlop={8} style={styles.headLink}>
      <Text style={styles.linkText}>{label}</Text>
    </Pressable>
  );
}

function CardHead({ title, meta }) {
  return (
    <View style={styles.cardHead}>
      <Text style={[type.eyebrow, { flexShrink: 1 }]}>{title}</Text>
      {meta ? <Text style={styles.meta}>{meta}</Text> : null}
    </View>
  );
}

/** Students who need attention: today, the ones with no ticket yet, each with Open. */
function NeedsAttention({ students }) {
  const list = (students ?? []).filter(needsTicket);
  return (
    <View testID="needs-attention" style={styles.card}>
      <CardHead title="Needs attention" />
      {students == null ? <Text style={styles.muted}>Loading students…</Text> : null}
      {students != null && list.length === 0 ? <Text style={styles.muted}>Nobody needs attention right now.</Text> : null}
      {list.map((student, i) => (
        <View key={student.id} style={[styles.listRow, i > 0 && styles.divided]}>
          <Portrait name={student.name} size={44} testID={`attention-portrait-${student.id}`} />
          <View style={styles.grow}>
            <Text style={styles.itemTitle}>{student.name}</Text>
            <View style={styles.inline}>
              <Ionicons testID="ticket-icon" name="ticket-outline" size={15} color={colors.muted} />
              <Text style={styles.sub}>Needs a ticket</Text>
            </View>
          </View>
          <HeadLink
            label="Open"
            name={`Open ${student.name}`}
            onPress={() => router.push(`/advisor-records/student?id=${student.id}`)}
          />
        </View>
      ))}
    </View>
  );
}

/** The latest conversations, newest first, each opening its thread. */
function LatestMessages({ conversations, now }) {
  return (
    <View testID="latest-messages" style={styles.card}>
      <CardHead title="Latest" />
      {conversations == null ? <Text style={styles.muted}>Loading messages…</Text> : null}
      {conversations != null && conversations.length === 0 ? <Text style={styles.muted}>No messages yet.</Text> : null}
      {(conversations ?? []).slice(0, MESSAGE_ROWS).map((chat, i) => {
        const { other, lastMessage, unreadCount } = chat;
        const preview = lastMessage ? `${lastMessage.mine ? "You: " : ""}${lastMessage.body}` : "No messages yet.";
        return (
          <Pressable
            key={chat.id}
            accessibilityRole="button"
            accessibilityLabel={`${other.name}${unreadCount ? ", unread" : ""}`}
            onPress={() => router.push(`/messages/${chat.id}`)}
            style={[styles.listRow, { alignItems: "flex-start" }, i > 0 && styles.divided]}
          >
            <ChatAvatar person={other} size={44} />
            <View style={styles.grow}>
              <View style={styles.inline}>
                <Text numberOfLines={1} style={[styles.itemTitle, styles.grow]}>
                  {other.name}
                </Text>
                {unreadCount > 0 ? <View style={styles.unreadDot} /> : null}
                <Text style={[styles.meta, unreadCount > 0 && styles.unreadTime]}>
                  {lastMessage ? listTime(lastMessage.sentAt, new Date(now)) : ""}
                </Text>
              </View>
              <Text style={styles.sub}>{ROLE_LABEL[other.role] ?? ""}</Text>
              <Text numberOfLines={1} style={styles.preview}>
                {preview}
              </Text>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

/** The latest few things that happened on Streetcar, newest first. */
function LatestActivity({ entries, error, now }) {
  return (
    <View testID="today-activity" style={styles.card}>
      <CardHead title="Latest on Streetcar" meta="Newest first" />
      {entries == null && !error ? <Text style={styles.muted}>Loading activity…</Text> : null}
      {error && entries == null ? <Text style={styles.muted}>No activity yet.</Text> : null}
      {entries != null && entries.length === 0 ? <Text style={styles.muted}>No activity yet.</Text> : null}
      {(entries ?? []).slice(0, ACTIVITY_ROWS).map((entry, i) => {
        const kind = ACTIVITY_TYPES[entry.type] ?? { label: entry.type, tone: "muted" };
        return (
          <View key={`${entry.type}-${entry.at}-${i}`} style={[styles.listRow, { alignItems: "flex-start" }, i > 0 && styles.divided]}>
            <Portrait name={entry.actor} size={40} testID={`activity-portrait-${i}`} />
            <View style={styles.grow}>
              <View style={[styles.inline, { flexWrap: "wrap" }]}>
                <Text style={styles.itemTitle}>{entry.actor}</Text>
                <Pill tone={kind.tone}>{kind.label}</Pill>
                <Text style={[styles.meta, { marginLeft: "auto" }]}>{formatRelative(entry.at, new Date(now))}</Text>
              </View>
              <Text style={styles.sub}>{entry.detail}</Text>
            </View>
          </View>
        );
      })}
    </View>
  );
}

/* a place Dawn's tour scrolls to sits this far under the top of the page */
const PLACE_ROOM = 16;
/* how long after the ask the scroll starts, ms: a scroll started while the page is still switching in is cut short */
const SCROLL_AFTER_MS = 120;

/**
 * Today. `onOpenView(key)` goes to another view ("sessions" or "activity");
 * `switcher` is the row of views, drawn under the hero. `?section=<tour target>` (Dawn's steps:
 * next-up, concerns, radar) scrolls that place on screen, or back to the top when it is not on the page.
 */
export function TodayView({ onOpenView, switcher = null }) {
  const { session } = useSession();
  const now = useNow(1000);
  const { huddle } = useHuddleState();
  const { conversations } = useChat();
  const scroller = useRef(null);
  const page = useRef(null);
  const scrolledY = useRef(0);
  const { section } = useLocalSearchParams();
  const [briefY, setBriefY] = useState(0);
  const [round, setRound] = useState(0);
  const [record, setRecord] = useState({ studentId: null, account: null, error: null });

  const loadDay = useCallback(async () => {
    try {
      const [dashboard, board] = await Promise.all([api.advisorDashboard(session.profileId), api.advisorAppointments()]);
      return { dashboard: dashboard ?? {}, board: board ?? [] };
    } catch {
      throw new Error("Could not load Today.");
    }
  }, [session.profileId]);
  const day = useLoad(loadDay);
  const students = useLoad(loadStudents);
  const logs = useLoad(loadLogs);

  /* each read of today's schedule sets a phone reminder 10 minutes before every session still to come */
  const schedule = day.data?.dashboard?.schedule;
  useEffect(() => {
    if (schedule) syncAppointmentReminders(schedule, { role: session.role }).catch(() => {});
  }, [schedule, session.role]);

  // Today's sessions are the board's entries the dashboard schedules today: students only, never an alum's huddle.
  const scheduled = new Set((schedule ?? []).map((a) => String(a.id)));
  const liveId = huddle?.appointmentId ?? null;
  const todays = (day.data?.board ?? [])
    .filter((a) => scheduled.has(String(a.id)))
    .sort(byStart)
    .map((a) => ({ ...a, done: Boolean(a.endedAt) || (a.id !== liveId && isOver(new Date(a.startsAt), now)) }));
  // A huddle read can lag the board: one whose meeting has ended never takes the focus back.
  const focus = todays.find((a) => a.id === liveId && !a.endedAt) ?? todays.find((a) => !a.done) ?? null;
  const underWay = Boolean(focus && focus.id === liveId);
  const focusStudentId = focus?.studentId ?? null;

  useEffect(() => {
    if (focusStudentId == null) return undefined;
    let cancelled = false;
    api
      .advisorStudent(focusStudentId)
      .then((account) => !cancelled && setRecord({ studentId: focusStudentId, account, error: null }))
      .catch(
        (failure) =>
          !cancelled &&
          setRecord({ studentId: focusStudentId, account: null, error: failure?.message || "Could not load the record." }),
      );
    return () => {
      cancelled = true;
    };
  }, [focusStudentId, round]);

  const account = record.studentId === focusStudentId ? record.account : null;
  const accountError = record.studentId === focusStudentId ? record.error : null;

  const reload = () => {
    day.reload();
    students.reload();
    logs.reload();
    setRound((n) => n + 1);
  };
  /* a huddle just started: it shows at once (Start huddle adopts it); read the day again for the session it booked */
  const started = () => {
    day.reload();
    setRound((n) => n + 1);
  };

  /* Dawn's step names a place: once the day is on the page, bring it on screen and take the ask off the URL
     (taking it off runs this again, so the timer is cleared only by the next ask or on unmount) */
  const dayShown = Boolean(day.data);
  const pendingScroll = useRef(null);
  useEffect(() => {
    if (!section || !dayShown) return;
    const name = String(section);
    clearTimeout(pendingScroll.current);
    pendingScroll.current = setTimeout(
      () =>
        placeOfTourTarget(name, page.current, scrolledY.current, (y) =>
          scroller.current?.scrollTo({ x: 0, y: y == null ? 0 : Math.max(0, y - PLACE_ROOM), animated: true }),
        ),
      SCROLL_AFTER_MS,
    );
    router.setParams({ section: undefined });
  }, [section, dayShown]);
  useEffect(() => () => clearTimeout(pendingScroll.current), []);

  const unread = (conversations ?? []).reduce((n, c) => n + (c.unreadCount || 0), 0);
  const ticketless = (students.data ?? []).filter(needsTicket).length;

  return (
    <View ref={page} collapsable={false} testID="today-page" style={styles.page}>
      <PastelBackground />
      <ScrollView
        ref={scroller}
        style={styles.scroll}
        contentContainerStyle={styles.content}
        onScroll={(event) => {
          scrolledY.current = event.nativeEvent.contentOffset.y;
        }}
        scrollEventThrottle={32}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={day.loading && !!day.data} onRefresh={reload} />}
      >
        <Loadable loading={day.loading} error={day.error} data={day.data} onRetry={day.reload}>
          {(d) => {
            const studentCount = d.dashboard?.advisor?.studentCount ?? 0;
            const first = focus ? firstNameOf(focus.studentName) : null;
            return (
              <>
                {!huddle && focus ? <NextMeetingPill appointment={focus} now={now} /> : null}

                <TodayStrip sessions={todays} nextId={focus?.id ?? null} liveId={liveId} onStarted={started} />

                <View testID="today-hero" style={{ gap: 12 }}>
                  <HeroHeader
                    title={`${partOfDay(new Date(now))},\n${firstNameOf(session.displayName).toUpperCase()}.`}
                    subline={dayLine(todays, focus, underWay)}
                  />
                  <Text style={styles.caseload}>
                    Caseload <Text style={styles.strong}>{`${studentCount} student${studentCount === 1 ? "" : "s"}`}</Text>
                    {ticketless > 0 ? (
                      <>
                        {", "}
                        <Ionicons name="ticket-outline" size={16} color={colors.ink} />{" "}
                        <Text style={styles.strong}>{`${ticketless} ${ticketless === 1 ? "needs" : "need"} a ticket`}</Text>
                      </>
                    ) : null}
                  </Text>
                  {focus ? (
                    <>
                      <View style={styles.heroActions}>
                        <View style={styles.grow}>
                          <OpenRecord studentId={focus.studentId} primary />
                        </View>
                        <MessageStudent userId={focus.studentId} first={first} />
                      </View>
                      <Pressable
                        accessibilityRole="link"
                        accessibilityLabel="All sessions"
                        onPress={() => onOpenView("sessions")}
                        style={[styles.headLink, { alignSelf: "center" }]}
                      >
                        <Text style={styles.linkText}>All sessions</Text>
                      </Pressable>
                    </>
                  ) : null}
                </View>

                {switcher}

                {focus ? (
                  <NextUpCard
                    appointment={focus}
                    account={account}
                    position={todays.indexOf(focus) + 1}
                    total={todays.length}
                    onReadBrief={() => scroller.current?.scrollTo?.({ y: briefY, animated: true })}
                  />
                ) : null}

                {/* the city under Next up, edge to edge (A05) */}
                {focus ? <Skyline style={styles.skyline} /> : null}

                {focus ? (
                  <View onLayout={(event) => setBriefY(event.nativeEvent.layout.y)}>
                    <PrepSheet
                      appointment={focus}
                      account={account}
                      error={accountError}
                      live={underWay}
                      now={now}
                      onStarted={started}
                      onAllSessions={() => onOpenView("sessions")}
                    />
                  </View>
                ) : null}

                <SectionHead
                  title="Students"
                  right={<HeadLink label="Open roster" onPress={() => router.push("/advisor/students")} />}
                />
                <NeedsAttention students={students.data} />

                <SectionHead title="Messages" right={unread > 0 ? <Text style={styles.count}>{`${unread} unread`}</Text> : null} />
                <LatestMessages conversations={conversations} now={now} />

                <SectionHead
                  title="Activity"
                  right={<HeadLink label="See all" name="See all activity" onPress={() => onOpenView("activity")} />}
                />
                <LatestActivity entries={logs.data} error={logs.error} now={now} />

                <TourTarget name="radar" style={{ gap: 12 }}>
                  <SectionHead
                    title="Alumni radar"
                    right={<HeadLink label="Open Alumni" onPress={() => router.push(ALUMNI_IN_MESSAGES)} />}
                  />
                  <View style={styles.card}>
                    <CardHead title="Recent role changes matching open student tracks" />
                    <AlumniRadarCards rows={d.dashboard?.alumniRadar ?? []} />
                  </View>
                </TourTarget>
              </>
            );
          }}
        </Loadable>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.canvas },
  scroll: { flex: 1, backgroundColor: "transparent" },
  content: { padding: 16, paddingBottom: 40, gap: 16 },
  skyline: { marginHorizontal: -16 },
  caseload: { fontSize: 16, lineHeight: 24, color: colors.muted },
  strong: { fontWeight: "700", color: colors.ink },
  heroActions: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  grow: { flex: 1, minWidth: 0 },
  sectionHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, marginTop: 12 },
  sectionTitle: { ...type.heroSub, fontSize: 30, lineHeight: 32, flexShrink: 1 },
  headLink: { minHeight: 44, justifyContent: "center" },
  linkText: { fontSize: 16, fontWeight: "700", color: colors.burgundy },
  count: { fontSize: 15, color: colors.muted },
  card: { backgroundColor: colors.surface, borderColor: colors.hairline, borderWidth: 1, borderRadius: 16, padding: 18 },
  cardHead: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", gap: 12, marginBottom: 4 },
  meta: { fontSize: 13, color: colors.muted2 },
  muted: { fontSize: 14, color: colors.muted },
  listRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12 },
  divided: { borderTopWidth: 1, borderTopColor: colors.hairline },
  inline: { flexDirection: "row", alignItems: "center", gap: 6 },
  itemTitle: { fontSize: 16, fontWeight: "600", color: colors.ink },
  sub: { fontSize: 14, lineHeight: 19, color: colors.muted },
  preview: { fontSize: 14.5, color: colors.ink2, marginTop: 2 },
  unreadDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.burgundy },
  unreadTime: { color: colors.burgundy, fontWeight: "700" },
});
