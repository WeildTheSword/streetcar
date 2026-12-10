import { useState } from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { Portrait } from "../character/Portrait";
import { useChat } from "../../lib/useChat";
import { ADVISING_ROOM, clockTime, countdownDigits, dayLabel, firstNameOf } from "../../lib/advisingMeeting";
import { colors } from "../../theme";

const SERIF = Platform.select({ ios: "Georgia", default: "serif" });
const live = colors.live;

/**
 * "Message <First>": opens the conversation with one student and goes to it.
 * `tone` is "green" (the pill) or "outline" (the hero).
 */
export function MessageStudent({ userId, first, tone = "outline" }) {
  const { openChat } = useChat();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const green = tone === "green";

  async function open() {
    setBusy(true);
    setError(null);
    try {
      const chat = await openChat({ userId });
      router.push(`/messages/${chat.id}`);
    } catch (failure) {
      setError(failure?.message || "Could not open the conversation.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={green ? null : styles.grow}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Message ${first}`}
        accessibilityState={{ disabled: busy }}
        disabled={busy}
        onPress={() => void open()}
        style={({ pressed }) => [styles.message, green ? styles.messageGreen : styles.messageOutline, pressed && styles.pressed]}
      >
        <Ionicons name="chatbubble-outline" size={18} color={green ? "#fff" : colors.ink} />
        {/* "Message Morgan" in half of a 390 pt row: a name that does not fit shrinks a little first */}
        <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={[styles.messageText, green && { color: "#fff" }]}>
          {green ? "Message" : `Message ${first}`}
        </Text>
      </Pressable>
      {error ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}

/**
 * The advisor's next meeting as a pill (A04): row one the student's face, who,
 * when and where beside Message; row two the countdown to the start, on its own
 * row so nothing is squeezed at 390 pt. `appointment` is a board entry
 * ({ studentId, studentName, startsAt }); `now` is in ms.
 */
export function NextMeetingPill({ appointment, now }) {
  const start = new Date(appointment.startsAt);
  const first = firstNameOf(appointment.studentName);
  const digits = countdownDigits(start, now);

  return (
    <View accessibilityLabel="Your next meeting" style={styles.pill}>
      <View testID="pill-who" style={styles.who}>
        <Portrait character={appointment.character ?? null} name={appointment.studentName} size={44} testID="pill-portrait" />
        <View style={styles.whoText}>
          <Text style={styles.meet}>
            Meet {first} at {clockTime(start)}
          </Text>
          <Text style={styles.where}>
            {dayLabel(start, now)} in {ADVISING_ROOM}
          </Text>
        </View>
        <MessageStudent userId={appointment.studentId} first={first} tone="green" />
      </View>
      <View testID="pill-time" style={styles.time}>
        {digits ? (
          <View accessible accessibilityRole="timer" accessibilityLabel={`Starts in ${digits}`} style={styles.countdown}>
            <Text style={styles.startsIn}>STARTS IN</Text>
            <View style={styles.digits}>
              {[...digits].map((ch, i) =>
                ch === ":" ? (
                  <Text key={`c${i}`} style={styles.colon}>
                    :
                  </Text>
                ) : (
                  <View key={`d${i}`} style={styles.tile}>
                    <Text style={styles.digit}>{ch}</Text>
                  </View>
                ),
              )}
            </View>
          </View>
        ) : (
          <View accessible accessibilityRole="timer" accessibilityLabel="Under way now" style={styles.now}>
            <View style={styles.nowDot} />
            <Text style={styles.nowText}>Now</Text>
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    gap: 12,
    padding: 14,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: live.line,
    backgroundColor: live.wash,
  },
  who: { flexDirection: "row", alignItems: "center", gap: 12 },
  whoText: { flex: 1, minWidth: 0 },
  meet: { fontFamily: SERIF, fontSize: 19, fontWeight: "700", color: live.ink },
  where: { fontSize: 14, color: live.text, marginTop: 2 },
  time: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 10 },
  countdown: { flexDirection: "row", alignItems: "center", gap: 8 },
  startsIn: { fontSize: 11, fontWeight: "700", letterSpacing: 1.6, color: "#3f6b55" },
  digits: { flexDirection: "row", alignItems: "center", gap: 3 },
  tile: {
    width: 20,
    height: 28,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: live.line,
    backgroundColor: "#fff",
    alignItems: "center",
    justifyContent: "center",
  },
  digit: { fontSize: 16, fontWeight: "800", color: live.ink, fontVariant: ["tabular-nums"] },
  colon: { fontSize: 15, fontWeight: "700", color: "#3f6b55" },
  now: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    height: 28,
    paddingHorizontal: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: live.line,
    backgroundColor: "#fff",
  },
  nowDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: live.go },
  nowText: { fontSize: 13.5, fontWeight: "700", color: live.ink },
  grow: { flex: 1 },
  message: {
    minHeight: 44,
    minWidth: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 16,
  },
  messageGreen: { borderRadius: 22, backgroundColor: live.deep },
  messageOutline: { borderRadius: 12, borderWidth: 1, borderColor: colors.hairlineStrong, backgroundColor: colors.surface },
  messageText: { fontSize: 15, fontWeight: "600", color: colors.ink, flexShrink: 1 },
  error: { fontSize: 12.5, lineHeight: 17, color: colors.rose, marginTop: 4 },
  pressed: { transform: [{ scale: 0.98 }] },
});
