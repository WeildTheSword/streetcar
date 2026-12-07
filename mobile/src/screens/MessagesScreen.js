import { useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { ChatAvatar } from "../components/chat/ChatAvatar";
import { Body, Button, Card, Screen, Title, styles as ui } from "../components/ui";
import { listTime, ROLE_LABEL } from "../lib/chatTime";
import { useChat } from "../lib/useChat";
import { colors } from "../theme";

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

/** Messages: every conversation of the signed-in person, newest first. The same for every role. */
export default function MessagesScreen() {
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

const styles = StyleSheet.create({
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
