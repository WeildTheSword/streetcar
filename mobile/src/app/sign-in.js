import { useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Redirect } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button, ErrorText, Field, Title } from "../components/ui";
import { useSession } from "../lib/session";
import { colors } from "../theme";

const DEMO = [
  { label: "Student demo", email: "morgan@tulane.edu" },
  { label: "Advisor demo", email: "bill.hudlow@tulane.edu" },
];

/** Sign-in, kept to the form: the welcome screen does the introducing. */
export default function SignIn() {
  const { session, signIn } = useSession();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  if (session) return <Redirect href="/" />;

  async function submit(nextEmail = email, nextPassword = password) {
    if (!nextEmail.trim() || !nextPassword) {
      setError("Enter your email and password.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await signIn(nextEmail, nextPassword);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.canvas }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Title style={styles.title}>Sign in</Title>

          <Field
            label="Tulane email"
            value={email}
            onChangeText={setEmail}
            placeholder="you@tulane.edu"
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            textContentType="username"
          />
          <Field
            label="Password"
            value={password}
            onChangeText={setPassword}
            placeholder="Password"
            secureTextEntry
            textContentType="password"
            onSubmitEditing={() => submit()}
          />
          <ErrorText>{error}</ErrorText>
          <Button title="Sign in" onPress={() => submit()} busy={busy} style={{ marginTop: 8 }} />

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
                  setPassword("streetcar");
                  submit(account.email, "streetcar");
                }}
              >
                <Text style={styles.demoLink}>{account.label.replace(" demo", "")}</Text>
              </Pressable>
            ))}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, justifyContent: "center", padding: 24 },
  title: { fontSize: 28, marginBottom: 24 },
  demo: { flexDirection: "row", justifyContent: "center", gap: 14, marginTop: 28 },
  demoLabel: { fontSize: 13, color: colors.muted2 },
  demoLink: { fontSize: 13, fontWeight: "600", color: colors.burgundy },
});
