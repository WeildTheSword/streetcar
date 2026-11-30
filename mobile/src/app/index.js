import { Redirect } from "expo-router";
import { ActivityIndicator, View } from "react-native";
import { useSession } from "../lib/session";
import { colors } from "../theme";

/** Sends a signed-in user to their own side, and everyone else to sign-in. */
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
  return <Redirect href={session.role === "ADVISOR" ? "/advisor" : "/student"} />;
}
