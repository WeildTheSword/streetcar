import { useState } from "react";
import { View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { TodayView } from "../../components/advisor/TodayView";
import { WrapUpSheet } from "../../components/advisor/WrapUpSheet";
import { Segmented } from "../../components/kit";
import { useHuddleState } from "../../lib/useHuddle";

/* Today's three views (?view=). Until the Sessions and Activity views are built
   here, choosing one opens today's page for it, and any view, known or not, shows Today. */
const VIEWS = [
  { key: "today", label: "Today" },
  { key: "sessions", label: "Sessions" },
  { key: "activity", label: "Activity" },
];

const PAGES = { sessions: "/advisor/appointments", activity: "/advisor-records/logs" };

function openView(key) {
  if (PAGES[key]) router.push(PAGES[key]);
}

/* the wrap-up is closed by taking `wrap` off the URL */
const closeWrapUp = () => router.setParams({ wrap: undefined });

/** The advisor's Today tab (A04 to A10, A13, A16), and the wrap-up of a meeting (`?wrap=<appointmentId>`, A14). */
export default function AdvisorToday() {
  const { wrap } = useLocalSearchParams();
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
      <Segmented options={VIEWS} value="today" onChange={openView} accessibilityLabel="Views" />
    </View>
  );
  return (
    <>
      <TodayView key={round} onOpenView={openView} switcher={switcher} />
      {wrap ? <WrapUpSheet key={wrap} appointmentId={wrap} onClose={closeWrapUp} onFinished={finished} /> : null}
    </>
  );
}
