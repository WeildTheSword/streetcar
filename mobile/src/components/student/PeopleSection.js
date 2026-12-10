import { Pressable, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { Body, Card, Eyebrow } from "../ui";
import { ConversationRow } from "../chat/ConversationRow";
import { ConcernsCard } from "./Concerns";
import { useChat } from "../../lib/useChat";
import { colors } from "../../theme";

/* ══ PeopleSection ═══════════════════════════════════════
   My Path's PEOPLE (S18, S21), after the web's PeopleColumn: the newest
   conversations from Messages, each opening its thread, then On your mind. */

/* how many of the newest conversations Latest replies shows */
const LATEST = 3;

const newestFirst = (list) => [...list].sort((a, b) => String(b.updatedAt ?? "").localeCompare(String(a.updatedAt ?? "")));

function LatestReplies({ conversations }) {
  let body;
  if (conversations === null) body = <Body muted>Loading your messages…</Body>;
  else if (conversations.length === 0) body = <Body muted>No conversations yet.</Body>;
  else {
    body = newestFirst(conversations)
      .slice(0, LATEST)
      .map((convo, i) => (
        <View key={convo.id} style={i > 0 && styles.divided}>
          <ConversationRow conversation={convo} onPress={() => router.push(`/messages/${convo.id}`)} />
        </View>
      ));
  }
  return (
    <Card style={styles.card}>
      <View style={styles.cardHead}>
        <Eyebrow style={{ flex: 1, marginBottom: 0 }}>Latest replies</Eyebrow>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Open Messages"
          onPress={() => router.navigate("/student/messages")}
          style={styles.open}
        >
          <Text style={styles.openText}>Open Messages</Text>
        </Pressable>
      </View>
      {body}
    </Card>
  );
}

/** `concerns` are the ones the portal holds (GET /students/{id}), shown until the student's own arrive. */
export function PeopleSection({ concerns = [] }) {
  const { conversations } = useChat();
  const fresh = (conversations ?? []).filter((c) => c.unreadCount > 0).length;
  return (
    <View testID="people-section" style={styles.section}>
      <View style={styles.head}>
        <Text accessibilityRole="header" style={styles.heading}>
          PEOPLE
        </Text>
        {fresh > 0 && (
          <Text style={styles.meta}>
            {fresh} new {fresh === 1 ? "reply" : "replies"}
          </Text>
        )}
      </View>
      <LatestReplies conversations={conversations ?? null} />
      <ConcernsCard concerns={concerns} />
    </View>
  );
}

const styles = StyleSheet.create({
  section: { marginTop: 24, gap: 12 },
  head: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", flexWrap: "wrap", gap: 8, marginBottom: 2 },
  heading: { fontSize: 34, lineHeight: 36, fontWeight: "900", letterSpacing: -1.4, color: colors.ink },
  meta: { flexShrink: 1, fontSize: 14, color: colors.muted },
  card: { marginBottom: 0 },
  cardHead: { flexDirection: "row", alignItems: "center", gap: 8 },
  open: { minHeight: 44, flexShrink: 0, justifyContent: "center" },
  openText: { fontSize: 14, fontWeight: "600", color: colors.burgundy },
  divided: { borderTopWidth: 1, borderTopColor: colors.hairline },
});
