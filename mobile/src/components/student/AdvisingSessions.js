import { useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { Body, Card, ErrorText, Eyebrow } from "../ui";
import { ChatAvatar } from "../chat/ChatAvatar";
import { Pill } from "./StudentPage";
import { useChat } from "../../lib/useChat";
import { useNow } from "../../lib/useNow";
import { ADVISING_ROOM, firstNameOf } from "../../lib/advisingMeeting";
import { isOver, startOf } from "../../lib/countdown";
import { colors } from "../../theme";

/* ══ AdvisingSessions ════════════════════════════════════
   My Path's Advising sessions (S22), after the web's AdvisingSessionsSection:
   the sessions with the advisor, Upcoming (one under way included) over Past
   (the web's two columns stacked), each with its tags, and Message <advisor>,
   which opens or starts the thread. The meeting pill's All sessions lands here. */

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const midnight = (t) => {
  const d = new Date(t);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
};

/** "Dec 7, 11:30 AM", with the year when `withYear`. */
function stamp(start, withYear) {
  const h = start.getHours() % 12 || 12;
  const min = String(start.getMinutes()).padStart(2, "0");
  const day = `${MONTHS[start.getMonth()]} ${start.getDate()}${withYear ? `, ${start.getFullYear()}` : ""}`;
  return `${day}, ${h}:${min} ${start.getHours() >= 12 ? "PM" : "AM"}`;
}

/** An upcoming session: "Today, Dec 7, 11:30 AM · Goldring-Woldenberg 340". */
function upcomingWhen(start, now) {
  const days = Math.round((midnight(start) - midnight(now)) / 86_400_000);
  const day = days === 0 ? "Today" : days === 1 ? "Tomorrow" : DAYS[start.getDay()];
  return `${day}, ${stamp(start, start.getFullYear() !== new Date(now).getFullYear())} · ${ADVISING_ROOM}`;
}

/** Still to come or under way soonest first, the rest most recent first. */
function split(appointments, now) {
  const timed = appointments.map((appointment) => ({ appointment, start: startOf(appointment) })).filter((t) => t.start);
  return {
    upcoming: timed.filter((t) => !isOver(t.start, now)).sort((a, b) => a.start - b.start),
    past: timed.filter((t) => isOver(t.start, now)).sort((a, b) => b.start - a.start),
  };
}

/** Who the sessions are with, else the advisor the student has a conversation with; null when neither says. */
function advisorOf(timed, conversations) {
  const booked = timed.find((t) => t.appointment.withId != null)?.appointment;
  if (booked) return { userId: booked.withId, name: booked.withName, character: booked.withCharacter ?? null };
  const other = (conversations ?? []).find((c) => c.other?.role === "ADVISOR")?.other;
  return other ? { userId: other.userId, name: other.name, character: other.character ?? null } : null;
}

function Tags({ tags }) {
  if (!tags?.length) return null;
  return (
    <View style={styles.tags}>
      {tags.map((tag) => (
        <Pill key={tag}>{tag}</Pill>
      ))}
    </View>
  );
}

function SessionsCard({ title, meta, testID, children }) {
  return (
    <Card style={styles.card}>
      <View testID={testID}>
        <View style={styles.cardHead}>
          <Eyebrow style={styles.cardTitle}>{title}</Eyebrow>
          <Text style={styles.cardMeta}>{meta}</Text>
        </View>
        {children}
      </View>
    </Card>
  );
}

/** Message <advisor>: opens the conversation with them (starting it if need be) and goes to it. */
function MessageAdvisor({ userId, first }) {
  const { openChat } = useChat();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  async function open() {
    setBusy(true);
    setError(null);
    try {
      const chat = await openChat({ userId });
      router.push(`/messages/${chat.id}`);
    } catch {
      setError("Could not open the chat.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={styles.messageWrap}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Message ${first}`}
        accessibilityState={{ busy }}
        disabled={busy}
        onPress={open}
        style={({ pressed }) => [styles.message, pressed && { opacity: 0.85 }]}
      >
        {busy ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <>
            <Ionicons name="chatbox-outline" size={18} color="#fff" />
            <Text style={styles.messageText}>Message {first}</Text>
          </>
        )}
      </Pressable>
      <ErrorText>{error}</ErrorText>
    </View>
  );
}

/**
 * `appointments` are GET /me/appointments, null while they load; `error` says
 * they could not be read.
 */
export function AdvisingSessions({ appointments, error }) {
  const { conversations } = useChat();
  // the clock moves on, so a session that ends moves from Upcoming to Past
  const now = useNow();
  const { upcoming, past } = split(appointments ?? [], now);
  const advisor = advisorOf([...upcoming, ...past], conversations);
  const first = advisor ? firstNameOf(advisor.name) : null;

  return (
    <View style={styles.section}>
      <View style={styles.head}>
        <Eyebrow style={styles.eyebrow}>Advising sessions</Eyebrow>
        {appointments && (
          <Text style={styles.meta}>
            {upcoming.length} booked · {past.length} past
          </Text>
        )}
      </View>
      <Text accessibilityRole="header" style={styles.heading}>
        {`SESSIONS WITH ${first ? first.toUpperCase() : "YOUR ADVISOR"}.`}
      </Text>

      {error ? <ErrorText>{error}</ErrorText> : null}
      {!appointments && !error ? <Body muted>Loading your sessions…</Body> : null}

      {appointments && (
        <>
          <SessionsCard title="Upcoming" meta={`${upcoming.length} booked`} testID="sessions-upcoming">
            {upcoming.length === 0 ? (
              <Body muted style={styles.empty}>
                Nothing booked. Your advisor schedules sessions from their console.
              </Body>
            ) : (
              upcoming.map(({ appointment, start }) => (
                <View key={appointment.id} style={styles.upcomingRow}>
                  <ChatAvatar person={{ userId: appointment.withId, name: appointment.withName, character: appointment.withCharacter ?? null }} size={48} />
                  <View style={styles.words}>
                    <Text style={styles.name}>{appointment.withName}</Text>
                    <Text style={styles.when}>{upcomingWhen(start, now)}</Text>
                    <Tags tags={appointment.tags} />
                  </View>
                </View>
              ))
            )}
            {advisor?.userId != null && <MessageAdvisor userId={advisor.userId} first={first} />}
          </SessionsCard>

          <SessionsCard title="Past" meta={`${past.length} ${past.length === 1 ? "session" : "sessions"}`} testID="sessions-past">
            {past.length === 0 ? (
              <Body muted style={styles.empty}>No past sessions yet.</Body>
            ) : (
              past.map(({ appointment, start }, i) => (
                <View key={appointment.id} style={[styles.pastRow, i > 0 && styles.divided]}>
                  <Text style={styles.pastName}>{appointment.withName}</Text>
                  <Text style={styles.when}>{stamp(start, true)}</Text>
                  <Tags tags={appointment.tags} />
                </View>
              ))
            )}
          </SessionsCard>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 12 },
  head: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", flexWrap: "wrap", gap: 8 },
  eyebrow: { marginBottom: 0 },
  meta: { flexShrink: 1, fontSize: 14, color: colors.muted },
  heading: { fontSize: 34, lineHeight: 36, fontWeight: "900", letterSpacing: -1.4, color: colors.ink },
  card: { marginBottom: 0 },
  cardHead: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", gap: 12, marginBottom: 12 },
  cardTitle: { flexShrink: 1, marginBottom: 0 },
  cardMeta: { fontSize: 13, color: colors.muted2 },
  empty: { fontSize: 13.5 },
  upcomingRow: { flexDirection: "row", alignItems: "flex-start", gap: 12, marginBottom: 12 },
  words: { flex: 1, minWidth: 0 },
  name: { fontSize: 16, fontWeight: "600", color: colors.ink },
  when: { fontSize: 13, color: colors.muted, marginTop: 2, fontVariant: ["tabular-nums"] },
  tags: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 6 },
  messageWrap: { marginTop: 4 },
  message: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    minHeight: 44,
    height: 48,
    borderRadius: 12,
    backgroundColor: colors.ink,
  },
  messageText: { fontSize: 16, fontWeight: "600", color: "#fff" },
  pastRow: { paddingVertical: 10 },
  divided: { borderTopWidth: 1, borderTopColor: colors.hairline },
  pastName: { fontSize: 14.5, fontWeight: "600", color: colors.ink },
});
