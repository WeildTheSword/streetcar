import { useEffect, useState } from "react";
import {
  KeyboardAvoidingView,
  Keyboard,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Redirect } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { BackButton } from "../components/BackButton";
import { Crowd } from "../components/crowd";
import { SOCIAL, SocialButtons } from "../components/SocialButtons";
import { Button, ErrorText, Field } from "../components/ui";
import { useSession } from "../lib/session";
import { DEMO, DEMO_PASSWORD, useSignInActions } from "../lib/useSignInActions";
import { colors } from "../theme";

/** Log in, for someone who already has an account: reached from the
 *  welcome's "I already have an account", and where signing out lands.
 *  The form as one card, with the crowd walking by underneath it. */
export default function SignIn() {
  const { session } = useSession();
  const { error, busy, pending, withProvider, withPassword } = useSignInActions();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  /* the crowd steps aside while typing: on Android the keyboard shrinks
     the window, which would bring the walkers up over the form */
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
      {/* behind the form, along the bottom: people walking by */}
      {!typing && (
        <View pointerEvents="none" style={styles.crowd}>
          <Crowd count={11} height={220} style={{ flex: 1 }} />
        </View>
      )}
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.top}>
            <BackButton />
            <Text style={styles.wordmark} accessibilityLabel="Streetcar">
              STREETCAR
            </Text>
            {/* the same width as Back, so the wordmark sits in the middle */}
            <View style={{ width: 52 }} />
          </View>

          <Text accessibilityRole="header" style={styles.title}>
            Welcome back
          </Text>
          <Text style={styles.sub}>Log in to see your path to the job you want.</Text>

          {/* the form as one card, after Watermelon's swap-form: the ways
              in on a white sheet, and the demo accounts on a grey strip
              beneath it */}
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
              <Button
                title="Log in"
                onPress={() => withPassword(email, password)}
                busy={busy && pending === null}
                disabled={busy}
                style={styles.submit}
              />
            </View>

            {/* the demo accounts as two quiet links, not two more buttons */}
            <View style={styles.demo}>
              <Text style={styles.demoLabel}>Try a demo:</Text>
              {DEMO.map((account) => (
                <Pressable
                  key={account.email}
                  disabled={busy}
                  accessibilityRole="button"
                  accessibilityLabel={account.label}
                  hitSlop={8}
                  onPress={() => {
                    setEmail(account.email);
                    setPassword(DEMO_PASSWORD);
                    withPassword(account.email, DEMO_PASSWORD);
                  }}
                >
                  <Text style={styles.demoLink}>{account.label.replace(" demo", "")}</Text>
                </Pressable>
              ))}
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
  content: { flexGrow: 1, padding: 24, paddingTop: 4, paddingBottom: 200 },
  top: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", height: 40 },
  wordmark: { fontSize: 15, fontWeight: "800", letterSpacing: 3, color: colors.ink },
  title: { marginTop: 8, fontSize: 30, fontWeight: "800", letterSpacing: -0.8, color: colors.ink },
  sub: { marginTop: 4, marginBottom: 14, fontSize: 15, lineHeight: 21, color: colors.muted },
  /* tall enough that the highest-walking head (power2.in puts a few up
     about 120 pt) still clears the top of the strip */
  crowd: { position: "absolute", left: 0, right: 0, bottom: -120, height: 340 },
  /* the swap-form's two layers: a grey card, and a white sheet in it
     that stops short of the bottom to leave the footer strip */
  card: {
    backgroundColor: "#f6f5fa",
    borderRadius: 28,
    borderWidth: 1.5,
    borderColor: "#e6e6ef",
    overflow: "hidden",
    shadowColor: "#000",
    shadowOpacity: 0.08,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 10 },
    elevation: 4,
  },
  sheet: {
    backgroundColor: colors.surface,
    borderRadius: 24,
    borderBottomWidth: 1.2,
    borderColor: "#e6e6ef",
    padding: 16,
    paddingBottom: 16,
  },
  or: { flexDirection: "row", alignItems: "center", gap: 10, marginVertical: 12 },
  rule: { flex: 1, height: 1, backgroundColor: "#ecebee" },
  orText: { fontSize: 12, color: colors.muted2, letterSpacing: 1 },
  input: { borderColor: "#e7e7e7", borderRadius: 12, paddingVertical: 10 },
  /* the one main action: larger than the rest */
  submit: { marginTop: 2, borderRadius: 12, paddingVertical: 14 },
  demo: { flexDirection: "row", justifyContent: "center", gap: 14, paddingVertical: 11 },
  demoLabel: { fontSize: 13, color: colors.muted2 },
  demoLink: { fontSize: 13, fontWeight: "600", color: colors.burgundy },
  newHere: { marginTop: 10, textAlign: "center", fontSize: 13, lineHeight: 19, color: colors.muted },
});
