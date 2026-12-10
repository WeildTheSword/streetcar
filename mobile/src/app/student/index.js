import { useCallback } from "react";
import { StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { Body, Card, Eyebrow, Loadable, Screen, styles as ui } from "../../components/ui";
import { PathDeck, firmsByLikelihood } from "../../components/PathDeck";
import { Effect } from "../../components/Effect";
import { ScrollFade } from "../../components/ScrollFade";
import { HeartButton } from "../../components/HeartButton";
import { MeetingPill } from "../../components/student/MeetingPill";
import { PathHero } from "../../components/student/PathHero";
import { Skyline } from "../../components/student/Skyline";
import { PlanSection } from "../../components/student/PlanSection";
import { PeopleSection } from "../../components/student/PeopleSection";
import {
  AlumniConversationsCard,
  MoreCard,
  TextLink,
  TopFirmsCard,
} from "../../components/student/PortalExtras";
import { FitMeter } from "../../components/student/FitMeter";
import { RmpLine } from "../../components/RmpLine";
import { api } from "../../lib/api";
import { useLoad } from "../../lib/useLoad";
import { colons } from "../../lib/prose";
import { SaveError } from "../../components/SaveError";
import { useGoal } from "../../lib/useGoal";
import { useSchedule } from "../../lib/useSchedule";
import { useSession } from "../../lib/session";
import { colors } from "../../theme";

/* the portal's sections come in one after another, this far apart */
const STAGGER_MS = 90;

/** The roles by current fit, with the goal's role marked. */
function Deck({ portal, profileId, order }) {
  const [goal] = useGoal(profileId, { role: portal.targetRole, company: firmsByLikelihood(portal.firms)[0]?.name ?? "" });
  return (
    <Effect delay={order * STAGGER_MS}>
      <View style={styles.deck}>
        <PathDeck portal={portal} goalRole={goal.role} />
      </View>
    </Effect>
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
        <FitMeter fit={c.fit} />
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

/** My Path: the next meeting, the hero, the roles by current fit and the skyline (S16), then
 *  Plan (S17) and People (S18); under them, until Advising sessions replaces them, the portal's
 *  older sections. */
export default function StudentHome() {
  const { session } = useSession();
  const load = useCallback(() => api.student(session.profileId), [session.profileId]);
  const { data, error, loading, reload } = useLoad(load);
  const [saved, toggleSaved, isSaved, saveError] = useSchedule(session.profileId);
  /* the counts beside the More rows; the portal does not wait for them or report their failure */
  const { data: counts } = useLoad(api.summary);

  return (
    <Screen refreshing={loading && !!data} onRefresh={reload}>
      <Loadable loading={loading} error={error} data={data} onRetry={reload}>
        {(s) => {
          return (
            <>
              {/* the next advising meeting leads the page, as on the website (SCRUM-204) */}
              <MeetingPill />

              <Effect>
                <PathHero portal={s} firstName={session.displayName.split(" ")[0]} />
              </Effect>

              {/* the roles by current fit under the hero's buttons, then the city at their foot */}
              <Deck portal={s} profileId={session.profileId} order={1} />
              <Skyline style={styles.skyline} />

              {/* Plan, then People, the web's two columns stacked (S17, S18) */}
              <Effect delay={2 * STAGGER_MS}>
                <PlanSection portal={s} />
              </Effect>
              <Effect delay={3 * STAGGER_MS}>
                <PeopleSection concerns={s.concerns ?? []} />
              </Effect>

              {/* the older sections, until Advising sessions replaces them */}

              {/* the likeliest firms are in the target role's card; every one is listed further down */}

              {s.courses?.length > 0 && (
                <Effect delay={4 * STAGGER_MS}>
                  <Card>
                    <View style={[ui.row, { marginBottom: 6 }]}>
                      <Eyebrow style={{ flex: 1, marginBottom: 0 }}>Recommended courses</Eyebrow>
                      <TextLink title="See all" onPress={() => router.navigate("/student/courses")} />
                    </View>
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
              {s.firms?.length > 0 && (
                <Effect delay={7 * STAGGER_MS}>
                  <TopFirmsCard firms={s.firms} />
                </Effect>
              )}
              {s.conversations?.length > 0 && (
                <Effect delay={9 * STAGGER_MS}>
                  <AlumniConversationsCard conversations={s.conversations} />
                </Effect>
              )}
              <Effect delay={10 * STAGGER_MS}>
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
  /* more room above the roles by current fit (REVISION item 4) */
  deck: { marginTop: 16 },
  /* the skyline runs the full width, past the page's 16 pt padding */
  skyline: { marginHorizontal: -16 },
  source: { fontSize: 11.5, color: colors.muted2, marginTop: 8 },
  fitNote: { fontSize: 13, marginTop: -4, marginBottom: 8 },
  itemTitle: { fontSize: 14.5, fontWeight: "600", color: colors.ink },
});
