import { useCallback, useEffect, useRef, useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { PastelBackground } from "../components/PastelBackground";
import { ChatAvatar } from "../components/chat/ChatAvatar";
import { NextSessionStrip } from "../components/chat/AdvisorCard";
import { StartHuddleButton } from "../components/huddle/StartHuddleButton";
import { ErrorText } from "../components/ui";
import { api } from "../lib/api";
import { chatApi, MAX_BODY } from "../lib/chatApi";
import { clock, dayLabel, ROLE_LABEL } from "../lib/chatTime";
import { useSession } from "../lib/session";
import { POLL_MS, useChat } from "../lib/useChat";
import { colors } from "../theme";

/* where Back goes when the thread was opened on its own, by the viewer's role */
const MESSAGES_TAB = { STUDENT: "/student/messages", ADVISOR: "/advisor/messages", ALUMNI: "/alumni" };

/** Merges messages into a list by id (a message can arrive by the POST, the stream and a poll), oldest first. */
export function mergeMessages(list, incoming) {
  const byId = new Map(list.map((m) => [m.id, m]));
  incoming.forEach((m) => byId.set(m.id, m));
  return [...byId.values()].sort((a, b) => a.id - b.id);
}

/**
 * What the viewer may do about the other person, as the web's ThreadHeader: an
 * advisor or an alum talking with a student may read their resume (an alum may
 * read any student's), an advisor may also open their record, and an advisor
 * may start a huddle with a student or an alum. A student gets none.
 */
export function threadActions(viewerRole, other) {
  const withStudent = other?.role === "STUDENT";
  return {
    resume: withStudent && (viewerRole === "ADVISOR" || viewerRole === "ALUMNI"),
    record: withStudent && viewerRole === "ADVISOR",
    huddle: viewerRole === "ADVISOR" && (other?.role === "STUDENT" || other?.role === "ALUMNI"),
  };
}

function ActionButton({ icon, label, onPress }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.action, pressed && styles.pressed]}
    >
      <Ionicons name={icon} size={16} color={colors.ink} />
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={styles.actionText}>
        {label}
      </Text>
    </Pressable>
  );
}

/** The alum a thread is with, on its band at the top (S44, A17). */
function AlumCard({ person }) {
  return (
    <View testID="alum-card" style={styles.alumCard}>
      <ChatAvatar person={person} size={64} />
      <View style={styles.whoText}>
        <Text style={styles.alumName}>{person.name}</Text>
        {person.subtitle ? <Text style={styles.alumSub}>{person.subtitle}</Text> : null}
      </View>
    </View>
  );
}

/** Who the thread is with, over the actions (A39, M02). */
function WhoRow({ person }) {
  return (
    <View style={styles.who}>
      <ChatAvatar person={person} size={44} />
      <View style={styles.whoText}>
        <Text style={styles.whoName} numberOfLines={1}>
          {person.name}
        </Text>
        <Text style={styles.whoSub}>{[ROLE_LABEL[person.role], person.subtitle].filter(Boolean).join(" · ")}</Text>
      </View>
    </View>
  );
}

/** A student's next session with the advisor a thread is with (S43). */
function AdvisorSession({ advisorId }) {
  const [appointments, setAppointments] = useState(null);
  useEffect(() => {
    let current = true;
    api
      .myAppointments()
      .then((list) => current && setAppointments(Array.isArray(list) ? list : []))
      .catch(() => current && setAppointments([]));
    return () => {
      current = false;
    };
  }, []);
  if (appointments === null) return null;
  return (
    <View style={styles.pad}>
      <NextSessionStrip appointments={appointments} advisorId={advisorId} />
    </View>
  );
}

function Bubble({ message, showDay }) {
  return (
    <View>
      {showDay ? <Text style={styles.day}>{dayLabel(message.sentAt)}</Text> : null}
      <View style={[styles.bubble, message.mine ? styles.mine : styles.theirs]}>
        <Text style={[styles.body, message.mine && styles.bodyMine]}>{message.body}</Text>
        <Text style={[styles.time, message.mine && styles.timeMine]}>{clock(message.sentAt)}</Text>
      </View>
    </View>
  );
}

/**
 * One conversation, pushed over the tabs (S43, S44, A39, M02): Back to
 * Messages, who it is with and what the viewer may do about them, the messages
 * under their days, live, and the composer above the home indicator.
 */
export default function ThreadScreen() {
  const params = useLocalSearchParams();
  const id = Number(params.id);
  const { session } = useSession();
  const { conversations, live, subscribe, setOpen, markRead, noteSent, refresh } = useChat();
  const other = conversations?.find((c) => c.id === id)?.other;
  const [messages, setMessages] = useState([]);
  const [error, setError] = useState(null);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const scroller = useRef(null);
  const lastId = useRef(null);
  const insets = useSafeAreaInsets();
  const role = session?.role;

  const take = useCallback((incoming) => setMessages((list) => mergeMessages(list, incoming)), []);
  useEffect(() => {
    lastId.current = messages.length ? messages[messages.length - 1].id : null;
  }, [messages]);

  // the first load, and the conversation marked read; its unread dot stays off while it is open
  useEffect(() => {
    let current = true;
    setOpen(id);
    chatApi
      .messages(id)
      .then((list) => current && (take(list), setError(null)))
      .catch(() => current && setError("Could not load this conversation. Please try again."));
    markRead(id);
    if (!conversations) refresh();
    return () => {
      current = false;
      setOpen(null);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  // a live message in this conversation
  useEffect(
    () =>
      subscribe((event) => {
        if (event.type !== "message" || event.conversationId !== id) return;
        take([event.message]);
        if (!event.message.mine) markRead(id);
      }),
    [subscribe, id, take, markRead],
  );

  // while the stream is down, ask for what is missing
  useEffect(() => {
    if (live) return undefined;
    const timer = setInterval(() => {
      chatApi
        .messages(id, lastId.current ?? undefined)
        .then((list) => {
          if (!list.length) return;
          take(list);
          if (list.some((m) => !m.mine)) markRead(id);
        })
        .catch(() => {});
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [live, id, take, markRead]);

  const text = draft.trim();
  async function send() {
    if (!text || sending) return;
    setSending(true);
    setError(null);
    try {
      const message = await chatApi.send(id, text);
      take([message]);
      noteSent(id, message);
      setDraft("");
    } catch {
      setError("Your message did not send. Please try again.");
    } finally {
      setSending(false);
    }
  }

  function back() {
    if (router.canGoBack()) router.back();
    else router.replace(MESSAGES_TAB[role] ?? "/");
  }

  const can = threadActions(role, other);
  const anyAction = can.resume || can.record || can.huddle;
  const name = other?.name ?? "them";

  return (
    <KeyboardAvoidingView style={styles.page} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <PastelBackground />
      <View style={styles.head}>
        <View style={styles.nav}>
          <Pressable accessibilityRole="button" accessibilityLabel="Back to Messages" hitSlop={8} onPress={back} style={styles.back}>
            <Ionicons name="chevron-back" size={22} color={colors.burgundy} />
            <Text style={styles.backText}>Messages</Text>
          </Pressable>
          {other && !anyAction && other.role !== "ALUMNI" ? (
            <Text accessibilityRole="header" numberOfLines={1} style={styles.title}>
              {other.name}
            </Text>
          ) : null}
        </View>
        {other?.role === "ALUMNI" ? <AlumCard person={other} /> : other && anyAction ? <WhoRow person={other} /> : null}
        {other && anyAction ? (
          <View testID="thread-actions" style={styles.actions}>
            {can.resume ? (
              <ActionButton
                icon="document-text-outline"
                label="View resume"
                onPress={() => router.push({ pathname: "/resumes/[studentId]", params: { studentId: String(other.userId), from: String(id) } })}
              />
            ) : null}
            {can.record ? (
              <ActionButton
                icon="person-outline"
                label="Open record"
                onPress={() => router.push({ pathname: "/advisor-records/student", params: { id: String(other.userId) } })}
              />
            ) : null}
            {can.huddle ? <StartHuddleButton userId={other.userId} size="icon" /> : null}
          </View>
        ) : null}
        {role === "STUDENT" && other?.role === "ADVISOR" ? <AdvisorSession advisorId={other.userId} /> : null}
      </View>
      <ScrollView
        ref={scroller}
        style={{ flex: 1 }}
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
        onContentSizeChange={() => scroller.current?.scrollToEnd({ animated: true })}
      >
        {messages.length === 0 && !error ? <Text style={styles.empty}>No messages yet. Say hello below.</Text> : null}
        {messages.map((m, i) => (
          <Bubble key={m.id} message={m} showDay={i === 0 || dayLabel(messages[i - 1].sentAt) !== dayLabel(m.sentAt)} />
        ))}
      </ScrollView>
      <View style={[styles.composer, { paddingBottom: 10 + insets.bottom }]}>
        <ErrorText>{error}</ErrorText>
        <View style={styles.box}>
          <TextInput
            accessibilityLabel={`Message ${name}`}
            placeholder={`Message ${name}`}
            placeholderTextColor={colors.muted2}
            value={draft}
            onChangeText={setDraft}
            maxLength={MAX_BODY}
            multiline
            style={styles.input}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Send"
            accessibilityState={{ disabled: !text || sending }}
            disabled={!text || sending}
            onPress={send}
            style={[styles.send, (!text || sending) && { opacity: 0.4 }]}
          >
            <Ionicons name="paper-plane-outline" size={20} color="#fff" />
          </Pressable>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.canvas },
  head: { paddingBottom: 12, gap: 12, borderBottomWidth: 1, borderBottomColor: colors.hairline, backgroundColor: "rgba(247,247,245,0.92)" },
  nav: { minHeight: 44, flexDirection: "row", alignItems: "center", paddingHorizontal: 12 },
  back: { minHeight: 44, minWidth: 44, flexDirection: "row", alignItems: "center", gap: 2, zIndex: 1 },
  backText: { fontSize: 17, fontWeight: "500", color: colors.burgundy },
  title: { position: "absolute", left: 120, right: 120, textAlign: "center", fontSize: 17, fontWeight: "600", color: colors.ink },
  pad: { paddingHorizontal: 16 },
  alumCard: { flexDirection: "row", alignItems: "center", gap: 14, marginHorizontal: 16, padding: 14, borderRadius: 14, borderWidth: 1, borderColor: colors.live.line, backgroundColor: colors.live.soft },
  alumName: { fontSize: 24, lineHeight: 28, fontWeight: "800", letterSpacing: -0.5, color: colors.live.ink },
  alumSub: { marginTop: 2, fontSize: 14, lineHeight: 19, color: colors.live.text },
  who: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16 },
  whoText: { flex: 1, minWidth: 0 },
  whoName: { fontSize: 18, fontWeight: "700", color: colors.ink },
  whoSub: { marginTop: 2, fontSize: 14, color: colors.muted },
  actions: { flexDirection: "row", alignItems: "flex-start", gap: 8, paddingHorizontal: 16 },
  action: {
    flexShrink: 1,
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.hairlineStrong,
    backgroundColor: colors.surface,
  },
  actionText: { flexShrink: 1, fontSize: 15, fontWeight: "600", color: colors.ink },
  pressed: { opacity: 0.7 },
  list: { padding: 16, gap: 10, flexGrow: 1, justifyContent: "flex-end" },
  empty: { textAlign: "center", color: colors.muted, fontSize: 14, marginBottom: 12 },
  day: { textAlign: "center", fontSize: 11.5, fontWeight: "600", letterSpacing: 1.4, textTransform: "uppercase", color: colors.muted2, marginVertical: 8 },
  bubble: { maxWidth: "80%", gap: 4, borderRadius: 18, paddingHorizontal: 14, paddingVertical: 10 },
  mine: { alignSelf: "flex-end", backgroundColor: colors.ink },
  theirs: { alignSelf: "flex-start", backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.hairline },
  body: { fontSize: 15.5, lineHeight: 21, color: colors.ink2 },
  bodyMine: { color: "#fff" },
  time: { fontSize: 11.5, color: colors.muted2 },
  timeMine: { color: "rgba(255,255,255,0.7)" },
  composer: { gap: 6, paddingHorizontal: 12, paddingTop: 10, borderTopWidth: 1, borderTopColor: colors.hairline, backgroundColor: colors.sidebar },
  box: { flexDirection: "row", alignItems: "flex-end", gap: 8, borderWidth: 1, borderColor: colors.hairlineStrong, borderRadius: 24, backgroundColor: colors.surface, paddingLeft: 16, padding: 4 },
  input: { flex: 1, minHeight: 44, maxHeight: 120, paddingVertical: 11, fontSize: 16, color: colors.ink },
  send: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: colors.ink },
});
