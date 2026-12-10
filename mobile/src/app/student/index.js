import { useCallback, useEffect, useRef, useState } from "react";
import { RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Loadable, styles as ui } from "../../components/ui";
import { PastelBackground } from "../../components/PastelBackground";
import { PathDeck, firmsByLikelihood } from "../../components/PathDeck";
import { Effect } from "../../components/Effect";
import { TourTarget } from "../../components/dawn/targets";
import { MeetingPill } from "../../components/student/MeetingPill";
import { PathHero } from "../../components/student/PathHero";
import { Skyline } from "../../components/student/Skyline";
import { PlanSection } from "../../components/student/PlanSection";
import { PeopleSection } from "../../components/student/PeopleSection";
import { AdvisingSessions } from "../../components/student/AdvisingSessions";
import { AlumniTeaser } from "../../components/student/AlumniTeaser";
import { PathFooter } from "../../components/student/PathFooter";
import { api } from "../../lib/api";
import { useLoad } from "../../lib/useLoad";
import { useGoal } from "../../lib/useGoal";
import { useSession } from "../../lib/session";
import { colors } from "../../theme";

/* the portal's sections come in one after another, this far apart */
const STAGGER_MS = 90;
/* how long after the ask a section scroll starts, ms (see the effect) */
const SCROLL_AFTER_MS = 120;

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

/** My Path: the next meeting, the hero, the roles by current fit and the skyline (S16), Plan (S17),
 *  People (S18), Advising sessions (S22), then the Alumni Center band and the footer (S23).
 *  `?section=sessions` (and the meeting pill's All sessions) scrolls Advising sessions to the top. */
export default function StudentHome() {
  const { session } = useSession();
  const { section } = useLocalSearchParams();
  const load = useCallback(() => api.student(session.profileId), [session.profileId]);
  const { data, error, loading, reload } = useLoad(load);
  const { data: appointments, error: appointmentsError, reload: reloadAppointments } = useLoad(api.myAppointments);
  const scroller = useRef(null);
  const pendingScroll = useRef(null);
  /* where Advising sessions starts in the page, once laid out */
  const [sessionsY, setSessionsY] = useState(null);

  useEffect(() => {
    /* `?section=top` (Dawn's hero step, reached back from further down) goes back to the top */
    const y = section === "top" ? 0 : section === "sessions" ? sessionsY : null;
    if (y == null) return;
    /* a beat later: coming from another tab, a scroll started while the page is still
       switching in is cut short */
    clearTimeout(pendingScroll.current);
    pendingScroll.current = setTimeout(() => scroller.current?.scrollTo({ x: 0, y, animated: true }), SCROLL_AFTER_MS);
    // taken off the URL, so the next All sessions scrolls again
    router.setParams({ section: undefined });
  }, [section, sessionsY]);
  useEffect(() => () => clearTimeout(pendingScroll.current), []);

  const refresh = useCallback(() => {
    reload();
    reloadAppointments();
  }, [reload, reloadAppointments]);

  return (
    <View style={styles.page}>
      <PastelBackground />
      <ScrollView
        testID="my-path"
        ref={scroller}
        style={styles.scroll}
        contentContainerStyle={ui.screenContent}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={loading && !!data} onRefresh={refresh} />}
      >
        <Loadable loading={loading} error={error} data={data} onRetry={refresh}>
          {(s) => (
            <>
              {/* the next advising meeting leads the page, as on the website (SCRUM-204) */}
              <MeetingPill appointments={appointments} />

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

              {/* Advising sessions, where the pill's All sessions lands (S22) */}
              <View testID="sessions-place" style={styles.sessions} onLayout={(e) => setSessionsY(e.nativeEvent.layout.y)}>
                <Effect delay={4 * STAGGER_MS}>
                  <TourTarget name="sessions">
                    <AdvisingSessions appointments={appointments} error={appointmentsError} />
                  </TourTarget>
                </Effect>
              </View>

              {/* the Alumni Center band, then the footer (S23) */}
              <Effect delay={5 * STAGGER_MS}>
                <AlumniTeaser />
              </Effect>
              <PathFooter />
            </>
          )}
        </Loadable>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.canvas },
  scroll: { flex: 1, backgroundColor: "transparent" },
  /* more room above the roles by current fit (REVISION item 4) */
  deck: { marginTop: 16 },
  /* the skyline runs the full width, past the page's 16 pt padding */
  skyline: { marginHorizontal: -16 },
  /* a heavy rule above Advising sessions, as on the web */
  sessions: { marginTop: 24, paddingTop: 20, borderTopWidth: 2, borderTopColor: colors.ink },
});
