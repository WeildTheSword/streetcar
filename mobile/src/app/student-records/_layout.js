import { Redirect, Stack } from "expo-router";
import { useTopInset } from "../../components/huddle/HuddleBar";
import { useSession } from "../../lib/session";
import { colors } from "../../theme";

/* The student pages opened from the portal's More card
   and left with Back. They sit beside the student tabs, not in them: this
   expo-router sends a hidden tab straight back to the first one. Guarded as
   RoleTabs guards the tabs. */
export default function StudentRecordsLayout() {
  const { session, restoring } = useSession();
  /* no header here, so the pages start below the status bar themselves, or below the huddle while one shows */
  const top = useTopInset();
  if (restoring) return null;
  if (!session) return <Redirect href="/start" />;
  if (session.role !== "STUDENT") return <Redirect href="/" />;
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.canvas, paddingTop: top } }} />;
}
