import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Fact, SectionError, SectionLabel, SectionLoading } from "../account/AccountHeader";
import { Portrait } from "../character/Portrait";
import { ConfirmDialog, HeroHeader } from "../kit";
import { Card, Screen } from "../ui";
import { api } from "../../lib/api";
import { useCharacter } from "../../lib/useCharacter";
import { useLoad } from "../../lib/useLoad";
import { useSession } from "../../lib/session";
import { colors, radius } from "../../theme";

/** "Freeman '22" (the school alone when the year is unknown). */
function schoolLine(alumni) {
  if (!alumni?.school) return "";
  return alumni.gradYear ? `${alumni.school} '${String(alumni.gradYear).slice(-2)}` : alumni.school;
}

/** "NAME. SCHOOL 'YY, CURRENT ROLE." in caps; a part that is missing goes with its comma. */
export function heroLine(name, alumni) {
  const rest = [schoolLine(alumni), alumni?.currentRole].filter(Boolean).join(", ");
  return (rest ? `${name}. ${rest}.` : `${name}.`).toUpperCase();
}

/**
 * The alum's Me tab (M07, M08): ME., then what Streetcar has on file (GET
 * /account), their character with a way to change it, and the foot with the
 * email they signed in with and Sign out.
 */
export function MeView() {
  const { session, signOut } = useSession();
  const router = useRouter();
  const [character] = useCharacter();
  const [asking, setAsking] = useState(false);
  const { data, error, loading, reload } = useLoad(api.account);
  const name = data?.name ?? session.displayName;

  return (
    <Screen refreshing={loading && !!data} onRefresh={reload}>
      <HeroHeader eyebrow="YOUR ACCOUNT" title="ME." subline={data ? heroLine(name, data.alumni) : undefined} />
      {error && !data ? (
        <Card>
          <SectionError onRetry={reload} />
        </Card>
      ) : null}
      {!data && !error ? (
        <Card>
          <SectionLoading>Loading your account.</SectionLoading>
        </Card>
      ) : null}
      {data ? (
        <>
          <Card style={styles.card}>
            <SectionLabel>PROFILE</SectionLabel>
            <View style={styles.who}>
              <Portrait character={character} name={name} size={80} testID="me-portrait" />
              <View style={{ flex: 1 }}>
                <Text style={styles.name}>{name}</Text>
                <Text style={styles.role}>Alum</Text>
              </View>
            </View>
            <Fact label="Email" value={data.email} />
            <Fact label="Role" value="Alumni" />
            {data.alumni ? (
              <>
                <Fact label="School" value={schoolLine(data.alumni)} />
                <Fact label="Current role" value={data.alumni.currentRole} />
                <Fact label="City" value={data.alumni.city} />
              </>
            ) : null}
          </Card>
          <Card style={styles.card}>
            <SectionLabel>CHARACTER</SectionLabel>
            <View style={styles.who}>
              <Portrait character={character} name={name} size={80} testID="me-character" />
              <Text style={styles.line}>This is the person other people see beside your name in Messages and on your chip.</Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Change character"
              onPress={() => router.push("/character?edit=1")}
              style={styles.button}
            >
              <Ionicons name="shuffle" size={20} color={colors.ink} />
              <Text style={styles.buttonText}>Change character</Text>
            </Pressable>
          </Card>
          <Card style={styles.card}>
            <Text style={styles.line}>{`Signed in as ${data.email}`}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Sign out" onPress={() => setAsking(true)} style={[styles.button, { marginTop: 12 }]}>
              <Ionicons name="log-out-outline" size={20} color={colors.ink} />
              <Text style={styles.buttonText}>Sign out</Text>
            </Pressable>
          </Card>
        </>
      ) : null}
      <ConfirmDialog
        visible={asking}
        title="Sign out of Streetcar?"
        confirmLabel="Sign out"
        cancelLabel="Cancel"
        destructive
        onConfirm={() => {
          setAsking(false);
          signOut();
        }}
        onCancel={() => setAsking(false)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: 14 },
  who: { flexDirection: "row", alignItems: "center", gap: 16, marginVertical: 10 },
  name: { fontSize: 22, fontWeight: "600", color: colors.ink },
  role: { marginTop: 2, fontSize: 17, color: colors.muted },
  line: { flex: 1, fontSize: 16, lineHeight: 22, color: colors.muted },
  button: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    minHeight: 48,
    borderRadius: radius,
    borderWidth: 1,
    borderColor: colors.hairlineStrong,
    backgroundColor: colors.surface,
  },
  buttonText: { fontSize: 16, fontWeight: "500", color: colors.ink },
});
