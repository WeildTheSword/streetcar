import { useState } from "react";
import { Image, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from "react-native";
import { Redirect } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Body, Button, ErrorText, Eyebrow, Field, Title } from "../components/ui";
import { API_URL } from "../lib/api";
import { useSession } from "../lib/session";
import { colors } from "../theme";

const DEMO = [
  { label: "Student demo", email: "morgan@tulane.edu" },
  { label: "Advisor demo", email: "bill.hudlow@tulane.edu" },
];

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
          <Image source={require("../../assets/splash-icon.png")} style={styles.logo} />
          <Eyebrow>Tulane University Pilot</Eyebrow>
          <Title style={{ fontSize: 28 }}>Sign in to Streetcar</Title>
          <Body muted style={{ marginTop: 6, marginBottom: 24 }}>
            NOLA roots. Global hustle. Bringing students to their destination.
          </Body>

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

          <View style={styles.demo}>
            <Eyebrow>Demo accounts</Eyebrow>
            {DEMO.map((account) => (
              <Button
                key={account.email}
                variant="secondary"
                title={`${account.label} · ${account.email}`}
                disabled={busy}
                onPress={() => {
                  setEmail(account.email);
                  setPassword("streetcar");
                  submit(account.email, "streetcar");
                }}
                style={{ marginTop: 8 }}
              />
            ))}
          </View>
          <Text style={styles.server}>Server: {API_URL || "not set"}</Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 24, paddingTop: 32 },
  logo: { width: 96, height: 96, borderRadius: 18, marginBottom: 20 },
  demo: { marginTop: 28, paddingTop: 20, borderTopWidth: 1, borderTopColor: colors.hairline },
  server: { marginTop: 24, fontSize: 11.5, color: colors.muted2, textAlign: "center" },
});
