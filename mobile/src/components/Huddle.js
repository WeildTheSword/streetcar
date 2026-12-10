import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Portrait } from "./character/Portrait";
import { clockTime, firstNameOf } from "../lib/advisingMeeting";
import { colors } from "../theme";

/* ══ Huddle ════════════════════════════════════════════════
   The live card of a session under way, the web's meeting pill
   (frontend/src/components/Huddle.jsx, variant "pill") drawn for every
   role on the phone (Decision 4; S24, S25, A12, A18, M10, M11): who is
   here or who you are waiting for, a LIVE timer counted from the start,
   the time it began, then Join huddle, or Mute, More options and Leave
   once you are in. An advisor given `onFinish` also gets Finish meeting.
   There is no audio: Mute only marks you as muted. */

const FACE = 40;
const pad = (n) => String(n).padStart(2, "0");

/** How long the session has run, "HH:MM:SS", never below zero. */
function elapsed(startsAt, now) {
  const seconds = Math.max(0, Math.floor((now - new Date(startsAt).getTime()) / 1000));
  return `${pad(Math.floor(seconds / 3600))}:${pad(Math.floor((seconds % 3600) / 60))}:${pad(seconds % 60)}`;
}

/* the time now, again every second, for the timer */
function useNow() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  return now;
}

/** The huddle card: `huddle` is GET /me/huddle's answer, `onToggle` joins or leaves,
 *  `onFinish` (an advisor's only) is handed the huddle by Finish meeting. */
export function Huddle({ huddle, onToggle, onFinish }) {
  const now = useNow();
  const [muted, setMuted] = useState(false);

  const joined = huddle.you.joined;
  const first = firstNameOf(huddle.with.name);
  const finish = onFinish && huddle.you.role === "ADVISOR";

  const toggle = () => {
    setMuted(false);
    onToggle();
  };

  return (
    <View style={styles.card} accessibilityLabel="Huddle" testID="huddle">
      <View style={styles.top}>
        <View style={styles.faces}>
          <Portrait character={huddle.with.character} name={huddle.with.name} size={FACE} testID="huddle-with" />
          {joined ? (
            <View style={[styles.you, muted ? styles.youMuted : null]}>
              <Portrait character={huddle.you.character} name="You" size={FACE} testID="huddle-you" />
            </View>
          ) : null}
        </View>
        <View style={styles.words}>
          <View style={styles.nameRow}>
            <Text style={styles.name} accessibilityRole="header">
              {huddle.with.joined ? `${first} is here` : `Waiting for ${first}`}
            </Text>
            <Text style={styles.timer} accessibilityRole="timer">{`LIVE ${elapsed(huddle.startsAt, now)}`}</Text>
          </View>
          <Text style={styles.since}>{`Session under way since ${clockTime(new Date(huddle.startsAt))}`}</Text>
        </View>
      </View>

      <View style={styles.keys}>
        {joined ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={muted ? "Unmute" : "Mute"}
            accessibilityState={{ selected: muted }}
            onPress={() => setMuted(!muted)}
            style={({ pressed }) => [styles.key, styles.round, muted ? styles.roundOn : null, pressed && styles.pressed]}
          >
            <Ionicons name={muted ? "mic-off" : "mic"} size={18} color={muted ? colors.surface : colors.live.ink} />
          </Pressable>
        ) : null}
        {joined ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="More options"
            onPress={() => {}}
            style={({ pressed }) => [styles.key, styles.round, pressed && styles.pressed]}
          >
            <Ionicons name="ellipsis-horizontal" size={20} color={colors.live.ink} />
          </Pressable>
        ) : null}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={joined ? "Leave" : "Join huddle"}
          onPress={toggle}
          style={({ pressed }) => [styles.key, styles.wide, pressed && styles.pressed]}
        >
          <Text style={styles.wideText}>{joined ? "Leave" : "Join huddle"}</Text>
        </Pressable>
        {finish ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Finish meeting"
            onPress={() => onFinish(huddle)}
            style={({ pressed }) => [styles.key, styles.finish, pressed && styles.pressed]}
          >
            <Ionicons name="checkmark" size={16} color={colors.surface} />
            <Text style={styles.wideText}>Finish meeting</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: 14,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: colors.live.line,
    backgroundColor: colors.live.wash,
  },
  top: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  faces: { flexDirection: "row", flexShrink: 0 },
  /* your face tucks in beside theirs once you are in */
  you: { marginLeft: -8, borderRadius: FACE / 2, borderWidth: 2, borderColor: colors.live.wash },
  youMuted: { opacity: 0.45 },
  words: { flex: 1, minWidth: 0 },
  /* the name and the timer share one row; the name wraps rather than being cut */
  nameRow: { flexDirection: "row", alignItems: "baseline", gap: 8 },
  name: { flex: 1, flexShrink: 1, fontSize: 19, lineHeight: 24, fontWeight: "800", color: colors.live.ink },
  timer: { flexShrink: 0, fontSize: 12.5, fontWeight: "700", letterSpacing: 1.5, color: colors.live.go, fontVariant: ["tabular-nums"] },
  since: { marginTop: 2, fontSize: 14, lineHeight: 19, color: colors.live.text },
  /* the buttons have their own row, and wrap before any would shrink under 44 pt */
  keys: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 12 },
  key: {
    minWidth: 44,
    minHeight: 44,
    flexShrink: 0,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
  },
  round: { width: 44, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.live.line },
  roundOn: { backgroundColor: colors.live.ink, borderColor: colors.live.ink },
  wide: { flexGrow: 1, paddingHorizontal: 16, backgroundColor: colors.live.deep },
  finish: { flexDirection: "row", gap: 6, paddingHorizontal: 16, backgroundColor: colors.ink },
  wideText: { fontSize: 15, fontWeight: "600", color: colors.surface },
  pressed: { transform: [{ scale: 0.96 }] },
});
