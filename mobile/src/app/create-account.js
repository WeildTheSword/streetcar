import { StyleSheet, Text, View } from "react-native";
import { Redirect } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { BackButton } from "../components/BackButton";
import { SOCIAL, SocialButtons } from "../components/SocialButtons";
import { ErrorText } from "../components/ui";
import { useSession } from "../lib/session";
import { useSignInActions } from "../lib/useSignInActions";
import { colors } from "../theme";

/** Making an account, from the welcome's "Get started". There is no form:
 *  the first sign-in with Apple or Google makes the account (the API
 *  adds a student the first time it sees one). */
export default function CreateAccount() {
  const { session } = useSession();
  const { error, busy, pending, withProvider } = useSignInActions();

  if (session) return <Redirect href="/" />;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.canvas }}>
      <View style={styles.page}>
        <BackButton style={styles.back} />
        <Text accessibilityRole="header" style={styles.title}>
          Create your account
        </Text>
        <Text style={styles.sub}>
          {SOCIAL.length > 0
            ? "Use your Tulane Google account or your Apple ID. It takes one tap."
            : "Making an account is not open in this build yet. Try a demo from the welcome screen."}
        </Text>
        <SocialButtons busy={busy} pending={pending} onPress={withProvider} />
        <ErrorText>{error}</ErrorText>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, padding: 24, paddingTop: 8 },
  back: { alignSelf: "flex-start", height: 44, justifyContent: "center" },
  title: { marginTop: 18, fontSize: 34, fontWeight: "800", letterSpacing: -0.8, color: colors.ink },
  sub: { marginTop: 8, marginBottom: 28, fontSize: 16, lineHeight: 22, color: colors.muted },
});
