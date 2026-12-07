import { Alert, StyleSheet, Text, View } from "react-native";
import { Effect } from "../components/Effect";
import { Body, Button, Card, Eyebrow, Screen, Title, styles as ui } from "../components/ui";
import { API_URL } from "../lib/api";
import { useSession } from "../lib/session";

export function AccountScreen() {
  const { session, signOut } = useSession();
  if (!session) return null;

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
        <Body>{session.role === "ADVISOR" ? "Career advisor" : "Student"}</Body>
        <Eyebrow style={{ marginTop: 12 }}>Connected to</Eyebrow>
        <Body>{API_URL}</Body>
      </Card>
      </Effect>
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
