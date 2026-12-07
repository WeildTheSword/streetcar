import { useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Redirect } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { BackButton } from "../components/BackButton";
import { FrozenCrowd } from "../components/crowd/FrozenCrowd";
import { FrozenFrame } from "../components/crowd/FrozenFrame";
import { SOCIAL, SocialButtons } from "../components/SocialButtons";
import { Rise } from "../components/motion";
import { Button, ErrorText, Field } from "../components/ui";
import { useSession } from "../lib/session";
import { useSignInActions } from "../lib/useSignInActions";
import { colors } from "../theme";

/** Making an account, from the welcome's "Get started": with email, in two
 *  steps (name and email, then Continue to the role and a password), as the
 *  website's sign-up, or in one tap with Apple or Google (the API adds a
 *  student the first time it sees one). The API makes an advisor account only
 *  for an email on its advisor list, and its reason shows here otherwise.
 *  When the email must be confirmed first, the API's message is shown and
 *  nobody is signed in yet. Dressed like the log-in
 *  screen: the welcome's frozen frame at the top, the ways in as one
 *  card, people standing frozen around it. */
export default function CreateAccount() {
  const { session } = useSession();
  const { error, notice, busy, pending, withProvider, withSignUp } = useSignInActions();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [role, setRole] = useState("STUDENT");
  /* step one is the name and email; Continue opens the role and the password */
  const [step, setStep] = useState("details");
  const detailsReady = name.trim() !== "" && EMAIL.test(email.trim());
  const passwordReady = password !== "" && confirm !== "";
  const next = () => detailsReady && setStep("password");
  const submit = () => passwordReady && withSignUp({ name, email, password, confirm, role });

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
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        {/* the card sits in the middle of the room above the people */}
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text accessibilityRole="header" style={styles.title}>
            Create your account
          </Text>
          <Text style={styles.sub}>
            {SOCIAL.length > 0
              ? "Use your Tulane Google account or your Apple ID, or sign up with your email."
              : "Sign up with your email and choose whether you are a student or an advisor."}
          </Text>
          <View style={styles.card}>
            <SocialButtons busy={busy} pending={pending} onPress={withProvider} />
            {SOCIAL.length > 0 && (
              <View style={styles.or} accessible={false}>
                <View style={styles.rule} />
                <Text style={styles.orText}>OR</Text>
                <View style={styles.rule} />
              </View>
            )}
            {step === "details" ? (
              <>
                <Field label="Name" value={name} onChangeText={setName} placeholder="Your full name" editable={!busy} autoComplete="name" textContentType="name" returnKeyType="next" />
                <Field label="Email" value={email} onChangeText={setEmail} placeholder="you@tulane.edu" autoCapitalize="none" editable={!busy} autoComplete="email" keyboardType="email-address" textContentType="emailAddress" returnKeyType="next" onSubmitEditing={next} />
              </>
            ) : (
              <>
                <View style={styles.who}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.whoName} numberOfLines={1}>{name.trim()}</Text>
                    <Text style={styles.whoEmail} numberOfLines={1}>{email.trim()}</Text>
                  </View>
                  <Pressable accessibilityRole="button" accessibilityLabel="Edit name and email" disabled={busy} onPress={() => setStep("details")} hitSlop={8}>
                    <Text style={styles.edit}>Edit</Text>
                  </Pressable>
                </View>
                <View style={styles.roles}>
                  {[["STUDENT", "Student"], ["ADVISOR", "Advisor"]].map(([value, label]) => (
                    <Pressable
                      key={value}
                      accessibilityRole="radio"
                      accessibilityLabel={label}
                      accessibilityState={{ selected: role === value }}
                      disabled={busy}
                      onPress={() => setRole(value)}
                      style={[styles.role, role === value && styles.roleOn]}
                    >
                      <Text style={[styles.roleText, role === value && { color: "#fff" }]}>{label}</Text>
                    </Pressable>
                  ))}
                </View>
                {role === "ADVISOR" && (
                  <Text style={styles.hint}>Advisor accounts are for emails the career center has added.</Text>
                )}
                <Field label="Password" value={password} onChangeText={setPassword} placeholder="Password" secureTextEntry editable={!busy} textContentType="newPassword" />
                <Field label="Confirm password" value={confirm} onChangeText={setConfirm} placeholder="Confirm password" secureTextEntry editable={!busy} textContentType="newPassword" onSubmitEditing={submit} />
              </>
            )}
            <ErrorText>{error}</ErrorText>
            {notice && <Text accessibilityRole="alert" style={styles.notice}>{notice}</Text>}
            <Rise order={SOCIAL.length}>
              {step === "details" ? (
                <Button title="Continue" onPress={next} disabled={busy || !detailsReady} style={[styles.submit, !detailsReady && styles.waiting]} />
              ) : (
                <Button title="Create account" onPress={submit} busy={busy && pending === null} disabled={busy || !passwordReady} style={[styles.submit, !passwordReady && styles.waiting]} />
              )}
            </Rise>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

/* enough of an address to send: something@something.something */
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const styles = StyleSheet.create({
  top: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: 44, paddingHorizontal: 24, paddingTop: 4 },
  content: { flexGrow: 1, justifyContent: "center", paddingHorizontal: 24, paddingTop: 24, paddingBottom: 140 },
  or: { flexDirection: "row", alignItems: "center", gap: 10, marginVertical: 12 },
  rule: { flex: 1, height: 1, backgroundColor: "#ecebee" },
  orText: { fontSize: 12, color: colors.muted2, letterSpacing: 1 },
  roles: { flexDirection: "row", gap: 8, marginBottom: 14 },
  role: { flex: 1, alignItems: "center", paddingVertical: 10, borderRadius: 12, borderWidth: 1, borderColor: colors.hairlineStrong },
  roleOn: { backgroundColor: colors.ink, borderColor: colors.ink },
  roleText: { fontSize: 14, fontWeight: "600", color: colors.ink },
  who: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 14, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 12, backgroundColor: colors.canvas },
  whoName: { fontSize: 15, fontWeight: "600", color: colors.ink },
  whoEmail: { marginTop: 1, fontSize: 13, color: colors.muted },
  edit: { fontSize: 14, fontWeight: "600", color: colors.burgundy },
  hint: { marginTop: -6, marginBottom: 12, fontSize: 13, lineHeight: 18, color: colors.muted },
  waiting: { opacity: 0.35 },
  notice: { marginBottom: 10, fontSize: 14, lineHeight: 20, color: colors.ink2 },
  submit: { marginTop: 2, borderRadius: 12, paddingVertical: 14 },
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
