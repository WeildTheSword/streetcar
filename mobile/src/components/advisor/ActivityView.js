import { useState } from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { Portrait } from "../character/Portrait";
import { HeroHeader } from "../kit";
import { PastelBackground } from "../PastelBackground";
import { Loadable } from "../ui";
import { Pill } from "./parts";
import { formatRelative } from "./format";
import { api } from "../../lib/api";
import { useLoad } from "../../lib/useLoad";
import { useNow } from "../../lib/useNow";
import { colors, type } from "../../theme";

/* ══ Activity ═══════════════════════════════════════════
   Today > Activity (A22), after the web's activity log page: the last 50
   things that happened on Streetcar, newest first, each with its kind, how
   long ago and when; the kind filters scroll sideways. */

const TYPES = [
  { value: "signup", label: "Sign-up", tone: "violet" },
  { value: "submission", label: "Submission", tone: "sky" },
  { value: "application", label: "Application", tone: "amber" },
  { value: "conversation", label: "Conversation", tone: "mint" },
  { value: "resume", label: "Resume", tone: "muted" },
  { value: "appointment", label: "Appointment", tone: "rose" },
];
const TYPE_BY_VALUE = Object.fromEntries(TYPES.map((kind) => [kind.value, kind]));
const FILTERS = [{ value: "all", label: "All activity" }, ...TYPES];

const loadLogs = () => api.logs();

/** "Dec 7, 9:18 AM" in the phone's time zone. */
const when = (iso) =>
  new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

function Event({ entry, now, first }) {
  const kind = TYPE_BY_VALUE[entry.type] ?? { label: entry.type, tone: "muted" };
  return (
    <View style={[styles.row, !first && styles.divided]}>
      <Portrait name={entry.actor} size={40} testID="activity-portrait" />
      <View style={styles.grow}>
        <View style={styles.titleRow}>
          <Text style={styles.name}>{entry.actor}</Text>
          <Pill tone={kind.tone}>{kind.label}</Pill>
        </View>
        <Text style={styles.detail}>{entry.detail}</Text>
        <Text style={styles.meta}>{`${formatRelative(entry.at, new Date(now))} · ${when(entry.at)}`}</Text>
      </View>
    </View>
  );
}

/** Today > Activity. `switcher` is the row of views, drawn under the heading. */
export function ActivityView({ switcher = null }) {
  const now = useNow();
  const logs = useLoad(loadLogs);
  const [kind, setKind] = useState("all");

  return (
    <View style={styles.page}>
      <PastelBackground />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={logs.loading && !!logs.data} onRefresh={logs.reload} />}
      >
        <View style={styles.hero}>
          <HeroHeader title="ACTIVITY." subline="THE LAST 50 THINGS THAT HAPPENED." />
          {switcher}
          <ScrollView
            testID="activity-filters"
            horizontal
            showsHorizontalScrollIndicator={false}
            accessibilityLabel="Show"
            contentContainerStyle={styles.chips}
            style={styles.chipStrip}
          >
            {FILTERS.map((filter) => {
              const selected = kind === filter.value;
              return (
                <Pressable
                  key={filter.value}
                  accessibilityRole="button"
                  accessibilityLabel={filter.label}
                  accessibilityState={{ selected }}
                  onPress={() => setKind(filter.value)}
                  style={[styles.chip, selected && styles.chipOn]}
                >
                  <Text style={[styles.chipText, selected && styles.chipTextOn]}>{filter.label}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        <Loadable loading={logs.loading} error={logs.error} data={logs.data} onRetry={logs.reload}>
          {(entries) => {
            const shown = entries.filter((entry) => kind === "all" || entry.type === kind);
            return (
              <View testID="activity-list" style={styles.card}>
                <View style={styles.cardHead}>
                  <Text style={type.eyebrow}>Activity</Text>
                  <Text style={styles.count}>
                    {kind === "all" ? `${entries.length} events` : `${shown.length} of ${entries.length} events`}
                  </Text>
                </View>
                {shown.length === 0 ? (
                  <Text style={styles.empty}>{entries.length === 0 ? "No activity yet." : "No activity of that kind."}</Text>
                ) : null}
                {shown.map((entry, i) => (
                  <Event key={`${entry.type}-${entry.at}-${i}`} entry={entry} now={now} first={i === 0} />
                ))}
              </View>
            );
          }}
        </Loadable>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.canvas },
  scroll: { flex: 1, backgroundColor: "transparent" },
  content: { padding: 16, paddingBottom: 40, gap: 16 },
  hero: { gap: 14, paddingBottom: 20, borderBottomWidth: 2, borderBottomColor: colors.ink },
  chipStrip: { marginHorizontal: -16 },
  chips: { gap: 8, paddingHorizontal: 16 },
  chip: {
    minHeight: 44,
    justifyContent: "center",
    paddingHorizontal: 16,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.hairlineStrong,
    backgroundColor: colors.surface,
  },
  chipOn: { borderWidth: 2, borderColor: colors.ink },
  chipText: { fontSize: 15, fontWeight: "500", color: colors.ink2 },
  chipTextOn: { fontWeight: "700", color: colors.ink },
  card: { backgroundColor: colors.surface, borderColor: colors.hairline, borderWidth: 1, borderRadius: 16, padding: 18 },
  cardHead: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", gap: 12, marginBottom: 4 },
  count: { fontSize: 13, color: colors.muted2 },
  empty: { fontSize: 14, color: colors.muted, paddingVertical: 8 },
  row: { flexDirection: "row", alignItems: "flex-start", gap: 12, paddingVertical: 12 },
  divided: { borderTopWidth: 1, borderTopColor: colors.hairline },
  grow: { flex: 1, minWidth: 0 },
  titleRow: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8 },
  name: { fontSize: 16, fontWeight: "600", color: colors.ink },
  detail: { marginTop: 3, fontSize: 14.5, lineHeight: 20, color: colors.ink2 },
  meta: { marginTop: 3, fontSize: 13, color: colors.muted2 },
});
