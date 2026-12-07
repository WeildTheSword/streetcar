import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { BackButton } from "../components/BackButton";
import { ChatAvatar } from "../components/chat/ChatAvatar";
import { Body, Card, ErrorText, Field, Screen, Title, styles as ui } from "../components/ui";
import { chatApi } from "../lib/chatApi";
import { ROLE_LABEL } from "../lib/chatTime";
import { useChat } from "../lib/useChat";
import { colors } from "../theme";

const DEBOUNCE_MS = 250;

/** New message: search the people you may message and open a conversation with one. */
export default function NewMessageScreen() {
  const { openChat } = useChat();
  const [query, setQuery] = useState("");
  const [people, setPeople] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    let current = true;
    const timer = setTimeout(() => {
      chatApi
        .contacts(query)
        .then((list) => current && (setPeople(list), setError(null)))
        .catch((e) => current && setError(e.message));
    }, DEBOUNCE_MS);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [query]);

  async function choose(person) {
    try {
      const chat = await openChat({ userId: person.userId });
      router.replace(`/messages/${chat.id}`);
    } catch (e) {
      setError(e.message);
    }
  }

  return (
    <Screen>
      <BackButton />
      <Title>New message</Title>
      <Field label="To" placeholder="Search by name" value={query} onChangeText={setQuery} autoCapitalize="none" autoCorrect={false} style={{ marginBottom: 0 }} />
      <ErrorText>{error}</ErrorText>
      {people && people.length === 0 && (
        <Body muted>No one matches that search.</Body>
      )}
      {people && people.length > 0 && (
        <Card>
          {people.map((p, i) => (
            <View key={p.userId}>
              {i > 0 && <View style={ui.divider} />}
              <Pressable accessibilityRole="button" accessibilityLabel={`Message ${p.name}`} onPress={() => choose(p)} style={ui.row}>
                <ChatAvatar person={p} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.name}>{p.name}</Text>
                  <Text style={styles.sub} numberOfLines={1}>
                    {[ROLE_LABEL[p.role], p.subtitle].filter(Boolean).join(" · ")}
                  </Text>
                </View>
              </Pressable>
            </View>
          ))}
        </Card>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  name: { fontSize: 15, fontWeight: "500", color: colors.ink },
  sub: { fontSize: 12.5, color: colors.muted, marginTop: 2 },
});
