import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Body, Button, Card, Eyebrow, Screen, Title, styles as ui } from "../../components/ui";
import { AuditImportSheet } from "../../components/audit/AuditImportSheet";
import { PastCourses } from "../../components/audit/PastCourses";
import { AvatarGroup } from "../../components/AvatarGroup";
import { RmpLine } from "../../components/RmpLine";
import { SectionPicker } from "../../components/SectionPicker";
import { SaveError } from "../../components/SaveError";
import { HeartButton } from "../../components/HeartButton";
import { WeekGrid } from "../../components/WeekGrid";
import { conflicts, parseMeeting } from "../../lib/meeting";
import { useClassmates } from "../../lib/useClassmates";
import { useCompletedCourses } from "../../lib/useCompletedCourses";
import { leaveOutCurrent } from "../../lib/pastCourses";
import { entryKey, useSchedule } from "../../lib/useSchedule";
import { useSession } from "../../lib/session";
import { colors } from "../../theme";

/** The weekly planner: the courses hearted on the portal, laid out Monday to Friday. */
export default function StudentSchedule() {
  const { session } = useSession();
  const [saved, toggle, , saveError, replace] = useSchedule(session.profileId);
  const past = useCompletedCourses(session.profileId);
  const pastCourses = leaveOutCurrent(past.courses);
  const [importing, setImporting] = useState(false);

  const withCredits = saved.filter((c) => c.credits);
  const total = withCredits.reduce((sum, c) => sum + Number(c.credits), 0);
  const clashes = conflicts(saved);
  /* who else has each saved course; the keys change with every heart, so that reads them again */
  const classmates = useClassmates(saved.map(entryKey));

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

      {past.status !== "loading" && pastCourses.length === 0 && (
        <Card>
          <Eyebrow>Past courses</Eyebrow>
          <Body muted>Add what you have already taken from your degree audit, so it shows up here and on the catalogue.</Body>
          <Button title="Add your past courses" onPress={() => setImporting(true)} style={{ marginTop: 12 }} />
        </Card>
      )}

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
                    {!c.meeting && !c.crn && <SectionPicker course={c} onChoose={replace} />}
                    {classmates[entryKey(c)] && (
                      <AvatarGroup
                        people={classmates[entryKey(c)].people}
                        total={classmates[entryKey(c)].total}
                        style={{ marginTop: 6 }}
                      />
                    )}
                  </View>
                  <HeartButton on onPress={() => toggle(c)} label={`Remove ${c.code} from your schedule`} />
                </View>
              </View>
            ))}
          </Card>
        </>
      )}

      {pastCourses.length > 0 && (
        <>
          <PastCourses courses={pastCourses} />
          <Pressable accessibilityRole="link" onPress={() => setImporting(true)} style={styles.update}>
            <Text style={styles.updateText}>Update from your degree audit</Text>
          </Pressable>
        </>
      )}

      {importing && <AuditImportSheet save={past.save} onClose={() => setImporting(false)} />}
    </Screen>
  );
}

const styles = StyleSheet.create({
  notice: { borderWidth: 1, borderColor: colors.danger, borderRadius: 10, padding: 12, backgroundColor: "#fef3f2" },
  noticeTitle: { fontWeight: "700", color: colors.danger, marginBottom: 2 },
  noticeText: { color: colors.danger, fontSize: 13 },
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 6 },
  update: { alignSelf: "center", paddingVertical: 8 },
  updateText: { fontSize: 14, fontWeight: "600", color: colors.burgundy, textDecorationLine: "underline" },
  itemTitle: { fontSize: 15, fontWeight: "600", color: colors.ink },
  source: { fontSize: 12, color: colors.muted2, marginTop: 2 },
});
