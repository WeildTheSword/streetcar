import { useCallback, useEffect, useRef, useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { BackButton } from "../components/BackButton";
import { ChatAvatar } from "../components/chat/ChatAvatar";
import { ErrorText } from "../components/ui";
import { chatApi, MAX_BODY } from "../lib/chatApi";
import { clock, dayLabel, ROLE_LABEL } from "../lib/chatTime";
import { POLL_MS, useChat } from "../lib/useChat";
import { colors, radius } from "../theme";

/** Merges messages into a list by id (a message can arrive by the POST, the stream and a poll), oldest first. */
export function mergeMessages(list, incoming) {
  const byId = new Map(list.map((m) => [m.id, m]));
  incoming.forEach((m) => byId.set(m.id, m));
  return [...byId.values()].sort((a, b) => a.id - b.id);
}

function Bubble({ message, showDay }) {
  return (
    <View>
      {showDay ? <Text style={styles.day}>{dayLabel(message.sentAt)}</Text> : null}
      <View style={[styles.line, message.mine ? styles.lineMine : styles.lineTheirs]}>
        <View style={[styles.bubble, message.mine ? styles.mine : styles.theirs]}>
          <Text style={[styles.body, message.mine && styles.bodyMine]}>{message.body}</Text>
        </View>
        <Text style={styles.time}>{clock(message.sentAt)}</Text>
      </View>
    </View>
  );
}

/** One conversation: its messages, live, and a composer. */
export default function ThreadScreen() {
  const params = useLocalSearchParams();
  const id = Number(params.id);
  const { conversations, live, subscribe, setOpen, markRead, noteSent, refresh } = useChat();
  const other = conversations?.find((c) => c.id === id)?.other;
  const [messages, setMessages] = useState([]);
  const [error, setError] = useState(null);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const scroller = useRef(null);
  const lastId = useRef(null);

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
      .catch((e) => current && setError(e.message));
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
    } catch (e) {
      setError(e.message);
    } finally {
      setSending(false);
    }
  }

  return (
    <KeyboardAvoidingView style={styles.page} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <View style={styles.head}>
        <BackButton />
        {other ? (
          <View style={styles.who}>
            <ChatAvatar person={other} size={34} />
            <View style={{ flexShrink: 1 }}>
              <Text accessibilityRole="header" style={styles.name} numberOfLines={1}>
                {other.name}
              </Text>
              <Text style={styles.role}>{[ROLE_LABEL[other.role], other.subtitle].filter(Boolean).join(" · ")}</Text>
            </View>
          </View>
        ) : null}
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
      <ErrorText>{error}</ErrorText>
      <View style={styles.composer}>
        <TextInput
          accessibilityLabel="Message"
          placeholder="Write a message"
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
          <Text style={styles.sendText}>Send</Text>
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.canvas },
  head: { paddingHorizontal: 16, paddingBottom: 10, gap: 8, borderBottomWidth: 1, borderBottomColor: colors.hairline, backgroundColor: colors.sidebar },
  who: { flexDirection: "row", alignItems: "center", gap: 10 },
  name: { fontSize: 16, fontWeight: "600", color: colors.ink },
  role: { fontSize: 12, color: colors.muted },
  list: { padding: 16, gap: 8, flexGrow: 1, justifyContent: "flex-end" },
  empty: { textAlign: "center", color: colors.muted, fontSize: 14, marginBottom: 12 },
  day: { textAlign: "center", fontSize: 11.5, color: colors.muted2, marginVertical: 8 },
  line: { maxWidth: "82%", gap: 3 },
  lineMine: { alignSelf: "flex-end", alignItems: "flex-end" },
  lineTheirs: { alignSelf: "flex-start", alignItems: "flex-start" },
  bubble: { borderRadius: 16, paddingHorizontal: 13, paddingVertical: 9 },
  mine: { backgroundColor: colors.ink },
  theirs: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.hairline },
  body: { fontSize: 15, lineHeight: 21, color: colors.ink2 },
  bodyMine: { color: "#fff" },
  time: { fontSize: 11, color: colors.muted2 },
  composer: { flexDirection: "row", alignItems: "flex-end", gap: 8, padding: 12, borderTopWidth: 1, borderTopColor: colors.hairline, backgroundColor: colors.sidebar },
  input: { flex: 1, maxHeight: 120, borderWidth: 1, borderColor: colors.hairlineStrong, borderRadius: radius, backgroundColor: colors.surface, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15, color: colors.ink },
  send: { backgroundColor: colors.ink, borderRadius: radius, paddingHorizontal: 16, minHeight: 44, justifyContent: "center" },
  sendText: { color: "#fff", fontSize: 15, fontWeight: "600" },
});
