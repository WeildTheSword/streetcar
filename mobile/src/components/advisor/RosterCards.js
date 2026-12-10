import { Pressable, StyleSheet, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Portrait } from "../character/Portrait";
import { StartHuddleButton } from "../huddle/StartHuddleButton";
import { colors, radius } from "../../theme";

/* the six counts of a card, as the web roster's columns, in its order (A23) */
const COUNTS = [
  { label: "Class", value: (row) => row.classYear ?? "-" },
  { label: "Profiles", value: (row) => row.submissions },
  { label: "Apps", value: (row) => row.applications },
  { label: "Offers", value: (row) => row.offers },
  { label: "Sessions", value: (row) => row.appointments },
  { label: "Talks", value: (row) => row.conversations },
];

/** "Resume: On file" or "Resume: None", the web roster's Resume column as a pill. */
function ResumePill({ onFile }) {
  return (
    <View style={[styles.pill, onFile ? styles.pillMint : styles.pillMuted]}>
      <Text style={[styles.pillText, { color: onFile ? MINT_INK : colors.muted }]}>
        {"Resume: "}
        <Text>{onFile ? "On file" : "None"}</Text>
      </Text>
    </View>
  );
}

/** One student: face, name and email, Start huddle, the resume pill and the six counts. */
function RosterCard({ row, onOpen }) {
  const open = () => onOpen(row.id);
  return (
    <Pressable accessible={false} testID={`roster-card-${row.id}`} onPress={open} style={styles.card}>
      <View style={styles.top}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Open ${row.name}`}
          onPress={open}
          style={styles.who}
        >
          <Portrait character={row.character ?? null} name={row.name} size={44} testID={`roster-face-${row.id}`} />
          <View style={styles.names}>
            <Text style={styles.name}>{row.name}</Text>
            <Text numberOfLines={1} style={styles.email}>
              {row.email}
            </Text>
          </View>
        </Pressable>
        <StartHuddleButton userId={row.id} size="icon" />
        <Ionicons name="chevron-forward" size={18} color={colors.muted2} />
      </View>
      <View style={styles.pills}>
        <ResumePill onFile={!!row.resume} />
      </View>
      <View style={styles.counts}>
        {COUNTS.map((count) => {
          const value = String(count.value(row));
          return (
            <View key={count.label} accessible accessibilityLabel={`${count.label}, ${value}`} style={styles.count}>
              <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={styles.countValue}>
                {value}
              </Text>
              <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={styles.countLabel}>
                {count.label}
              </Text>
            </View>
          );
        })}
      </View>
    </Pressable>
  );
}

/**
 * The roster as cards (A23): the web's table, one card per row of
 * GET /advisor/reports/students. A card opens the student's record through
 * `onOpen(id)`; its icon button starts a huddle with that student instead.
 */
export function RosterCards({ rows, onOpen }) {
  return (
    <View style={styles.list}>
      {rows.map((row) => (
        <RosterCard key={row.id} row={row} onOpen={onOpen} />
      ))}
    </View>
  );
}

const MINT_INK = "#0b7a55";

const styles = StyleSheet.create({
  list: { gap: 12 },
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.hairline,
    borderWidth: 1,
    borderRadius: radius,
    padding: 16,
    gap: 12,
  },
  top: { flexDirection: "row", alignItems: "center", gap: 10 },
  who: { flex: 1, minHeight: 44, flexDirection: "row", alignItems: "center", gap: 12 },
  names: { flex: 1, minWidth: 0 },
  name: { fontSize: 16, fontWeight: "700", color: colors.ink },
  email: { fontSize: 13.5, color: colors.muted, marginTop: 1 },
  pills: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  pill: { borderRadius: 6, paddingHorizontal: 9, paddingVertical: 4 },
  pillMint: { backgroundColor: "#dcf5ea" },
  pillMuted: { backgroundColor: colors.hairline },
  pillText: { fontSize: 13, fontWeight: "600" },
  counts: {
    flexDirection: "row",
    borderTopWidth: 1,
    borderTopColor: colors.hairline,
    paddingTop: 12,
    gap: 4,
  },
  count: { flex: 1, minWidth: 0 },
  countValue: { fontSize: 17, fontWeight: "800", color: colors.ink, fontVariant: ["tabular-nums"] },
  countLabel: { fontSize: 12, color: colors.muted, marginTop: 1 },
});
