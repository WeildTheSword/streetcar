import { StyleSheet, Text, View } from "react-native";
import { Redirect } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { BackButton } from "../components/BackButton";
import { FrozenCrowd } from "../components/crowd/FrozenCrowd";
import { FrozenFrame } from "../components/crowd/FrozenFrame";
import { SOCIAL, SocialButtons } from "../components/SocialButtons";
import { ErrorText } from "../components/ui";
import { useSession } from "../lib/session";
import { useSignInActions } from "../lib/useSignInActions";
import { colors } from "../theme";

/** Making an account, from the welcome's "Get started". There is no form:
 *  the first sign-in with Apple or Google makes the account (the API
 *  adds a student the first time it sees one). Dressed like the log-in
 *  screen: the welcome's frozen frame at the top, the ways in as one
 *  card, people standing frozen around it. */
export default function CreateAccount() {
  const { session } = useSession();
  const { error, busy, pending, withProvider } = useSignInActions();

  if (session) return <Redirect href="/" />;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.canvas }}>
      {/* behind it all: people standing still around the card, framing it */}
      <FrozenCrowd />
      <View style={styles.top}>
        <BackButton />
        {/* the welcome's last frame: the streetcar and the people in front of it */}
        <FrozenFrame />
        {/* the same width as Back, so the streetcar sits in the middle */}
        <View style={{ width: 52 }} />
      </View>
      {/* the card sits in the middle of the room above the people */}
      <View style={styles.content}>
        <Text accessibilityRole="header" style={styles.title}>
          Create your account
        </Text>
        <Text style={styles.sub}>
          {SOCIAL.length > 0
            ? "Use your Tulane Google account or your Apple ID. It takes one tap."
            : "Making an account is not open in this build yet. Try a demo from the welcome screen."}
        </Text>
        <View style={styles.card}>
          <SocialButtons busy={busy} pending={pending} onPress={withProvider} />
          <ErrorText>{error}</ErrorText>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: 44, paddingHorizontal: 24, paddingTop: 4 },
  content: { flex: 1, justifyContent: "center", paddingHorizontal: 24, paddingTop: 24, paddingBottom: 220 },
  title: { fontSize: 30, fontWeight: "800", letterSpacing: -0.8, color: colors.ink },
  sub: { marginTop: 4, marginBottom: 14, fontSize: 15, lineHeight: 21, color: colors.muted },
  /* the same card as the log-in form's */
  card: {
    padding: 16,
    backgroundColor: colors.surface,
    borderRadius: 24,
    borderWidth: 1.2,
    borderColor: "#e6e6ef",
    shadowColor: "#000",
    shadowOpacity: 0.08,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 10 },
    elevation: 4,
  },
});
