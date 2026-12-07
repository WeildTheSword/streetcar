import { useCallback } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Body, Card, Eyebrow, Loadable, Screen, styles as ui } from "../../components/ui";
import { GoalCard } from "../../components/GoalCard";
import { PathDeck, dealPaths, firmsByLikelihood } from "../../components/PathDeck";
import { WeekStack } from "../../components/WeekStack";
import { api } from "../../lib/api";
import { useLoad } from "../../lib/useLoad";
import { colons } from "../../lib/prose";
import { useGoal } from "../../lib/useGoal";
import { useSession } from "../../lib/session";
import { colors } from "../../theme";

/* bars of five for a course's fit letter: A+ fills them all */
const FIT_BARS = { "A+": 5, A: 4, "A-": 3, "A−": 3, "B+": 2, B: 2, "B-": 1, "B−": 1 };
const fitBars = (letter) => FIT_BARS[letter] ?? 1;

/** The goal card, then the roles by current fit with the goal's role marked. */
function Goal({ portal, profileId }) {
  const firms = firmsByLikelihood(portal.firms);
  const [goal, setGoal] = useGoal(profileId, { role: portal.targetRole, company: firms[0]?.name ?? "" });
  return (
    <>
      <GoalCard
        goal={goal}
        roles={dealPaths(portal).map((c) => c.title)}
        companies={firms.map((f) => f.name)}
        onChange={setGoal}
      />
      {/* the target role and the paths next to it, one card at a time */}
      <PathDeck portal={portal} goalRole={goal.role} />
    </>
  );
}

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

            {/* first, what they are aiming for, theirs to set */}
            <Goal portal={s} profileId={session.profileId} />

            {/* this week's tasks, folded into a stack that opens into a list */}
            {s.weeklyActions?.length > 0 && <WeekStack actions={s.weeklyActions} />}

            {/* the top firms are in the target role's card, likeliest first */}

            {s.courses?.length > 0 && (
              <Card>
                <Eyebrow>Recommended courses</Eyebrow>
                <Body muted style={styles.fitNote}>Bars show how well each fits your target role.</Body>
                {s.courses.map((c, i) => (
                  <View key={c.code}>
                    {i > 0 && <View style={ui.divider} />}
                    <View style={ui.row}>
                      <Text style={[styles.itemTitle, { flex: 1 }]}>
                        {c.code} · {c.title}
                      </Text>
                      {/* how well it fits the target role, as a meter: the API's
                          letter (A+ best) would read as a grade */}
                      <View
                        accessible
                        accessibilityLabel={`Fit for your target role: ${fitBars(c.fit)} of 5`}
                        style={styles.meter}
                      >
                        {[1, 2, 3, 4, 5].map((n) => (
                          <View key={n} style={[styles.fitBar, n <= fitBars(c.fit) && styles.fitBarOn]} />
                        ))}
                      </View>
                    </View>
                    <Body muted style={{ fontSize: 13, marginTop: 2 }}>{colons(c.why)}</Body>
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
  source: { fontSize: 11.5, color: colors.muted2, marginTop: 8 },
  meter: { flexDirection: "row", gap: 3, paddingTop: 4 },
  fitBar: { width: 6, height: 14, borderRadius: 2, backgroundColor: "#e6e5e0" },
  fitBarOn: { backgroundColor: colors.green },
  fitNote: { fontSize: 13, marginTop: -4, marginBottom: 8 },
  itemTitle: { fontSize: 14.5, fontWeight: "600", color: colors.ink },
});
