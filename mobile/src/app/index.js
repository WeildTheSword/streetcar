import { Redirect } from "expo-router";
import { ActivityIndicator, View } from "react-native";
import { useSession } from "../lib/session";
import { NoMobileSideScreen } from "../screens/NoMobileSideScreen";
import { colors } from "../theme";

/**
 * Sends a signed-in user to their own side, and everyone else to the welcome at
 * /start, which opens on "Your career starts today", then "Find your path to the right job", and offers "Get started" or
 * "I already have an account" (SCRUM-143; the older opening animations are parked
 * at /welcome, which nothing leads to). An unknown role stays here: RoleTabs
 * would send it straight back.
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
  if (!session) return <Redirect href="/start" />;
  /* a new account makes its character before anything else, onboarding included (SCRUM-150) */
  if ((session.role === "STUDENT" || session.role === "ADVISOR" || session.role === "ALUMNI") &&
    session.hasCharacter === false) {
    return <Redirect href="/character" />;
  }
  if (session.role === "ADVISOR") return <Redirect href="/advisor" />;
  /* an alum reaches My Account only, as on the website */
  if (session.role === "ALUMNI") return <Redirect href="/alumni" />;
  /* a new student makes their fingerprint first, as on the website */
  if (session.role === "STUDENT" && session.onboarded === false) return <Redirect href="/onboarding" />;
  if (session.role === "STUDENT") return <Redirect href="/student" />;
  return <NoMobileSideScreen />;
}
