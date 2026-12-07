import { Redirect, Stack } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useSession } from "../../lib/session";
import { colors } from "../../theme";

/* A student's resume, opened from the advisor's student record, an alum's conversation list or
   the student's own resume page, and left with Back. For the three roles; the API decides which
   student each may open. */
export default function ResumesLayout() {
  const { session, restoring } = useSession();
  const insets = useSafeAreaInsets();
  if (restoring) return null;
  if (!session) return <Redirect href="/start" />;
  if (!["STUDENT", "ADVISOR", "ALUMNI"].includes(session.role)) return <Redirect href="/" />;
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.canvas, paddingTop: insets.top } }} />;
}
