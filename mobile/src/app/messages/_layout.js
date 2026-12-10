import { Redirect, Stack } from "expo-router";
import { useTopInset } from "../../components/huddle/HuddleBar";
import { useSession } from "../../lib/session";
import { colors } from "../../theme";

/* The thread and the New message page, opened from a Messages tab and left with
   Back. For any signed-in role; the API checks who may read which thread. */
export default function MessagesLayout() {
  const { session, restoring } = useSession();
  const top = useTopInset();
  if (restoring) return null;
  if (!session) return <Redirect href="/start" />;
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.canvas, paddingTop: top } }} />;
}
