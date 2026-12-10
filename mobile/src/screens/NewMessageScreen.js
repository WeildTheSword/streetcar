import { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { ChatAvatar } from "../components/chat/ChatAvatar";
import { ErrorText } from "../components/ui";
import { chatApi } from "../lib/chatApi";
import { ROLE_LABEL } from "../lib/chatTime";
import { useSession } from "../lib/session";
import { useChat } from "../lib/useChat";
import { colors } from "../theme";

/* a short wait so typing does not send one request per letter */
const DEBOUNCE_MS = 200;
const MESSAGES_TAB = { STUDENT: "/student/messages", ADVISOR: "/advisor/messages", ALUMNI: "/alumni" };

/**
 * New message (S45, A40, M06), a full-height sheet with the keyboard up: search
 * the people you may write to by name or school, pick one, and the thread opens.
 */
export default function NewMessageScreen() {
  const { session } = useSession();
  const { openChat } = useChat();
  const [query, setQuery] = useState("");
  const [people, setPeople] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    let current = true;
    const timer = setTimeout(
      () => {
        chatApi
          .contacts(query)
          .then((list) => current && (setPeople(list), setError(null)))
          .catch(() => current && setError("Could not load people. Please try again."));
      },
      query ? DEBOUNCE_MS : 0,
    );
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [query]);

  async function choose(person) {
    try {
      const chat = await openChat({ userId: person.userId });
      router.replace(`/messages/${chat.id}`);
    } catch {
      setError("Could not open that conversation. Please try again.");
    }
  }

  function close() {
    if (router.canGoBack()) router.back();
    else router.replace(MESSAGES_TAB[session?.role] ?? "/");
  }

  return (
    <View style={styles.sheet}>
      <View style={styles.grabber} />
      <View style={styles.top}>
        <Text accessibilityRole="header" style={styles.title}>
          New message
        </Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={close} style={styles.close}>
          <Ionicons name="close" size={22} color={colors.ink} />
        </Pressable>
      </View>
      <Text style={styles.lede}>Search by name or school, then choose who to write to.</Text>
      <View style={styles.search}>
        <TextInput
          accessibilityLabel="Search people"
          placeholder="Search people"
          placeholderTextColor={colors.muted2}
          value={query}
          onChangeText={setQuery}
          autoFocus
          autoCapitalize="none"
          autoCorrect={false}
          style={styles.input}
        />
        <Ionicons name="search-outline" size={20} color={colors.muted2} />
      </View>
      <ErrorText>{error}</ErrorText>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.list} keyboardShouldPersistTaps="handled">
        {people?.map((p) => (
          <Pressable
            key={p.userId}
            accessibilityRole="button"
            accessibilityLabel={`Message ${p.name}`}
            onPress={() => choose(p)}
            style={({ pressed }) => [styles.person, pressed && styles.pressed]}
          >
            <ChatAvatar person={p} size={44} />
            <View style={styles.personText}>
              <Text style={styles.name} numberOfLines={1}>
                {p.name}
              </Text>
              <Text style={styles.sub} numberOfLines={2}>
                {[ROLE_LABEL[p.role], p.subtitle].filter(Boolean).join(" · ")}
              </Text>
            </View>
          </Pressable>
        ))}
        {people && people.length === 0 ? <Text style={styles.none}>No one by that name or school.</Text> : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: { flex: 1, backgroundColor: colors.surface, paddingHorizontal: 20, paddingTop: 8 },
  grabber: { alignSelf: "center", width: 40, height: 5, borderRadius: 3, backgroundColor: colors.hairlineStrong, marginBottom: 12 },
  top: { flexDirection: "row", alignItems: "center", gap: 12 },
  title: { flex: 1, fontSize: 26, fontWeight: "800", letterSpacing: -0.8, color: colors.ink },
  close: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: "#efece6" },
  lede: { marginTop: 6, marginBottom: 16, fontSize: 15, lineHeight: 21, color: colors.muted },
  search: {
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 16,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.hairlineStrong,
    backgroundColor: colors.surface,
    marginBottom: 8,
  },
  input: { flex: 1, minHeight: 44, fontSize: 17, color: colors.ink },
  list: { paddingBottom: 40, gap: 2 },
  person: { minHeight: 56, flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 8, paddingVertical: 8, borderRadius: 12 },
  pressed: { backgroundColor: colors.sidebar },
  personText: { flex: 1, minWidth: 0 },
  name: { fontSize: 16, fontWeight: "600", color: colors.ink },
  sub: { marginTop: 2, fontSize: 13.5, color: colors.muted },
  none: { paddingHorizontal: 8, paddingVertical: 16, fontSize: 14, color: colors.muted },
});
