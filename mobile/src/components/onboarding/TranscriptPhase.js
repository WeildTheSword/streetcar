import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Body, Button, Card, Eyebrow, Title } from "../ui";
import { colors } from "../../theme";
import { PROMISES } from "./data";
import { TermSection } from "../audit/TermSection";

/** The first `count` rows of `groups` (whole terms in order): each term that has a row shown, with its rows. */
function visibleGroups(groups, count) {
  const out = [];
  let left = count;
  for (const group of groups) {
    if (left <= 0) break;
    out.push({ group, rows: group.courses.slice(0, left) });
    left -= group.courses.length;
  }
  return out;
}

/** The transcript as read (frames 7 and 8): the courses the student saved from their transcript
 *  streaming in, each term its own section (`groups`, from termGroups, in the order `shown` is) with
 *  its footer once its rows are all in, then what happens next and Issue my ticket (`onNext`). */
export function TranscriptPhase({ name, groups, shown, credits, done, onNext }) {
  return (
    <>
      <Card>
        <View style={styles.head}>
          <View style={{ flex: 1 }}>
            <Eyebrow>Your unofficial transcript</Eyebrow>
            <Text accessibilityRole="header" style={styles.name}>{name}</Text>
          </View>
          <View style={{ alignItems: "flex-end" }}>
            <Text style={styles.credits}>{credits.toFixed(0)}</Text>
            <Body muted>credits read</Body>
          </View>
        </View>
        {visibleGroups(groups, shown.length).map(({ group, rows }) => (
          <TermSection key={group.term} group={group} complete={rows.length === group.courses.length}>
            {rows.map((entry, index) => (
              <View key={`${entry.code}-${index}`} testID="transcript-row" style={[styles.row, index === 0 && { borderTopWidth: 0 }]}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.code}>{entry.code}</Text>
                  <Body muted>{entry.title}</Body>
                </View>
                <Text style={styles.small}>{entry.credits} cr</Text>
                <Text style={styles.grade}>{entry.grade ?? (entry.status === "IN_PROGRESS" ? "IP" : "")}</Text>
              </View>
            ))}
          </TermSection>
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
        <Title style={{ fontSize: 18, marginTop: 4 }}>Once your ticket is issued, this stays current on its own.</Title>
        {PROMISES.map((item) => (
          <View key={item.title} style={styles.promise}>
            <View style={styles.promiseIcon} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
              <Ionicons name={item.icon} size={15} color={colors.burgundy} />
            </View>
            <View style={{ flex: 1 }}>
              <Body style={{ fontWeight: "600" }}>{item.title}</Body>
              <Body muted>{item.body}</Body>
            </View>
          </View>
        ))}
        <Button
          title={done ? "Issue my ticket" : "Reading your record"}
          onPress={onNext}
          disabled={!done}
          style={{ marginTop: 16, minHeight: 44 }}
        />
        <Body muted style={{ marginTop: 10 }}>You control what is shared. Nothing is read until you agree.</Body>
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
  promise: { flexDirection: "row", gap: 12, marginTop: 14 },
  promiseIcon: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: colors.hairline,
    backgroundColor: colors.canvas,
    alignItems: "center",
    justifyContent: "center",
  },
});
