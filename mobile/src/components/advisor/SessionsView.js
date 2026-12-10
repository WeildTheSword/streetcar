import { useEffect, useMemo, useState } from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Portrait } from "../character/Portrait";
import { HeroHeader, StatTile, TileGrid } from "../kit";
import { PastelBackground } from "../PastelBackground";
import { Loadable } from "../ui";
import { BookSessionSheet } from "./BookSessionSheet";
import { BarRow, Pill } from "./parts";
import { addDays, todayIsoDate } from "./format";
import { api } from "../../lib/api";
import { clockTime, firstNameOf } from "../../lib/advisingMeeting";
import { syncAppointmentReminders } from "../../lib/appointmentReminders";
import { isOver } from "../../lib/countdown";
import { useLoad } from "../../lib/useLoad";
import { useNow } from "../../lib/useNow";
import { useSession } from "../../lib/session";
import { colors, radius, type } from "../../theme";

/* ══ Sessions ═══════════════════════════════════════════
   Today > Sessions (A19 to A21), after the web's SessionsView: the term's
   four numbers two by two, every booked session soonest first and grouped
   by day (finished ones marked Done, with the advisor's notes), Cancel with
   Confirm cancel or Keep, Book a session as a sheet, and the sessions by week. */

const WORDS = ["NO", "ONE", "TWO", "THREE", "FOUR", "FIVE", "SIX", "SEVEN", "EIGHT", "NINE", "TEN"];
const countWord = (n) => WORDS[n] ?? String(n);

const byStart = (a, b) => new Date(a.startsAt) - new Date(b.startsAt);
const dayKey = (iso) => todayIsoDate(new Date(iso));
/** "Mon Dec 7" */
const dayName = (iso) =>
  new Date(iso).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" }).replace(",", "");
/** "Nov 30" for a "YYYY-MM-DD" week start, read as a calendar day. */
function weekLabel(weekStart) {
  const [y, m, d] = weekStart.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

const loadBoard = () => Promise.all([api.advisorAppointments(), api.advisorStudents()]);
const loadPerformance = () => api.performance();

/** The line under SESSIONS.: how many today, and who is next. */
function sessionsLine(todays, next) {
  if (todays.length === 0) return "NOTHING BOOKED TODAY.";
  return `${countWord(todays.length)} TODAY. ${next ? `${firstNameOf(next.studentName).toUpperCase()} IS NEXT.` : "ALL DONE."}`;
}

/** Booked sessions grouped by day from today on, then the past ones, most recent first. */
function groupByDay(sorted, today) {
  const groups = [];
  for (const appointment of sorted) {
    const key = dayKey(appointment.startsAt);
    if (key < today) continue;
    const label = key === today ? `Today, ${dayName(appointment.startsAt)}` : dayName(appointment.startsAt);
    const group = groups.find((g) => g.key === key);
    if (group) group.items.push(appointment);
    else groups.push({ key, label, items: [appointment] });
  }
  const past = sorted.filter((a) => dayKey(a.startsAt) < today).reverse();
  if (past.length > 0) groups.push({ key: "past", label: "Past sessions", items: past });
  return groups;
}

function SessionRow({ appointment, past, finished, justBooked, confirming, onAsk, onConfirm, onKeep, first }) {
  const time = clockTime(new Date(appointment.startsAt));
  return (
    <View testID={`session-${appointment.id}`} style={[styles.row, !first && styles.divided]}>
      <Portrait name={appointment.studentName} character={appointment.character ?? null} size={44} testID={`session-portrait-${appointment.id}`} />
      <View style={styles.grow}>
        <Text style={styles.name}>{appointment.studentName}</Text>
        <Text style={styles.time}>{past ? `${dayName(appointment.startsAt)}, ${time}` : time}</Text>
        {appointment.tags?.length > 0 ? (
          <View style={styles.tags}>
            {appointment.tags.map((tag) => (
              <Pill key={tag}>{tag}</Pill>
            ))}
          </View>
        ) : null}
        {finished && appointment.notes ? <Text style={styles.notes}>{appointment.notes}</Text> : null}
      </View>
      <View style={styles.actions}>
        {justBooked ? <Pill tone="mint">Just booked</Pill> : null}
        {finished ? (
          <Pill tone="mint">Done</Pill>
        ) : confirming ? (
          <>
            <Pressable accessibilityRole="button" accessibilityLabel="Confirm cancel" onPress={onConfirm} style={[styles.button, styles.danger]}>
              <Text style={[styles.buttonText, { color: colors.danger }]}>Confirm cancel</Text>
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel="Keep" onPress={onKeep} style={[styles.button, styles.ghost]}>
              <Text style={styles.buttonText}>Keep</Text>
            </Pressable>
          </>
        ) : (
          <Pressable accessibilityRole="button" accessibilityLabel="Cancel" onPress={onAsk} style={styles.button}>
            <Text style={styles.buttonText}>Cancel</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

function Weeks({ performance, today }) {
  const weeks = performance?.weeks ?? [];
  const max = weeks.reduce((most, week) => Math.max(most, week.appointments), 0);
  const isCurrent = (week) => week.weekStart <= today && today <= addDays(week.weekStart, 6);
  return (
    <View testID="sessions-weeks" style={styles.card}>
      <View style={styles.cardHead}>
        <Text style={[type.eyebrow, styles.shrink]}>Sessions by week</Text>
        <Text style={styles.meta}>Five back, this week, two ahead</Text>
      </View>
      {weeks.length === 0 || max === 0 ? (
        <Text style={styles.muted}>No sessions in this window yet.</Text>
      ) : (
        weeks.map((week) => (
          <BarRow
            key={week.weekStart}
            label={isCurrent(week) ? `This week · ${weekLabel(week.weekStart)}` : `Week of ${weekLabel(week.weekStart)}`}
            value={week.appointments}
            max={max}
            highlight={isCurrent(week)}
          />
        ))
      )}
    </View>
  );
}

/** Today > Sessions. `switcher` is the row of views, drawn under the heading. */
export function SessionsView({ switcher = null }) {
  const { session } = useSession();
  const now = useNow();
  const board = useLoad(loadBoard);
  const performance = useLoad(loadPerformance);
  const [added, setAdded] = useState([]);
  const [removed, setRemoved] = useState([]);
  const [justBookedId, setJustBookedId] = useState(null);
  const [confirmingId, setConfirmingId] = useState(null);
  const [cancelError, setCancelError] = useState(null);
  const [booking, setBooking] = useState(false);

  const loaded = board.data?.[0] ?? null;
  const students = board.data?.[1] ?? [];
  /* the server's list, with what was booked or cancelled here since it was read */
  const appointments = useMemo(() => {
    if (!loaded) return null;
    const known = new Set(loaded.map((a) => a.id));
    return [...loaded, ...added.filter((a) => !known.has(a.id))].filter((a) => !removed.includes(a.id));
  }, [loaded, added, removed]);

  /* every change to the list brings the phone's session reminders up to date */
  const role = session?.role;
  useEffect(() => {
    if (appointments) syncAppointmentReminders(appointments, { role }).catch(() => {});
  }, [appointments, role]);

  const reload = () => {
    board.reload();
    performance.reload();
  };

  async function cancel(id) {
    setCancelError(null);
    setConfirmingId(null);
    try {
      await api.cancelAppointment(id);
      setRemoved((list) => [...list, id]);
    } catch (failure) {
      setCancelError(failure?.message || "Could not cancel that session. Please try again.");
    }
  }

  const booked = (entry) => {
    setBooking(false);
    if (!entry) return;
    setAdded((list) => [...list, entry]);
    setJustBookedId(entry.id);
    performance.reload();
  };

  const today = todayIsoDate(new Date(now));
  const sorted = [...(appointments ?? [])].sort(byStart);
  const done = (a) => Boolean(a.endedAt) || isOver(new Date(a.startsAt), now);
  const todays = sorted.filter((a) => dayKey(a.startsAt) === today);
  const next = todays.find((a) => !done(a));
  const groups = groupByDay(sorted, today);
  const stats = performance.data;

  return (
    <View style={styles.page}>
      <PastelBackground />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={board.loading && !!board.data} onRefresh={reload} />}
      >
        <View style={styles.hero}>
          <HeroHeader title="SESSIONS." subline={appointments ? sessionsLine(todays, next) : null} />
          {switcher}
          <Pressable accessibilityRole="button" accessibilityLabel="Book a session" onPress={() => setBooking(true)} style={styles.book}>
            <Ionicons name="add" size={22} color="#fff" />
            <Text style={styles.bookText}>Book a session</Text>
          </Pressable>
        </View>

        {performance.error && !stats ? <Text style={styles.error}>{performance.error}</Text> : null}
        {stats ? (
          <TileGrid columns={2}>
            <StatTile label="Sessions this term" value={String(stats.appointmentsTotal)} sub={`${stats.completed} completed`} />
            <StatTile label="Upcoming" value={String(stats.upcoming)} />
            <StatTile label="This week" value={String(stats.thisWeek)} />
            <StatTile
              label="Coverage"
              value={`${stats.coveragePercent}%`}
              sub={`${stats.studentsSeen} of ${stats.students} students seen`}
            />
          </TileGrid>
        ) : null}

        <Loadable loading={board.loading} error={board.error} data={board.data} onRetry={board.reload}>
          {() => (
            <View testID="sessions-booked" style={styles.card}>
              <View style={styles.cardHead}>
                <Text style={type.eyebrow}>Booked</Text>
                <Text style={styles.meta}>Soonest first</Text>
              </View>
              {cancelError ? (
                <Text accessibilityRole="alert" style={styles.error}>
                  {cancelError}
                </Text>
              ) : null}
              {groups.length === 0 ? <Text style={styles.muted}>No sessions booked.</Text> : null}
              {groups.map((group) => (
                <View key={group.key} accessibilityLabel={group.label} style={styles.group}>
                  <Text testID="session-day" style={styles.dayHead}>
                    {group.label}
                  </Text>
                  {group.items.map((appointment, i) => (
                    <SessionRow
                      key={appointment.id}
                      appointment={appointment}
                      past={group.key === "past"}
                      finished={done(appointment)}
                      justBooked={appointment.id === justBookedId}
                      confirming={confirmingId === appointment.id}
                      onAsk={() => setConfirmingId(appointment.id)}
                      onConfirm={() => cancel(appointment.id)}
                      onKeep={() => setConfirmingId(null)}
                      first={i === 0}
                    />
                  ))}
                </View>
              ))}
            </View>
          )}
        </Loadable>

        {stats ? <Weeks performance={stats} today={today} /> : null}
      </ScrollView>

      <BookSessionSheet visible={booking} onClose={() => setBooking(false)} students={students} onBooked={booked} />
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.canvas },
  scroll: { flex: 1, backgroundColor: "transparent" },
  content: { padding: 16, paddingBottom: 40, gap: 16 },
  hero: { gap: 14, paddingBottom: 20, borderBottomWidth: 2, borderBottomColor: colors.ink },
  book: {
    minHeight: 44,
    paddingVertical: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    borderRadius: 14,
    backgroundColor: colors.ink,
  },
  bookText: { fontSize: 17, fontWeight: "600", color: "#fff" },
  card: { backgroundColor: colors.surface, borderColor: colors.hairline, borderWidth: 1, borderRadius: 16, padding: 18 },
  cardHead: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", gap: 12, marginBottom: 4 },
  shrink: { flexShrink: 1 },
  meta: { fontSize: 13, color: colors.muted2 },
  muted: { fontSize: 14, color: colors.muted, paddingVertical: 8 },
  error: { fontSize: 14, color: colors.danger, paddingVertical: 4 },
  group: { marginTop: 12 },
  dayHead: {
    ...type.eyebrow,
    paddingBottom: 6,
    borderBottomWidth: 1,
    borderBottomColor: colors.hairlineStrong,
  },
  row: { flexDirection: "row", alignItems: "flex-start", gap: 12, paddingVertical: 12 },
  divided: { borderTopWidth: 1, borderTopColor: colors.hairline },
  grow: { flex: 1, minWidth: 0 },
  name: { fontSize: 16, fontWeight: "600", color: colors.ink },
  time: { marginTop: 2, fontSize: 14, color: colors.muted, fontVariant: ["tabular-nums"] },
  tags: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 6 },
  notes: { marginTop: 6, fontSize: 14, lineHeight: 19, color: colors.ink2 },
  actions: { alignItems: "flex-end", gap: 6 },
  button: {
    minHeight: 44,
    justifyContent: "center",
    paddingHorizontal: 14,
    borderRadius: radius,
    borderWidth: 1,
    borderColor: colors.hairlineStrong,
    backgroundColor: colors.surface,
  },
  danger: { borderColor: "#f3b6c4" },
  ghost: { borderColor: "transparent", backgroundColor: "transparent" },
  buttonText: { fontSize: 15, fontWeight: "500", color: colors.ink },
});
