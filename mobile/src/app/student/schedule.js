import { StyleSheet, Text, View } from "react-native";
import { Body, Card, Eyebrow, Screen, Title, styles as ui } from "../../components/ui";
import { RmpLine } from "../../components/RmpLine";
import { SaveError } from "../../components/SaveError";
import { HeartButton } from "../../components/HeartButton";
import { WeekGrid } from "../../components/WeekGrid";
import { conflicts, parseMeeting } from "../../lib/meeting";
import { entryKey, useSchedule } from "../../lib/useSchedule";
import { useSession } from "../../lib/session";
import { colors } from "../../theme";

/** The weekly planner: the courses hearted on the portal, laid out Monday to Friday. */
export default function StudentSchedule() {
  const { session } = useSession();
  const [saved, toggle, , saveError] = useSchedule(session.profileId);

  const withCredits = saved.filter((c) => c.credits);
  const total = withCredits.reduce((sum, c) => sum + Number(c.credits), 0);
  const clashes = conflicts(saved);

  return (
    <Screen>
      <View>
        <Title>Your schedule</Title>
        <Body muted>
          Fall 2026
          {withCredits.length > 0 ? ` · ${total} credits` : ""}
        </Body>
        <SaveError message={saveError} />
      </View>

      {saved.length === 0 ? (
        <Card>
          <Body muted>Nothing saved yet. Heart a recommended course on the portal to plan it here.</Body>
        </Card>
      ) : (
        <>
          {clashes.length > 0 && (
            <View style={styles.notice} accessibilityRole="alert">
              <Text style={styles.noticeTitle}>Time conflict</Text>
              {clashes.map(([a, b]) => (
                <Text key={`${a}-${b}`} style={styles.noticeText}>
                  {a} overlaps {b}
                </Text>
              ))}
            </View>
          )}
          <Card>
            <WeekGrid courses={saved} />
          </Card>
          <Card>
            <Eyebrow>Saved courses</Eyebrow>
            {saved.map((c, i) => (
              <View key={entryKey(c)} testID="schedule-item">
                {i > 0 && <View style={ui.divider} />}
                <View style={styles.row}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.itemTitle}>
                      {c.code} · {c.title}
                    </Text>
                    <Text style={styles.source}>
                      {[c.instructor, parseMeeting(c.meeting) ? c.meeting : "Time to be announced"].filter(Boolean).join(" · ")}
                    </Text>
                    {"rating" in c && <RmpLine rating={c.rating} instructor={c.instructor} />}
                  </View>
                  <HeartButton on onPress={() => toggle(c)} label={`Remove ${c.code} from your schedule`} />
                </View>
              </View>
            ))}
          </Card>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  notice: { borderWidth: 1, borderColor: colors.danger, borderRadius: 10, padding: 12, backgroundColor: "#fef3f2" },
  noticeTitle: { fontWeight: "700", color: colors.danger, marginBottom: 2 },
  noticeText: { color: colors.danger, fontSize: 13 },
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 6 },
  itemTitle: { fontSize: 15, fontWeight: "600", color: colors.ink },
  source: { fontSize: 12, color: colors.muted2, marginTop: 2 },
});
