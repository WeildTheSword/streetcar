import { useState } from "react";
import { View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { ActivityView } from "../../components/advisor/ActivityView";
import { SessionsView } from "../../components/advisor/SessionsView";
import { TodayView } from "../../components/advisor/TodayView";
import { WrapUpSheet } from "../../components/advisor/WrapUpSheet";
import { Segmented } from "../../components/kit";
import { useHuddleState } from "../../lib/useHuddle";

/* Today's three views (?view=), each drawn under the same switcher; a missing or unknown view is Today. */
const VIEWS = [
  { key: "today", label: "Today" },
  { key: "sessions", label: "Sessions" },
  { key: "activity", label: "Activity" },
];

const viewOf = (view) => (view === "sessions" || view === "activity" ? view : "today");

/* Today is the bare route: choosing it takes `view` off the URL */
const openView = (key) => router.setParams({ view: key === "today" ? undefined : key });

/* the wrap-up is closed by taking `wrap` off the URL */
const closeWrapUp = () => router.setParams({ wrap: undefined });

/** The advisor's Today tab (A04 to A10, A13, A16) with its Sessions and Activity views (A19 to A22), and the wrap-up of a meeting (`?wrap=<appointmentId>`, A14). */
export default function AdvisorToday() {
  const { wrap, view: viewParam } = useLocalSearchParams();
  const view = viewOf(viewParam);
  const { adopt, refresh } = useHuddleState();
  /* bumped by a saved wrap-up, so Today reads the day again and moves on to the next meeting (A15, A16) */
  const [round, setRound] = useState(0);

  const finished = () => {
    /* the huddle is over: it goes at once, and is read again to be sure */
    adopt(null);
    refresh();
    closeWrapUp();
    setRound((n) => n + 1);
  };

  const switcher = (
    <View testID="today-views">
      <Segmented options={VIEWS} value={view} onChange={openView} accessibilityLabel="Views" />
    </View>
  );
  return (
    <>
      {view === "sessions" ? <SessionsView switcher={switcher} /> : null}
      {view === "activity" ? <ActivityView switcher={switcher} /> : null}
      {view === "today" ? <TodayView key={round} onOpenView={openView} switcher={switcher} /> : null}
      {wrap ? <WrapUpSheet key={wrap} appointmentId={wrap} onClose={closeWrapUp} onFinished={finished} /> : null}
    </>
  );
}
