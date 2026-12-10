import { View } from "react-native";
import { router } from "expo-router";
import { TodayView } from "../../components/advisor/TodayView";
import { Segmented } from "../../components/kit";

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

/** The advisor's Today tab (A04 to A10, A13, A16). */
export default function AdvisorToday() {
  const switcher = (
    <View testID="today-views">
      <Segmented options={VIEWS} value="today" onChange={openView} accessibilityLabel="Views" />
    </View>
  );
  return <TodayView onOpenView={openView} switcher={switcher} />;
}
