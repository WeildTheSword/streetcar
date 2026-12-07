import { Redirect, Stack } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useSession } from "../../lib/session";
import { colors } from "../../theme";

/* The thread and the New message page, opened from a Messages tab and left with
   Back. For any signed-in role; the API checks who may read which thread. */
export default function MessagesLayout() {
  const { session, restoring } = useSession();
  const insets = useSafeAreaInsets();
  if (restoring) return null;
  if (!session) return <Redirect href="/start" />;
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.canvas, paddingTop: insets.top } }} />;
}
