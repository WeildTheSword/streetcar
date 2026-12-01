import { SafeAreaView } from "react-native-safe-area-context";
import { Body, Button, Screen, Title } from "../components/ui";
import { useSession } from "../lib/session";
import { colors } from "../theme";

/** Where a signed-in role with no mobile side ends up, such as alumni. */
export function NoMobileSideScreen() {
  const { signOut } = useSession();

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.canvas }}>
      <Screen>
        <Title>This account has no mobile screens</Title>
        <Body muted>
          The phone app is for students and career advisors. Use Streetcar on the web with this account, or sign out to
          use another one.
        </Body>
        <Button title="Sign out" variant="secondary" onPress={signOut} />
      </Screen>
    </SafeAreaView>
  );
}
