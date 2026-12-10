import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { AlumniIcon } from "../character/AlumniIcon";
import { Sheet } from "../kit";
import { chatApi } from "../../lib/chatApi";
import { useChat } from "../../lib/useChat";
import { colors } from "../../theme";
import { ChatAvatar } from "./ChatAvatar";

/** The first message of an advisor's introduction. It shares the student's name and nothing else. */
export const introText = (studentName) => `I would like to introduce ${studentName}.`;

const roleLabel = (person) => person.subtitle || person.role.charAt(0) + person.role.slice(1).toLowerCase();

/**
 * The advisor's Introduce a student (A44, the web's NewMessageDialog with
 * `introduceTo`): a sheet addressed to `alum` that lists students only.
 * Picking one shows the introduction; Send introduction opens the thread
 * with the alum, sends it as the message, closes and shows the thread.
 */
export function IntroduceSheet({ visible, alum, onClose }) {
  const { openChat, noteSent } = useChat();
  const [query, setQuery] = useState("");
  const [people, setPeople] = useState(null);
  const [error, setError] = useState(null);
  const [student, setStudent] = useState(null);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (!visible) return undefined;
    let cancelled = false;
    // A short wait so typing does not send one request per letter.
    const timer = setTimeout(() => {
      chatApi
        .contacts(query)
        .then((list) => {
          if (cancelled) return;
          setPeople(Array.isArray(list) ? list : []);
          setError(null);
        })
        .catch(() => !cancelled && setError("Could not load people. Please try again."));
    }, query ? 200 : 0);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [visible, query]);

  /** Closes the sheet and forgets the choice, so it opens fresh next time. */
  function close() {
    setStudent(null);
    setQuery("");
    setError(null);
    onClose();
  }

  async function introduce() {
    setSending(true);
    setError(null);
    try {
      const chat = await openChat({ alumnusId: alum.id });
      const message = await chatApi.send(chat.id, introText(student.name));
      if (message) noteSent(chat.id, message);
      setSending(false);
      close();
      router.push(`/messages/${chat.id}`);
    } catch {
      setError("Could not send the introduction. Please try again.");
      setSending(false);
    }
  }

  const students = people?.filter((person) => person.role === "STUDENT") ?? null;

  return (
    <Sheet visible={visible} onClose={close} title="New message" height="auto">
      <Text style={styles.lede}>Choose the student to introduce. Only their name is shared.</Text>
      {alum ? (
        <View style={styles.to}>
          <AlumniIcon name={alum.name} id={alum.id} character={alum.character} size={32} />
          <Text style={styles.toText} numberOfLines={1}>{`To ${alum.name}`}</Text>
        </View>
      ) : null}
      {student ? (
        <View style={styles.confirm}>
          <Text style={styles.intro}>{introText(student.name)}</Text>
          {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Send introduction"
            accessibilityState={{ disabled: sending, busy: sending }}
            disabled={sending}
            onPress={introduce}
            style={({ pressed }) => [styles.send, (pressed || sending) && styles.pressed]}
          >
            {sending ? <ActivityIndicator color="#fff" /> : <Ionicons name="paper-plane-outline" size={18} color="#fff" />}
            <Text style={styles.sendText}>Send introduction</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Choose another student"
            onPress={() => {
              setStudent(null);
              setError(null);
            }}
            style={({ pressed }) => [styles.another, pressed && styles.pressed]}
          >
            <Text style={styles.anotherText}>Choose another student</Text>
          </Pressable>
        </View>
      ) : (
        <>
          <View style={styles.search}>
            <Ionicons name="search-outline" size={18} color={colors.muted2} />
            <TextInput
              accessibilityLabel="Search students"
              placeholder="Search students"
              placeholderTextColor={colors.muted2}
              value={query}
              onChangeText={setQuery}
              autoCapitalize="none"
              autoCorrect={false}
              style={styles.searchInput}
            />
          </View>
          {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
          {students === null && !error ? <ActivityIndicator style={styles.loading} color={colors.ink} /> : null}
          {students?.map((person) => (
            <Pressable
              key={person.userId}
              accessibilityRole="button"
              accessibilityLabel={`Introduce ${person.name}`}
              onPress={() => setStudent(person)}
              style={({ pressed }) => [styles.person, pressed && styles.pressed]}
            >
              <ChatAvatar person={person} size={40} />
              <View style={styles.personText}>
                <Text style={styles.personName} numberOfLines={1}>{person.name}</Text>
                <Text style={styles.personSub} numberOfLines={1}>{roleLabel(person)}</Text>
              </View>
            </Pressable>
          ))}
          {students && students.length === 0 ? <Text style={styles.none}>No one matches that search.</Text> : null}
        </>
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  lede: { fontSize: 16, lineHeight: 22, color: colors.muted },
  to: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginTop: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 14,
    backgroundColor: colors.hairline,
  },
  toText: { flexShrink: 1, fontSize: 16, fontWeight: "700", color: colors.ink },
  confirm: { gap: 12, marginTop: 12 },
  intro: {
    fontSize: 17,
    lineHeight: 24,
    color: colors.ink,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.hairlineStrong,
    backgroundColor: colors.surface,
  },
  send: {
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    borderRadius: 14,
    backgroundColor: colors.ink,
  },
  sendText: { color: "#fff", fontSize: 17, fontWeight: "600" },
  another: { minHeight: 44, alignItems: "center", justifyContent: "center" },
  anotherText: { fontSize: 16, fontWeight: "600", color: colors.ink },
  pressed: { opacity: 0.7 },
  search: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginTop: 12,
    paddingHorizontal: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.hairlineStrong,
    backgroundColor: colors.surface,
  },
  searchInput: { flex: 1, minHeight: 44, fontSize: 16, color: colors.ink },
  loading: { paddingVertical: 20 },
  person: { minHeight: 56, flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 8 },
  personText: { flex: 1, minWidth: 0 },
  personName: { fontSize: 16, fontWeight: "600", color: colors.ink },
  personSub: { fontSize: 13, color: colors.muted2, marginTop: 2 },
  none: { fontSize: 14, color: colors.muted, paddingVertical: 14 },
  error: { fontSize: 14, color: colors.rose, marginTop: 8 },
});
