import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Loadable, Screen, styles as ui } from "../ui";
import { api } from "../../lib/api";
import { useLoad } from "../../lib/useLoad";
import { colors } from "../../theme";
import { Empty, Initials, PageHead, Panel, Pill, text } from "./parts";
import { formatDateTime, formatRelative, initialsOf } from "./format";

const load = () => api.logs();

const TYPES = [
  { value: "signup", label: "Sign-up", tone: "violet" },
  { value: "submission", label: "Submission", tone: "sky" },
  { value: "application", label: "Application", tone: "amber" },
  { value: "conversation", label: "Conversation", tone: "mint" },
  { value: "resume", label: "Resume", tone: "muted" },
  { value: "appointment", label: "Appointment", tone: "rose" },
];
const TYPE_BY_VALUE = Object.fromEntries(TYPES.map((t) => [t.value, t]));
const FILTERS = [{ value: "all", label: "All activity" }, ...TYPES];

/** Logs: recent activity across Streetcar, newest first, filterable by kind. */
export function AdvisorLogsPage() {
  const { data, error, loading, reload } = useLoad(load);
  const [type, setType] = useState("all");
  const now = new Date();

  return (
    <Screen refreshing={loading && !!data} onRefresh={reload}>
      <PageHead title="Logs" lede="The last 50 things that happened on Streetcar, newest first." />
      <View style={styles.chips}>
        {FILTERS.map((f) => (
          <Pressable
            key={f.value}
            accessibilityRole="button"
            accessibilityState={{ selected: type === f.value }}
            accessibilityLabel={`Show ${f.label}`}
            onPress={() => setType(f.value)}
            style={[styles.chip, type === f.value && styles.chipOn]}
          >
            <Text style={[styles.chipText, type === f.value && { color: "#fff" }]}>{f.label}</Text>
          </Pressable>
        ))}
      </View>
      <Loadable loading={loading} error={error} data={data} onRetry={reload}>
        {(entries) => {
          const shown = entries.filter((e) => type === "all" || e.type === type);
          return (
            <Panel title="Activity" meta={type === "all" ? `${entries.length} events` : `${shown.length} of ${entries.length} events`}>
              {shown.length === 0 && <Empty>{entries.length === 0 ? "No activity yet." : "No activity of that kind."}</Empty>}
              {shown.map((entry, i) => {
                const kind = TYPE_BY_VALUE[entry.type] ?? { label: entry.type, tone: "muted" };
                return (
                  <View key={`${entry.type}-${entry.at}-${i}`}>
                    {i > 0 && <View style={ui.divider} />}
                    <View style={ui.row}>
                      <Initials>{initialsOf(entry.actor)}</Initials>
                      <View style={{ flex: 1, gap: 2 }}>
                        <Text style={text.itemTitle}>{entry.actor}</Text>
                        <Pill tone={kind.tone}>{kind.label}</Pill>
                        <Text style={text.sub}>{entry.detail}</Text>
                        <Text style={text.meta}>
                          {formatRelative(entry.at, now)} · {formatDateTime(entry.at)}
                        </Text>
                      </View>
                    </View>
                  </View>
                );
              })}
            </Panel>
          );
        }}
      </Loadable>
    </Screen>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  chip: { borderWidth: 1, borderColor: colors.hairlineStrong, borderRadius: 16, paddingHorizontal: 12, paddingVertical: 6, backgroundColor: colors.surface },
  chipOn: { backgroundColor: colors.ink, borderColor: colors.ink },
  chipText: { fontSize: 13, color: colors.ink },
});
