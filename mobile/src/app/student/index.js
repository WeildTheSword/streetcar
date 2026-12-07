import { useCallback } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Body, Card, Eyebrow, Loadable, Screen, styles as ui } from "../../components/ui";
import { PathDeck } from "../../components/PathDeck";
import { WeekStack } from "../../components/WeekStack";
import { api } from "../../lib/api";
import { useLoad } from "../../lib/useLoad";
import { useSession } from "../../lib/session";
import { colors } from "../../theme";

/** The student portal: the deck of paths (with the firms likeliest to take you), this week's actions and recommended courses. */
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

            {/* the target role and the paths next to it, one card at a time */}
            <PathDeck portal={s} />

            {/* this week's tasks, folded into a stack that opens into a list */}
            {s.weeklyActions?.length > 0 && <WeekStack actions={s.weeklyActions} />}

            {/* the top firms are in the target role's card, likeliest first */}

            {s.courses?.length > 0 && (
              <Card>
                <Eyebrow>Recommended courses</Eyebrow>
                <Body muted style={styles.fitNote}>Ranked by how well each fits your target role.</Body>
                {s.courses.map((c, i) => (
                  <View key={c.code}>
                    {i > 0 && <View style={ui.divider} />}
                    <View style={ui.row}>
                      <Text style={[styles.itemTitle, { flex: 1 }]}>
                        {c.code} · {c.title}
                      </Text>
                      {/* how well it fits the target role, A+ best; not a grade */}
                      <View accessible accessibilityLabel={`${c.fit} fit for your target role`} style={styles.fitPill}>
                        <Text style={styles.fit}>{c.fit}</Text>
                        <Text style={styles.fitWord}>fit</Text>
                      </View>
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
  fit: { fontSize: 13, fontWeight: "700", color: colors.burgundy },
  fitWord: { fontSize: 11, color: colors.muted },
  fitPill: { flexDirection: "row", alignItems: "baseline", gap: 3, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 99, backgroundColor: "#f4efe9" },
  fitNote: { fontSize: 13, marginTop: -4, marginBottom: 8 },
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
