import { useCallback } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Body, Card, Eyebrow, Loadable, Screen, styles as ui } from "../../components/ui";
import { GoalCard } from "../../components/GoalCard";
import { PathDeck, dealPaths, firmsByLikelihood } from "../../components/PathDeck";
import { WeekStack } from "../../components/WeekStack";
import { Effect } from "../../components/Effect";
import { ScrollFade } from "../../components/ScrollFade";
import { HeartButton } from "../../components/HeartButton";
import {
  AdvisingMeetingCard,
  AlumniConversationsCard,
  ConcernsCard,
  MoreCard,
  StrategiesCard,
} from "../../components/student/PortalExtras";
import { RmpLine } from "../../components/RmpLine";
import { api } from "../../lib/api";
import { useLoad } from "../../lib/useLoad";
import { colons } from "../../lib/prose";
import { SaveError } from "../../components/SaveError";
import { useGoal } from "../../lib/useGoal";
import { useSchedule } from "../../lib/useSchedule";
import { useSession } from "../../lib/session";
import { useCharacter } from "../../lib/useCharacter";
import { CharacterFigure } from "../../components/character/CharacterFigure";
import { colors } from "../../theme";

/* bars of five for a course's fit letter: A+ fills them all */
const FIT_BARS = { "A+": 5, A: 4, "A-": 3, "A−": 3, "B+": 2, B: 2, "B-": 1, "B−": 1 };
const fitBars = (letter) => FIT_BARS[letter] ?? 1;

/* the portal's sections come in one after another, this far apart */
const STAGGER_MS = 90;

/** The goal card, then the roles by current fit with the goal's role marked. */
function Goal({ portal, profileId, order }) {
  const firms = firmsByLikelihood(portal.firms);
  const [goal, setGoal, goalError] = useGoal(profileId, { role: portal.targetRole, company: firms[0]?.name ?? "" });
  return (
    <>
      <Effect delay={order * STAGGER_MS}>
        <GoalCard
          goal={goal}
          roles={dealPaths(portal).map((c) => c.title)}
          companies={firms.map((f) => f.name)}
          onChange={setGoal}
          error={goalError}
        />
      </Effect>
      {/* the target role and the paths next to it, one card at a time */}
      <Effect delay={(order + 1) * STAGGER_MS}>
        <PathDeck portal={portal} goalRole={goal.role} />
      </Effect>
    </>
  );
}

/** A recommended course: what it is, how well it fits, why, and a heart that puts it on your schedule. */
function CourseRow({ course: c, first, saved, onSave }) {
  return (
    <View>
      {!first && <View style={ui.divider} />}
      <View style={ui.row}>
        <Text style={[styles.itemTitle, { flex: 1 }]}>
          {c.code} · {c.title}
        </Text>
        {/* how well it fits the target role, as a meter: the API's
            letter (A+ best) would read as a grade */}
        <View accessible accessibilityLabel={`Fit for your target role: ${fitBars(c.fit)} of 5`} style={styles.meter}>
          {[1, 2, 3, 4, 5].map((n) => (
            <View key={n} style={[styles.fitBar, n <= fitBars(c.fit) && styles.fitBarOn]} />
          ))}
        </View>
        <HeartButton on={saved} onPress={onSave} label={`Save ${c.code} to your schedule`} />
      </View>
      <Body muted style={{ fontSize: 13, marginTop: 2 }}>{colons(c.why)}</Body>
      <Text style={styles.source}>
        {c.instructor} · {c.meeting}
        {c.credits ? ` · ${c.credits} credits` : ""}
      </Text>
      {/* the professor's RateMyProfessors figures, when the API has them */}
      {"rating" in c && <RmpLine rating={c.rating} instructor={c.instructor} />}
    </View>
  );
}

/** The student portal: your goal, the deck of paths (with the firms likeliest to take you),
 *  this week's actions, recommended courses and the ones you have saved to your schedule. */
export default function StudentHome() {
  const { session } = useSession();
  const load = useCallback(() => api.student(session.profileId), [session.profileId]);
  const { data, error, loading, reload } = useLoad(load);
  const [saved, toggleSaved, isSaved, saveError] = useSchedule(session.profileId);
  /* the counts beside the More rows; the portal does not wait for them or report their failure */
  const { data: counts } = useLoad(api.summary);
  const [character] = useCharacter();

  return (
    <Screen refreshing={loading && !!data} onRefresh={reload}>
      <Loadable loading={loading} error={error} data={data} onRetry={reload}>
        {(s) => {
          return (
            <>
              <Effect>
                {/* their character beside the greeting, once it has loaded */}
                <View style={[ui.row, { gap: 10 }]}>
                  {character && (
                    <View style={styles.me}>
                      <CharacterFigure testID="portal-character" peepId={character.peepId} skin={character.skin} clothes={character.clothes} size={44} />
                    </View>
                  )}
                  <Body muted>Welcome back, {session.displayName.split(" ")[0]}.</Body>
                </View>
              </Effect>

              {/* first, what they are aiming for, theirs to set */}
              <Goal portal={s} profileId={session.profileId} order={1} />

              {/* this week's tasks, folded into a stack that opens into a list */}
              {s.weeklyActions?.length > 0 && (
                <Effect delay={3 * STAGGER_MS}>
                  <WeekStack actions={s.weeklyActions} />
                </Effect>
              )}

              {/* the top firms are in the target role's card, likeliest first */}

              {s.courses?.length > 0 && (
                <Effect delay={4 * STAGGER_MS}>
                  <Card>
                    <Eyebrow>Recommended courses</Eyebrow>
                    <Body muted style={styles.fitNote}>Bars show how well each fits your target role.</Body>
                    <SaveError message={saveError} />
                    {/* a window onto the list, its edges fading where there is more */}
                    <ScrollFade height={380}>
                      {s.courses.map((c, i) => (
                        <CourseRow
                          key={c.code}
                          course={c}
                          first={i === 0}
                          saved={isSaved(c.crn ?? c.code)}
                          onSave={() =>
                            toggleSaved({
                              code: c.code,
                              title: c.title,
                              credits: c.credits ?? null,
                              instructor: c.instructor ?? null,
                              meeting: c.meeting ?? null,
                              section: c.section ?? null,
                              crn: c.crn ?? null,
                              rating: c.rating ?? null,
                            })
                          }
                        />
                      ))}
                    </ScrollFade>
                  </Card>
                </Effect>
              )}

              {/* what they have hearted */}
              {saved.length > 0 && (
                <Effect>
                  <Card>
                    <Eyebrow>Your schedule</Eyebrow>
                    {saved.map((c, i) => (
                      <View key={c.crn ?? c.code} testID="schedule-row">
                        {i > 0 && <View style={ui.divider} />}
                        <Text style={styles.itemTitle}>
                          {c.code} · {c.title}
                        </Text>
                        <Text style={styles.source}>
                          {[c.instructor, c.meeting].filter(Boolean).join(" · ")}
                        </Text>
                      </View>
                    ))}
                  </Card>
                </Effect>
              )}

              {/* what the website's portal also shows, below the phone's own sections */}
              <Effect delay={5 * STAGGER_MS}>
                <AdvisingMeetingCard />
              </Effect>
              {s.concerns?.length > 0 && (
                <Effect delay={6 * STAGGER_MS}>
                  <ConcernsCard concerns={s.concerns} />
                </Effect>
              )}
              {s.strategies?.length > 0 && (
                <Effect delay={7 * STAGGER_MS}>
                  <StrategiesCard strategies={s.strategies} />
                </Effect>
              )}
              {s.conversations?.length > 0 && (
                <Effect delay={8 * STAGGER_MS}>
                  <AlumniConversationsCard conversations={s.conversations} />
                </Effect>
              )}
              <Effect delay={9 * STAGGER_MS}>
                <MoreCard counts={counts} />
              </Effect>
            </>
          );
        }}
      </Loadable>
    </Screen>
  );
}

const styles = StyleSheet.create({
  /* a round frame for the character, cut at the waist */
  me: { width: 44, height: 44, borderRadius: 22, backgroundColor: "#efece6", alignItems: "center", justifyContent: "flex-end", overflow: "hidden" },
  source: { fontSize: 11.5, color: colors.muted2, marginTop: 8 },
  meter: { flexDirection: "row", gap: 3, paddingTop: 4 },
  fitBar: { width: 6, height: 14, borderRadius: 2, backgroundColor: "#e6e5e0" },
  fitBarOn: { backgroundColor: colors.green },
  fitNote: { fontSize: 13, marginTop: -4, marginBottom: 8 },
  itemTitle: { fontSize: 14.5, fontWeight: "600", color: colors.ink },
});
