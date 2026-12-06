import { Redirect } from "expo-router";
import { ActivityIndicator, View } from "react-native";
import { useSession } from "../lib/session";
import { NoMobileSideScreen } from "../screens/NoMobileSideScreen";
import { colors } from "../theme";

/**
 * Sends a signed-in user to their own side, and everyone else straight to sign-in,
 * which opens on "Your career starts today" (SCRUM-142: the opening animations are
 * parked; /welcome still exists but nothing leads to it). A role with no side stays
 * here: RoleTabs would send it straight back.
 */
export default function Index() {
  const { session, restoring } = useSession();
  if (restoring) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.canvas }}>
        <ActivityIndicator color={colors.ink} />
      </View>
    );
  }
  if (!session) return <Redirect href="/sign-in" />;
  if (session.role === "ADVISOR") return <Redirect href="/advisor" />;
  if (session.role === "STUDENT") return <Redirect href="/student" />;
  return <NoMobileSideScreen />;
}
