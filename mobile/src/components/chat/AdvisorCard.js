import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { Portrait } from "../character/Portrait";
import { SunArt } from "../kit";
import { clockTime, dayLabel, nextMeeting } from "../../lib/advisingMeeting";
import { useChat } from "../../lib/useChat";
import { colors } from "../../theme";

/**
 * The next session with one advisor, from the student's appointments (S42, S43):
 * "Next session: today at 11:30 AM", else "No session booked yet.". With `link`,
 * the way to Advising sessions on My Path sits under it.
 */
export function NextSessionStrip({ appointments, advisorId, link = false }) {
  const next = nextMeeting((appointments ?? []).filter((a) => a.withId === advisorId));
  return (
    <View testID="next-session" style={styles.strip}>
      <View style={styles.stripRow}>
        <View style={styles.calendar}>
          <Ionicons name="calendar-outline" size={18} color="#fff" />
        </View>
        <Text style={styles.next}>
          {next ? `Next session: ${dayLabel(next.start)} at ${clockTime(next.start)}` : "No session booked yet."}
        </Text>
      </View>
      {link ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Advising sessions on My Path"
          onPress={() => router.push({ pathname: "/student", params: { section: "sessions" } })}
          style={({ pressed }) => [styles.link, pressed && styles.pressed]}
        >
          <Text style={styles.linkText}>Advising sessions on My Path</Text>
          <Ionicons name="arrow-forward" size={16} color={colors.ink} />
        </Pressable>
      ) : null}
    </View>
  );
}

/**
 * A student's advisor under Messages > Advisors (S42), as the web's AdvisorCard:
 * the eyebrow, their name in heavy caps, the subtitle, the next session and the
 * way to Advising sessions on My Path. Before any conversation exists
 * (`conversationId` null), Message opens one and goes to it.
 */
export function AdvisorCard({ advisor, appointments, conversationId }) {
  const { openChat } = useChat();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function open() {
    setBusy(true);
    setFailed(false);
    try {
      const summary = await openChat({ userId: advisor.userId });
      router.push(`/messages/${summary.id}`);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <View testID="advisor-card" style={styles.wrap}>
      <View style={styles.card}>
        <View style={styles.art}>
          <SunArt size={64} />
        </View>
        <View style={styles.who}>
          <View style={styles.portrait}>
            <Portrait character={advisor.character} name={advisor.name} size={84} />
          </View>
          <View style={styles.names}>
            <Text style={styles.eyebrow}>Your advisor</Text>
            <Text numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.6} style={styles.name}>
              {`${advisor.name.toUpperCase()}.`}
            </Text>
          </View>
        </View>
        {advisor.subtitle ? <Text style={styles.subtitle}>{advisor.subtitle}</Text> : null}
        {conversationId == null ? (
          <View style={styles.messageRow}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Message"
              accessibilityState={{ disabled: busy }}
              disabled={busy}
              onPress={() => void open()}
              style={({ pressed }) => [styles.message, busy && styles.busy, pressed && styles.pressed]}
            >
              <Ionicons name="chatbox-outline" size={16} color={colors.ink} />
              <Text style={styles.messageText}>Message</Text>
            </Pressable>
            {failed ? (
              <Text accessibilityRole="alert" style={styles.error}>
                Could not open the chat.
              </Text>
            ) : null}
          </View>
        ) : null}
      </View>
      <NextSessionStrip appointments={appointments} advisorId={advisor.userId} link />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 12 },
  card: {
    position: "relative",
    backgroundColor: colors.surface,
    borderColor: colors.hairline,
    borderWidth: 1,
    borderRadius: 10,
    padding: 16,
    gap: 10,
  },
  art: { position: "absolute", top: -6, right: 4 },
  who: { flexDirection: "row", alignItems: "center", gap: 14 },
  portrait: { borderRadius: 46, borderWidth: 4, borderColor: "#fff" },
  names: { flex: 1, minWidth: 0 },
  eyebrow: { fontSize: 11, fontWeight: "600", letterSpacing: 1.4, textTransform: "uppercase", color: colors.muted2 },
  name: { marginTop: 4, fontSize: 30, lineHeight: 30, fontWeight: "900", letterSpacing: -1, color: colors.ink },
  subtitle: { fontSize: 15, lineHeight: 21, color: colors.ink2 },
  messageRow: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 10 },
  message: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.hairlineStrong,
    backgroundColor: colors.surface,
  },
  messageText: { fontSize: 15, fontWeight: "600", color: colors.ink },
  busy: { opacity: 0.6 },
  error: { fontSize: 13, color: colors.rose },
  strip: { gap: 12, borderRadius: 14, borderWidth: 1, borderColor: colors.live.line, backgroundColor: "#eef6f0", padding: 14 },
  stripRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  calendar: { width: 40, height: 40, borderRadius: 10, alignItems: "center", justifyContent: "center", backgroundColor: colors.live.deep },
  next: { flex: 1, fontSize: 17, fontWeight: "700", color: colors.live.ink },
  link: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.live.line,
    backgroundColor: colors.surface,
    paddingHorizontal: 16,
  },
  linkText: { fontSize: 15, fontWeight: "600", color: colors.ink },
  pressed: { opacity: 0.7 },
});
