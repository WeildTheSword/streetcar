import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { Body, Button, Card, Eyebrow, Title } from "../ui";
import { colors } from "../../theme";
import { PROMISES } from "./data";

/** Phase two: the transcript streaming in, and what happens once it is read. */
export function TranscriptPhase({ name, shown, credits, done, onNext }) {
  return (
    <>
      <Card>
        <View style={styles.head}>
          <View style={{ flex: 1 }}>
            <Eyebrow>Registrar, degree audit</Eyebrow>
            <Text accessibilityRole="header" style={styles.name}>{name}</Text>
          </View>
          <View style={{ alignItems: "flex-end" }}>
            <Text style={styles.credits}>{credits.toFixed(0)}</Text>
            <Body muted>credits read</Body>
          </View>
        </View>
        {shown.map((entry) => (
          <View key={entry.code} style={styles.row}>
            <View style={{ flex: 1 }}>
              <Text style={styles.code}>{entry.code}</Text>
              <Body muted>{entry.title}</Body>
              <Body muted style={{ fontSize: 12 }}>{entry.term}</Body>
            </View>
            <Text style={styles.small}>{entry.credits} cr</Text>
            <Text style={styles.grade}>{entry.grade}</Text>
          </View>
        ))}
        {!done && (
          <View style={styles.reading}>
            <ActivityIndicator size="small" color={colors.ink} />
            <Body muted>Reading your record</Body>
          </View>
        )}
      </Card>
      <Card style={{ marginTop: 14 }}>
        <Eyebrow>What happens next</Eyebrow>
        <Title style={{ fontSize: 18, marginTop: 4 }}>Once your fingerprint is live, this stays current on its own.</Title>
        {PROMISES.map((item) => (
          <View key={item.title} style={{ marginTop: 12 }}>
            <Body style={{ fontWeight: "600" }}>{item.title}</Body>
            <Body muted>{item.body}</Body>
          </View>
        ))}
        <Button
          title={done ? "Build my fingerprint" : "Reading your record"}
          onPress={onNext}
          disabled={!done}
          style={{ marginTop: 16 }}
        />
        <Body muted style={{ marginTop: 10 }}>You control what is shared. Revoke access any time in Settings.</Body>
      </Card>
    </>
  );
}

const styles = StyleSheet.create({
  name: { marginTop: 4, fontSize: 19, fontWeight: "700", color: colors.ink },
  head: { flexDirection: "row", alignItems: "flex-start", gap: 12, marginBottom: 8 },
  credits: { fontSize: 19, fontWeight: "600", color: colors.ink },
  row: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 8, borderTopWidth: 1, borderTopColor: colors.hairline },
  code: { fontSize: 13.5, fontWeight: "600", color: colors.ink },
  small: { fontSize: 12, color: colors.muted },
  grade: { width: 30, textAlign: "right", fontSize: 14, fontWeight: "700", color: colors.ink },
  reading: { flexDirection: "row", alignItems: "center", gap: 8, paddingTop: 12 },
});
