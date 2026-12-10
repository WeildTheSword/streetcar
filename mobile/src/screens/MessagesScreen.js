import { useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router, useLocalSearchParams } from "expo-router";
import { AdvisorCard } from "../components/chat/AdvisorCard";
import { AlumniCenter } from "../components/chat/AlumniCenter";
import { ConversationRow } from "../components/chat/ConversationRow";
import { MessagesHero } from "../components/chat/MessagesHero";
import { Segmented } from "../components/kit";
import { Body, Card, Screen, styles as ui } from "../components/ui";
import { api } from "../lib/api";
import { firstNameOf, nextMeeting } from "../lib/advisingMeeting";
import { partOfDay } from "../lib/greeting";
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
 * newest first. Advisors shows each advisor's card above the thread with them;
 * Alumni is the Alumni Center (S39 to S41).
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
      {filter === "alumni" ? null : <MessagesHero title="MESSAGES." line={line} right={newButton} />}
      <Segmented
        accessibilityLabel="Show"
        options={options}
        value={filter}
        onChange={(key) => {
          setQuery("");
          router.setParams({ filter: key });
        }}
      />
      {filter === "alumni" ? (
        <AlumniCenter role="STUDENT" />
      ) : filter === "advisors" ? (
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

/* ── the advisor's and the alum's lists (A38, M01) ── */

const ADVISOR_ROLE_OF = { students: "STUDENT", alumni: "ALUMNI" };

/** The advisor's line under MESSAGES.: what the segment shows, and who is new (the web's advisorLine). */
function advisorLine(conversations, filter) {
  if (filter === "all") return "STUDENTS AND ALUMNI, NEWEST FIRST.";
  const waiting = conversations.filter((c) => c.unreadCount > 0);
  const label = filter.toUpperCase();
  if (waiting.length === 0) return `${label}. NEWEST FIRST.`;
  if (waiting.length === 1) return `${label}. ONE NEW, FROM ${firstName(waiting[0].other).toUpperCase()}.`;
  return `${label}. ${(SENTENCE_WORDS[waiting.length] ?? waiting.length).toString().toUpperCase()} NEW.`;
}

/** The alum's line under the greeting: how many students are waiting on a reply. */
function waitingLine(conversations) {
  const count = conversations.filter((c) => c.unreadCount > 0 && c.other?.role === "STUDENT").length;
  if (count === 0) return "NO ONE IS WAITING ON A REPLY.";
  if (count === 1) return "ONE STUDENT IS WAITING ON A REPLY.";
  return `${(SENTENCE_WORDS[count] ?? count).toString().toUpperCase()} STUDENTS ARE WAITING ON A REPLY.`;
}

/** The full-width New message button under the hero. */
function NewMessageButton({ icon }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="New message"
      onPress={() => router.push("/messages/new")}
      style={({ pressed }) => [styles.newWide, pressed && styles.pressed]}
    >
      <Ionicons name={icon} size={20} color="#fff" />
      <Text style={styles.newText}>New message</Text>
    </Pressable>
  );
}

/**
 * The advisor's Messages (A38): MESSAGES. with All, Students and Alumni
 * (`?filter=`), New message, and the threads newest first; Alumni is the
 * Alumni Center with Introduce a student (A41 to A44). The alum's (M01):
 * a greeting by part of the day, how many students are waiting, New message,
 * and the threads as their own list.
 */
function RoleMessages({ role, displayName }) {
  const { conversations, refresh } = useChat();
  const params = useLocalSearchParams();
  const isAdvisor = role === "ADVISOR";
  const filter = isAdvisor && ADVISOR_ROLE_OF[params.filter] ? params.filter : "all";
  const [refreshing, setRefreshing] = useState(false);

  async function reload() {
    setRefreshing(true);
    await refresh();
    setRefreshing(false);
  }

  const all = useMemo(() => (conversations ? newestFirst(conversations) : null), [conversations]);
  const byRole = (r) => (all ?? []).filter((c) => c.other?.role === r);
  const unreadIn = (list) => list.some((c) => c.unreadCount > 0);
  const students = byRole("STUDENT");
  const alumni = byRole("ALUMNI");
  const options = [
    { key: "all", label: "All", dot: unreadIn(all ?? []) },
    { key: "students", label: "Students", count: students.length, dot: unreadIn(students) },
    { key: "alumni", label: "Alumni", count: alumni.length, dot: unreadIn(alumni) },
  ];
  const shown = all === null ? null : filter === "all" ? all : filter === "students" ? students : alumni;

  const title = isAdvisor ? "MESSAGES." : `${partOfDay()}, ${firstName({ name: displayName }).toUpperCase()}.`;
  const line = isAdvisor ? advisorLine(shown ?? [], filter) : waitingLine(all ?? []);

  return (
    <Screen refreshing={refreshing} onRefresh={reload}>
      {filter === "alumni" ? null : <MessagesHero title={title} line={line} />}
      {isAdvisor ? (
        <Segmented accessibilityLabel="Show" options={options} value={filter} onChange={(key) => router.setParams({ filter: key })} />
      ) : null}
      {filter === "alumni" ? <AlumniCenter role="ADVISOR" /> : <RoleList shown={shown} icon={isAdvisor ? "create-outline" : "add"} />}
    </Screen>
  );
}

/** New message, then the threads (or a spinner, or a word on there being none). */
function RoleList({ shown, icon }) {
  return (
    <>
      <NewMessageButton icon={icon} />
      {shown === null ? (
        <View style={{ paddingVertical: 30 }}>
          <ActivityIndicator color={colors.ink} />
        </View>
      ) : shown.length === 0 ? (
        <Body muted>No messages yet. Choose New message to start one.</Body>
      ) : (
        <ConversationCard conversations={shown} />
      )}
    </>
  );
}

/** Messages: the student's segmented tab, the advisor's and the alum's own lists. */
export default function MessagesScreen() {
  const { session } = useSession();
  return session?.role === "STUDENT" ? <StudentMessages /> : <RoleMessages role={session?.role} displayName={session?.displayName} />;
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
  newWide: {
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderRadius: 14,
    backgroundColor: colors.ink,
  },
});
