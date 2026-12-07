import { useEffect, useState } from "react";
import {
  KeyboardAvoidingView,
  Keyboard,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Redirect } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { BackButton } from "../components/BackButton";
import { DemoAccounts } from "../components/DemoAccounts";
import { FrozenCrowd } from "../components/crowd/FrozenCrowd";
import { FrozenFrame } from "../components/crowd/FrozenFrame";
import { Rise } from "../components/motion";
import { SOCIAL, SocialButtons } from "../components/SocialButtons";
import { Button, ErrorText, Field } from "../components/ui";
import { useSession } from "../lib/session";
import { useSignInActions } from "../lib/useSignInActions";
import { colors } from "../theme";

/** Log in, for someone who already has an account: reached from the
 *  welcome's "I already have an account", and where signing out lands.
 *  The form as one card, with people standing frozen around it. */
export default function SignIn() {
  const { session } = useSession();
  const { error, busy, pending, withProvider, withPassword } = useSignInActions();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  /* the crowd steps aside while typing: on Android the keyboard shrinks
     the window, which would bring the people up over the form */
  const [typing, setTyping] = useState(false);

  useEffect(() => {
    const shown = Keyboard.addListener("keyboardDidShow", () => setTyping(true));
    const hidden = Keyboard.addListener("keyboardDidHide", () => setTyping(false));
    return () => {
      shown.remove();
      hidden.remove();
    };
  }, []);

  if (session) return <Redirect href="/" />;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.canvas }}>
      {/* behind the form: people standing still around it, framing it */}
      {!typing && <FrozenCrowd />}
      <View style={styles.top}>
        <BackButton />
        {/* the welcome's last frame: the streetcar and the people in front of it */}
        <FrozenFrame />
        {/* the same width as Back, so the streetcar sits in the middle */}
        <View style={{ width: 52 }} />
      </View>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        {/* the form sits in the middle of the room above the crowd */}
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">

          <Text accessibilityRole="header" style={styles.title}>
            Welcome back
          </Text>
          <Text style={styles.sub}>Log in to see your path to the job you want.</Text>

          {/* the form as one card, after Watermelon's swap-form */}
          <View testID="sign-in-form" style={styles.card}>
            <View style={styles.sheet}>
              {SOCIAL.length > 0 && (
                <>
                  <SocialButtons busy={busy} pending={pending} onPress={withProvider} />
                  <View style={styles.or} accessible={false}>
                    <View style={styles.rule} />
                    <Text style={styles.orText}>OR</Text>
                    <View style={styles.rule} />
                  </View>
                </>
              )}

              <Field
                label="Email"
                value={email}
                onChangeText={setEmail}
                placeholder="you@tulane.edu"
                autoCapitalize="none"
                editable={!busy}
                autoComplete="email"
                keyboardType="email-address"
                textContentType="username"
                style={styles.input}
              />
              <Field
                label="Password"
                value={password}
                onChangeText={setPassword}
                placeholder="Password"
                secureTextEntry
                editable={!busy}
                textContentType="password"
                onSubmitEditing={() => withPassword(email, password)}
                style={styles.input}
              />
              <ErrorText>{error}</ErrorText>
              {/* the last to arrive, after the ways in */}
              <Rise order={SOCIAL.length}>
                <Button
                  title="Log in"
                  onPress={() => withPassword(email, password)}
                  busy={busy && pending === null}
                  disabled={busy}
                  style={styles.submit}
                />
              </Rise>
              <DemoAccounts
                disabled={busy}
                onPick={(account) => {
                  setEmail(account.email);
                  setPassword(account.password);
                }}
              />
            </View>

          </View>

          <Text style={styles.newHere}>
            New here? Continue with Apple or Google and your account is made for you.
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, justifyContent: "center", paddingHorizontal: 24, paddingTop: 24, paddingBottom: 140 },
  top: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: 44, paddingHorizontal: 24, paddingTop: 4 },
  title: { fontSize: 30, fontWeight: "800", letterSpacing: -0.8, color: colors.ink },
  sub: { marginTop: 4, marginBottom: 14, fontSize: 15, lineHeight: 21, color: colors.muted },
  /* tall enough that the highest-walking head (power2.in puts a few up
     about 120 pt) still clears the top of the strip */
  card: {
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
  sheet: { padding: 16 },
  or: { flexDirection: "row", alignItems: "center", gap: 10, marginVertical: 12 },
  rule: { flex: 1, height: 1, backgroundColor: "#ecebee" },
  orText: { fontSize: 12, color: colors.muted2, letterSpacing: 1 },
  input: { borderColor: "#e7e7e7", borderRadius: 12, paddingVertical: 10 },
  /* the one main action: larger than the rest */
  submit: { marginTop: 2, borderRadius: 12, paddingVertical: 14 },
  newHere: { marginTop: 10, textAlign: "center", fontSize: 13, lineHeight: 19, color: colors.muted },
});
