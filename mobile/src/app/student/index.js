import { useCallback } from "react";
import { StyleSheet, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Body, Card, Eyebrow, Loadable, Screen, Title, styles as ui } from "../../components/ui";
import { api } from "../../lib/api";
import { useLoad } from "../../lib/useLoad";
import { useSession } from "../../lib/session";
import { colors } from "../../theme";

/** The student portal: career match, this week's actions, firms and recommended courses. */
export default function StudentHome() {
  const { session } = useSession();
  const load = useCallback(() => api.student(session.profileId), [session.profileId]);
  const { data, error, loading, reload } = useLoad(load);

  return (
    <Screen refreshing={loading && !!data} onRefresh={reload}>
      <Loadable loading={loading} error={error} data={data} onRetry={reload}>
        {(s) => (
          <>
            <Body muted>Welcome back, {session.displayName.split(" ")[0]}.</Body>

            <Card>
              <Eyebrow>Target role</Eyebrow>
              <View style={ui.row}>
                <Title style={{ flex: 1 }}>{s.targetRole}</Title>
                <View style={styles.match}>
                  <Text style={styles.matchValue}>{s.matchPercent}%</Text>
                  <Text style={styles.matchLabel}>match</Text>
                </View>
              </View>
              <View style={styles.bar}>
                <View style={[styles.barFill, { width: `${s.matchPercent}%` }]} />
              </View>
              <Body muted style={{ marginTop: 10 }}>{s.matchBasis}</Body>
              <Text style={styles.source}>{s.matchSource}</Text>
            </Card>

            {s.adjacentPaths?.length > 0 && (
              <Card>
                <Eyebrow>Adjacent paths</Eyebrow>
                {s.adjacentPaths.map((p) => (
                  <View key={p.title} style={[ui.row, { paddingVertical: 6 }]}>
                    <Body style={{ flex: 1 }}>{p.title}</Body>
                    <Text style={styles.fit}>{p.fitPercent}%</Text>
                  </View>
                ))}
              </Card>
            )}

            {s.weeklyActions?.length > 0 && (
              <Card>
                <Eyebrow>This week</Eyebrow>
                {s.weeklyActions.map((a) => (
                  <View key={a.title} style={[ui.row, { alignItems: "flex-start", paddingVertical: 6 }]}>
                    <Ionicons
                      name={a.done ? "checkmark-circle" : "ellipse-outline"}
                      size={20}
                      color={a.done ? colors.green : colors.muted2}
                    />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.itemTitle}>{a.title}</Text>
                      <Body muted style={{ fontSize: 13 }}>{a.detail}</Body>
                    </View>
                  </View>
                ))}
              </Card>
            )}

            {s.firms?.length > 0 && (
              <Card>
                <Eyebrow>Top firms</Eyebrow>
                {s.firms.map((f) => (
                  <View key={f.name} style={[ui.row, { paddingVertical: 6 }]}>
                    <View style={styles.mark}>
                      <Text style={styles.markText}>{f.mark}</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.itemTitle}>{f.name}</Text>
                      <Body muted style={{ fontSize: 13 }}>{f.subtitle}</Body>
                    </View>
                    {f.favorite && <Ionicons name="star" size={16} color={colors.brass} />}
                  </View>
                ))}
              </Card>
            )}

            {s.courses?.length > 0 && (
              <Card>
                <Eyebrow>Recommended courses</Eyebrow>
                {s.courses.map((c, i) => (
                  <View key={c.code}>
                    {i > 0 && <View style={ui.divider} />}
                    <View style={ui.row}>
                      <Text style={[styles.itemTitle, { flex: 1 }]}>
                        {c.code} · {c.title}
                      </Text>
                      <Text style={styles.fit}>{c.fit}</Text>
                    </View>
                    <Body muted style={{ fontSize: 13, marginTop: 2 }}>{c.why}</Body>
                    <Text style={styles.source}>
                      {c.instructor} · {c.meeting}
                    </Text>
                  </View>
                ))}
              </Card>
            )}
          </>
        )}
      </Loadable>
    </Screen>
  );
}

const styles = StyleSheet.create({
  match: { alignItems: "center" },
  matchValue: { fontSize: 26, fontWeight: "700", color: colors.green },
  matchLabel: { fontSize: 11, color: colors.muted2 },
  bar: { height: 6, borderRadius: 3, backgroundColor: colors.hairline, marginTop: 10, overflow: "hidden" },
  barFill: { height: 6, backgroundColor: colors.green },
  source: { fontSize: 11.5, color: colors.muted2, marginTop: 8 },
  fit: { fontSize: 14, fontWeight: "700", color: colors.burgundy },
  itemTitle: { fontSize: 14.5, fontWeight: "600", color: colors.ink },
  mark: {
    width: 36,
    height: 36,
    borderRadius: 8,
    backgroundColor: colors.ink,
    alignItems: "center",
    justifyContent: "center",
  },
  markText: { color: "#fff", fontWeight: "700", fontSize: 12 },
});
