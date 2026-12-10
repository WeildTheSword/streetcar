import { Pressable, StyleSheet, Text, View } from "react-native";
import { ChatAvatar } from "./ChatAvatar";
import { listTime, ROLE_LABEL } from "../../lib/chatTime";
import { colors } from "../../theme";

/**
 * One conversation in a Messages list (S38, the web's ConversationList row):
 * who it is with, an ADVISOR tag on an advisor, their subtitle, what was last
 * said and when, and a dot while something is unread.
 */
export function ConversationRow({ conversation, onPress }) {
  const { other, lastMessage, unreadCount } = conversation;
  const unread = unreadCount > 0;
  const preview = lastMessage ? `${lastMessage.mine ? "You: " : ""}${lastMessage.body}` : "No messages yet";
  return (
    <Pressable
      testID="conversation-row"
      accessibilityRole="button"
      accessibilityLabel={`${other.name}${unread ? ", unread" : ""}`}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <ChatAvatar person={other} size={52} />
      <View style={styles.text}>
        <View style={styles.top}>
          {unread ? <View testID="unread-dot" style={styles.dot} /> : null}
          <Text style={[styles.name, unread && styles.nameUnread]} numberOfLines={1}>
            {other.name}
          </Text>
          {other.role === "ADVISOR" ? (
            <Text testID="role-tag" style={styles.tag}>
              Advisor
            </Text>
          ) : null}
          <Text style={[styles.time, unread && styles.timeUnread]}>{lastMessage ? listTime(lastMessage.sentAt) : ""}</Text>
        </View>
        <Text style={styles.subtitle} numberOfLines={1}>
          {other.subtitle || ROLE_LABEL[other.role] || ""}
        </Text>
        <Text style={[styles.preview, unread && styles.previewUnread]} numberOfLines={1}>
          {preview}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "flex-start", gap: 12, paddingVertical: 12, minHeight: 44 },
  pressed: { opacity: 0.7 },
  text: { flex: 1, minWidth: 0 },
  top: { flexDirection: "row", alignItems: "center", gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.burgundy },
  name: { flexShrink: 1, fontSize: 16, fontWeight: "600", color: colors.ink },
  nameUnread: { fontWeight: "800" },
  tag: {
    flexShrink: 0,
    overflow: "hidden",
    borderRadius: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
    backgroundColor: "rgba(14,165,233,0.12)",
    color: "#0369a1",
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1.2,
    textTransform: "uppercase",
  },
  time: { marginLeft: "auto", flexShrink: 0, fontSize: 12, color: colors.muted2, fontVariant: ["tabular-nums"] },
  timeUnread: { color: colors.burgundy, fontWeight: "700" },
  subtitle: { marginTop: 2, fontSize: 13, color: colors.muted2 },
  preview: { marginTop: 3, fontSize: 14, color: colors.muted },
  previewUnread: { color: colors.ink, fontWeight: "600" },
});
