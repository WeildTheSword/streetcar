import { Alert, StyleSheet, Text, View } from "react-native";
import { Effect } from "../components/Effect";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Body, Button, Card, ErrorText, Eyebrow, Loadable, Screen, Title, styles as ui } from "../components/ui";
import { API_URL, api } from "../lib/api";
import { useLoad } from "../lib/useLoad";
import { useSession } from "../lib/session";

const ROLE_LABEL = { STUDENT: "Student", ADVISOR: "Career advisor", ALUMNI: "Alumni" };
const when = (iso) => new Date(iso).toLocaleString([], { dateStyle: "medium", timeStyle: "short" });

/** One labelled fact, as the website's account page lists them. */
function Detail({ label, value }) {
  return (
    <View style={{ marginTop: 12 }}>
      <Eyebrow style={{ marginBottom: 2 }}>{label}</Eyebrow>
      <Body>{value}</Body>
    </View>
  );
}

/** What Streetcar has on file (GET /account), as the website's My Account. */
function OnFile({ account }) {
  return (
    <>
      <Card>
        <Eyebrow>On file</Eyebrow>
        <Detail label="Email" value={account.email} />
        {account.role === "STUDENT" && (
          <>
            <Detail label="Class year" value={account.classYear ?? "Not set"} />
            <Detail label="Profiles submitted" value={String(account.submissionCount)} />
          </>
        )}
        {account.alumni && (
          <>
            <Detail label="School" value={`${account.alumni.school} '${String(account.alumni.gradYear).slice(-2)}`} />
            <Detail label="Current role" value={account.alumni.currentRole} />
            <Detail label="City" value={account.alumni.city} />
          </>
        )}
      </Card>
      <Card>
        <Eyebrow>Appointments, {account.appointments.length} booked</Eyebrow>
        {account.appointments.length === 0 && <Body muted>No appointments booked.</Body>}
        {account.appointments.map((appointment) => (
          <View key={appointment.id} style={{ marginTop: 8 }}>
            <Body style={{ fontWeight: "600" }}>{appointment.withName}</Body>
            <Body muted>{when(appointment.startsAt)}</Body>
            {appointment.tags.length > 0 && <Body muted>{appointment.tags.join(", ")}</Body>}
          </View>
        ))}
      </Card>
      <Card>
        <Eyebrow>Conversations, {account.conversations.length} threads</Eyebrow>
        {account.conversations.length === 0 && <Body muted>No conversations yet.</Body>}
        {account.conversations.map((convo) => (
          <View key={convo.id} style={{ marginTop: 8 }}>
            <Body style={{ fontWeight: "600" }}>
              {convo.withName}, {convo.statusLabel}
            </Body>
            <Body muted numberOfLines={2}>{convo.snippet}</Body>
          </View>
        ))}
      </Card>
    </>
  );
}

export function AccountScreen() {
  const { session, signOut } = useSession();
  const router = useRouter();
  const { data: account, error, loading, reload } = useLoad(api.account);
  const [resetError, setResetError] = useState(null);
  if (!session) return null;

  /* as the website's Restart demo: put the walkthrough back to its opening
     state on the server, then sign out */
  async function resetDemo() {
    setResetError(null);
    try {
      await api.resetDemo();
      await signOut();
    } catch (e) {
      setResetError(e.message);
    }
  }

  return (
    <Screen>
      <Effect>
      <Card>
        <View style={ui.row}>
          <View style={styles.avatar}>
            <Text style={styles.initials}>{session.initials}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Title style={{ fontSize: 19 }}>{session.displayName}</Title>
            <Body muted>{session.subtitle}</Body>
          </View>
        </View>
        <View style={ui.divider} />
        <Eyebrow>Role</Eyebrow>
        <Body>{ROLE_LABEL[session.role] ?? session.role}</Body>
        <Eyebrow style={{ marginTop: 12 }}>Connected to</Eyebrow>
        <Body>{API_URL}</Body>
      </Card>
      </Effect>
      <Loadable loading={loading} error={error} data={account} onRetry={reload}>
        {(data) => <OnFile account={data} />}
      </Loadable>
      {session.role === "STUDENT" && (
        <Button title="Retake fingerprint" variant="secondary" onPress={() => router.push("/onboarding")} />
      )}
      <Card>
        <Eyebrow>Demo</Eyebrow>
        <Body muted>
          Restart puts the walkthrough back to its opening state for everyone using the demo
          accounts, and signs you out. Log in again to start over.
        </Body>
        <ErrorText>{resetError}</ErrorText>
        <Button
          title="Restart demo"
          variant="secondary"
          style={{ marginTop: 12 }}
          onPress={() =>
            Alert.alert("Restart the demo?", "This resets the demo accounts and signs you out.", [
              { text: "Cancel", style: "cancel" },
              { text: "Restart demo", style: "destructive", onPress: resetDemo },
            ])
          }
        />
      </Card>
      <Effect delay={90}>
      <Button
        title="Sign out"
        variant="secondary"
        onPress={() =>
          Alert.alert("Sign out of Streetcar?", undefined, [
            { text: "Cancel", style: "cancel" },
            { text: "Sign out", style: "destructive", onPress: signOut },
          ])
        }
      />
      </Effect>
    </Screen>
  );
}

const styles = StyleSheet.create({
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: "#d7d2c8",
    alignItems: "center",
    justifyContent: "center",
  },
  initials: { fontSize: 17, fontWeight: "700", color: "#3d3a35" },
});
