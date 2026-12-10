import { useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router, useLocalSearchParams } from "expo-router";
import { AdvisorCard } from "../components/chat/AdvisorCard";
import { ChatAvatar } from "../components/chat/ChatAvatar";
import { ConversationRow } from "../components/chat/ConversationRow";
import { MessagesHero } from "../components/chat/MessagesHero";
import { Segmented } from "../components/kit";
import { Body, Button, Card, Screen, Title, styles as ui } from "../components/ui";
import { api } from "../lib/api";
import { firstNameOf, nextMeeting } from "../lib/advisingMeeting";
import { listTime, ROLE_LABEL } from "../lib/chatTime";
import { useSession } from "../lib/session";
import { useChat } from "../lib/useChat";
import { colors } from "../theme";

/* which conversations each of the student's segments keeps, by the other person's role */
const ROLE_OF = { alumni: "ALUMNI", advisors: "ADVISOR" };
const SENTENCE_WORDS = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten"];
const firstName = (person) => (person?.name ?? "").trim().split(/\s+/)[0];
const when = (c) => new Date(c.lastMessage?.sentAt ?? c.updatedAt ?? 0).getTime() || 0;
const newestFirst = (list) => [...list].sort((a, b) => when(b) - when(a));

/** The student's line under MESSAGES.: their new replies, if any (the web's studentLine). */
function studentLine(conversations) {
  const waiting = (conversations ?? []).filter((c) => c.unreadCount > 0);
  if (waiting.length === 0) return "Your conversations, newest first.";
  if (waiting.length === 1) return `One new reply, from ${firstName(waiting[0].other)}.`;
  return `${SENTENCE_WORDS[waiting.length] ?? waiting.length} new replies.`;
}

/** A conversation's own words, for the search: who, what they do, and what was last said. */
const matches = (c, query) =>
  [c.other?.name, c.other?.subtitle, c.lastMessage?.body].some((text) => (text ?? "").toLowerCase().includes(query));

/** The rows of a list of conversations, each opening its thread. */
function ConversationCard({ conversations }) {
  return (
    <Card style={styles.listCard}>
      {conversations.map((chat, i) => (
        <View key={chat.id}>
          {i > 0 && <View style={styles.rule} />}
          <ConversationRow conversation={chat} onPress={() => router.push(`/messages/${chat.id}`)} />
        </View>
      ))}
    </Card>
  );
}

/**
 * The advisors a student has (S42): the advisor of their booked session first,
 * then anyone with the ADVISOR role who has a conversation with them.
 */
function advisorsOf(conversations, appointments) {
  const booked = nextMeeting(appointments)?.appointment ?? appointments?.[0] ?? null;
  const people = [];
  if (booked?.withId != null) {
    people.push({ userId: booked.withId, name: booked.withName, role: "ADVISOR", character: booked.withCharacter ?? null });
  }
  for (const c of conversations) {
    if (!people.some((p) => p.userId === c.other.userId)) people.push(c.other);
  }
  return people.map((person) => {
    const convo = conversations.find((c) => c.other.userId === person.userId) ?? null;
    const shown = convo ? convo.other : person;
    return { advisor: { ...shown, subtitle: shown.subtitle || "Advisor" }, convo };
  });
}

/** Messages > Advisors: each advisor's card, the next session with them, and the thread with them. */
function AdvisorsView({ advisors, appointments, loaded }) {
  if (advisors.length === 0) {
    return loaded ? <Body muted>No advisor yet. One shows up here the first time they write to you.</Body> : null;
  }
  return (
    <>
      {advisors.map(({ advisor, convo }) => (
        <View key={advisor.userId} style={styles.advisor}>
          <AdvisorCard advisor={advisor} appointments={appointments} conversationId={convo?.id ?? null} />
          {convo ? <ConversationCard conversations={[convo]} /> : null}
        </View>
      ))}
      <Text style={styles.note}>
        <Text style={styles.noteBold}>Sessions are not booked here.</Text>
        {` ${firstNameOf(advisors[0].advisor.name)} schedules them; the next one and your past sessions are in Advising sessions on My Path.`}
      </Text>
    </>
  );
}

/**
 * The student's Messages tab (S38, S42): MESSAGES. with New, a line on what is
 * new, All, Alumni and Advisors (`?filter=`), a search, and the conversations
 * newest first. Advisors shows each advisor's card above the thread with them.
 */
function StudentMessages() {
  const { conversations, refresh } = useChat();
  const params = useLocalSearchParams();
  const filter = ROLE_OF[params.filter] ? params.filter : "all";
  const [query, setQuery] = useState("");
  const [appointments, setAppointments] = useState(null);
  const [refreshing, setRefreshing] = useState(false);

  const loadAppointments = useCallback(
    () =>
      api
        .myAppointments()
        .then((list) => setAppointments(Array.isArray(list) ? list : []))
        .catch(() => setAppointments([])),
    [],
  );
  useEffect(() => {
    if (filter === "advisors" && appointments === null) loadAppointments();
  }, [filter, appointments, loadAppointments]);

  async function reload() {
    setRefreshing(true);
    await Promise.all([refresh(), filter === "advisors" ? loadAppointments() : null]);
    setRefreshing(false);
  }

  const all = useMemo(() => (conversations ? newestFirst(conversations) : null), [conversations]);
  const byRole = (role) => (all ?? []).filter((c) => c.other?.role === role);
  const alumni = byRole("ALUMNI");
  const advisorChats = byRole("ADVISOR");
  const unreadIn = (list) => list.some((c) => c.unreadCount > 0);
  const options = [
    { key: "all", label: "All", dot: unreadIn(all ?? []) },
    { key: "alumni", label: "Alumni", count: alumni.length, dot: unreadIn(alumni) },
    { key: "advisors", label: "Advisors", count: advisorChats.length, dot: unreadIn(advisorChats) },
  ];

  const inFilter = all === null ? null : filter === "all" ? all : filter === "alumni" ? alumni : advisorChats;
  const q = query.trim().toLowerCase();
  const shown = inFilter && q ? inFilter.filter((c) => matches(c, q)) : inFilter;

  const advisors = filter === "advisors" ? advisorsOf(advisorChats, appointments ?? []) : [];
  const line =
    filter === "advisors"
      ? advisors.length
        ? `${advisors[0].advisor.name}, your advisor.`
        : "Your advisors, and any who write to you."
      : studentLine(inFilter);

  const newButton = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="New message"
      onPress={() => router.push("/messages/new")}
      style={({ pressed }) => [styles.newButton, pressed && styles.pressed]}
    >
      <Ionicons name="create-outline" size={18} color="#fff" />
      <Text style={styles.newText}>New</Text>
    </Pressable>
  );

  return (
    <Screen refreshing={refreshing} onRefresh={reload}>
      <MessagesHero title="MESSAGES." line={line} right={newButton} />
      <Segmented
        accessibilityLabel="Show"
        options={options}
        value={filter}
        onChange={(key) => {
          setQuery("");
          router.setParams({ filter: key });
        }}
      />
      {filter === "advisors" ? (
        <AdvisorsView advisors={advisors} appointments={appointments} loaded={all !== null && appointments !== null} />
      ) : (
        <>
          <View style={styles.search}>
            <Ionicons name="search-outline" size={18} color={colors.muted2} />
            <TextInput
              accessibilityLabel="Search conversations"
              placeholder="Search conversations"
              placeholderTextColor={colors.muted2}
              value={query}
              onChangeText={setQuery}
              autoCapitalize="none"
              autoCorrect={false}
              style={styles.searchInput}
            />
          </View>
          <View style={styles.heading}>
            <Text style={[ui.eyebrow, styles.headingText]}>Conversations</Text>
            {shown ? <Text style={styles.headingCount}>{String(shown.length)}</Text> : null}
          </View>
          {shown === null ? (
            <View style={{ paddingVertical: 30 }}>
              <ActivityIndicator color={colors.ink} />
            </View>
          ) : shown.length === 0 ? (
            <Body muted>No conversations yet. Choose New message to start one.</Body>
          ) : (
            <ConversationCard conversations={shown} />
          )}
        </>
      )}
    </Screen>
  );
}

/* ── the advisor's and the alum's inbox, as it was, until their own lists replace it (Task 17) ── */

/** One row: who, what was last said, when, and a dot while there is something unread. */
function Row({ chat }) {
  const { other, lastMessage, unreadCount } = chat;
  const preview = lastMessage ? `${lastMessage.mine ? "You: " : ""}${lastMessage.body}` : "No messages yet.";
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${other.name}${unreadCount ? ", unread" : ""}`}
      onPress={() => router.push(`/messages/${chat.id}`)}
      style={ui.row}
    >
      <ChatAvatar person={other} />
      <View style={{ flex: 1 }}>
        <View style={ui.row}>
          <Text style={[styles.name, unreadCount > 0 && styles.bold]} numberOfLines={1}>
            {other.name}
          </Text>
          <Text style={styles.role}>{ROLE_LABEL[other.role] ?? ""}</Text>
        </View>
        <Text style={[styles.preview, unreadCount > 0 && styles.previewUnread]} numberOfLines={1}>
          {preview}
        </Text>
      </View>
      <View style={styles.side}>
        <Text style={styles.time}>{lastMessage ? listTime(lastMessage.sentAt) : ""}</Text>
        {unreadCount > 0 ? <View testID="unread-dot" style={styles.dot} /> : <View style={styles.dotSpace} />}
      </View>
    </Pressable>
  );
}

/** Every conversation of the signed-in advisor or alum, newest first. */
function Inbox() {
  const { conversations, refresh } = useChat();
  const [refreshing, setRefreshing] = useState(false);

  async function reload() {
    setRefreshing(true);
    await refresh();
    setRefreshing(false);
  }

  return (
    <Screen refreshing={refreshing} onRefresh={reload}>
      <Title>Messages</Title>
      <Body muted>Talk with students, alumni and advisors on Streetcar.</Body>
      <Button title="New message" onPress={() => router.push("/messages/new")} />
      {conversations === null ? (
        <View style={{ paddingVertical: 30 }}>
          <ActivityIndicator color={colors.ink} />
        </View>
      ) : conversations.length === 0 ? (
        <Card>
          <Body muted>No messages yet. Choose New message to start one.</Body>
        </Card>
      ) : (
        <Card>
          {conversations.map((chat, i) => (
            <View key={chat.id}>
              {i > 0 && <View style={ui.divider} />}
              <Row chat={chat} />
            </View>
          ))}
        </Card>
      )}
    </Screen>
  );
}

/** Messages: the student's segmented tab; the advisor and the alum keep their inbox until Task 17. */
export default function MessagesScreen() {
  const { session } = useSession();
  return session?.role === "STUDENT" ? <StudentMessages /> : <Inbox />;
}

const styles = StyleSheet.create({
  newButton: {
    minHeight: 44,
    minWidth: 44,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 18,
    borderRadius: 14,
    backgroundColor: colors.ink,
  },
  newText: { color: "#fff", fontSize: 17, fontWeight: "600" },
  pressed: { opacity: 0.8 },
  search: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.hairlineStrong,
    backgroundColor: colors.surface,
  },
  searchInput: { flex: 1, minHeight: 44, fontSize: 16, color: colors.ink },
  heading: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", paddingHorizontal: 2, marginTop: 4 },
  headingText: { marginBottom: 0 },
  headingCount: { fontSize: 13, color: colors.muted2, fontVariant: ["tabular-nums"] },
  listCard: { paddingVertical: 4 },
  rule: { height: 1, backgroundColor: colors.hairline },
  advisor: { gap: 12 },
  note: { fontSize: 14, lineHeight: 20, color: colors.muted, paddingHorizontal: 2 },
  noteBold: { fontWeight: "700", color: colors.ink2 },
  name: { fontSize: 15, fontWeight: "500", color: colors.ink, flexShrink: 1 },
  bold: { fontWeight: "700" },
  role: { fontSize: 11, color: colors.muted2, textTransform: "uppercase", letterSpacing: 1 },
  preview: { fontSize: 13, color: colors.muted, marginTop: 2 },
  previewUnread: { color: colors.ink, fontWeight: "600" },
  side: { alignItems: "flex-end", gap: 6 },
  time: { fontSize: 11.5, color: colors.muted2 },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.burgundy },
  dotSpace: { width: 10, height: 10 },
});
