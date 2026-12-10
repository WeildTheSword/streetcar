import { ScrollView, StyleSheet, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Portrait } from "../character/Portrait";
import { StartHuddleButton } from "../huddle/StartHuddleButton";
import { clockTime } from "../../lib/advisingMeeting";
import { colors, type } from "../../theme";

const STATE_LABEL = { next: "Next", live: "In session" };

const plural = (n) => `${n} session${n === 1 ? "" : "s"}`;

/**
 * Every session today in time order (A04): TODAY with the count, then a strip
 * that scrolls sideways, the done ones ticked and struck through, the next (or
 * live) one outlined. An advisor can start a huddle with anyone at any time, so
 * every session but the live one has Start huddle. `sessions` are board entries
 * with `done`, sorted by the screen.
 */
export function TodayStrip({ sessions, nextId, liveId, onStarted }) {
  return (
    <View style={styles.wrap}>
      <View style={styles.head}>
        <Text style={type.eyebrow}>Today</Text>
        {sessions.length > 0 ? <Text style={styles.count}>{plural(sessions.length)}</Text> : null}
      </View>
      {sessions.length === 0 ? (
        <Text style={styles.empty}>No sessions booked today.</Text>
      ) : (
        <ScrollView
          testID="today-strip"
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.strip}
          accessibilityLabel="Today's sessions"
        >
          {sessions.map((session) => {
            const state = session.done ? "done" : session.id === liveId ? "live" : session.id === nextId ? "next" : "later";
            const ringed = state === "next" || state === "live";
            return (
              <View key={session.id} testID={`strip-session-${session.id}`} style={[styles.item, ringed ? styles.ringed : styles.plain]}>
                {session.done ? (
                  <View accessible accessibilityLabel="Done" style={styles.tick}>
                    <Ionicons name="checkmark" size={14} color="#fff" />
                  </View>
                ) : (
                  <View style={[styles.circle, ringed && { borderColor: colors.live.deep }]} />
                )}
                <Text style={[styles.time, session.done && styles.muted]}>{clockTime(new Date(session.startsAt))}</Text>
                <Portrait character={session.character ?? null} size={30} testID={`strip-portrait-${session.id}`} />
                <Text numberOfLines={1} style={[styles.name, session.done && styles.struck]}>
                  {session.studentName}
                </Text>
                {STATE_LABEL[state] ? <Text style={styles.state}>{STATE_LABEL[state]}</Text> : null}
                {state !== "live" ? <StartHuddleButton userId={session.studentId} onStarted={onStarted} size="icon" /> : null}
              </View>
            );
          })}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 8 },
  head: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between" },
  count: { fontSize: 13, color: colors.muted },
  empty: { fontSize: 13.5, color: colors.muted },
  strip: { gap: 8, paddingRight: 16 },
  item: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    minHeight: 56,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
    backgroundColor: colors.surface,
  },
  plain: { borderWidth: 1, borderColor: colors.hairline },
  ringed: { borderWidth: 2, borderColor: colors.live.deep },
  tick: { width: 22, height: 22, borderRadius: 11, backgroundColor: "#1f9d6b", alignItems: "center", justifyContent: "center" },
  circle: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: colors.hairlineStrong },
  time: { fontSize: 14, fontWeight: "700", color: colors.ink2, fontVariant: ["tabular-nums"] },
  muted: { color: colors.muted },
  name: { fontSize: 14, fontWeight: "500", color: colors.ink, maxWidth: 150 },
  struck: { color: colors.muted, textDecorationLine: "line-through" },
  state: { fontSize: 12, fontWeight: "600", color: colors.live.go },
});
