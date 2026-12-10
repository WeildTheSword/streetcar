import { StyleSheet, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Card } from "../ui";
import { AvatarGroup } from "../AvatarGroup";
import { HeartButton } from "../HeartButton";
import { RmpLine } from "../RmpLine";
import { SectionPicker } from "../SectionPicker";
import { WeekGrid } from "../WeekGrid";
import { Pill } from "./CourseRow";
import { inProgressSummary, savedSummary } from "./ScheduleRow";
import { conflicts, parseMeeting } from "../../lib/meeting";
import { creditsLabel } from "../../lib/pastCourses";
import { useClassmates } from "../../lib/useClassmates";
import { entryKey } from "../../lib/useSchedule";
import { colors } from "../../theme";

const courseCount = (n) => `${n} ${n === 1 ? "course" : "courses"}`;
const creditSum = (list) => list.reduce((sum, item) => sum + Number(item.credits || 0), 0);

/** How a schedule entry reads under its title: who teaches it and when. */
const entryLine = (course) =>
  [course.instructor, parseMeeting(course.meeting) ? course.meeting : "Time to be announced"].filter(Boolean).join(" · ");

/** A white card with its heading in small capitals and any count to the right. */
export function TitledCard({ title, meta, children }) {
  return (
    <Card>
      <View style={styles.cardHead}>
        <Text style={styles.eyebrow}>{title}</Text>
        {meta ? <Text style={styles.meta}>{meta}</Text> : null}
      </View>
      {children}
    </Card>
  );
}

/** The planning term (S32, S33): any clash, the week with its keys, and Saved with hearts to remove. */
function PlanningView({ term, planned, toggle, replace }) {
  const clashes = conflicts(planned);
  /* who else has each saved course; the keys change with every heart, so that reads them again */
  const classmates = useClassmates(planned.map(entryKey));
  if (planned.length === 0) {
    return (
      <TitledCard title="Saved">
        <Text style={styles.muted}>Heart a course to plan it.</Text>
      </TitledCard>
    );
  }
  return (
    <View style={{ gap: 12 }}>
      {clashes.length > 0 ? (
        <View accessible accessibilityRole="alert" style={styles.alert}>
          <Ionicons name="alert-circle-outline" size={20} color={colors.rose} />
          <View style={{ flex: 1 }}>
            <Text style={styles.alertTitle}>Time conflict</Text>
            {clashes.map(([a, b]) => (
              <Text key={`${a}-${b}`} style={styles.alertText}>
                {a} overlaps {b}
              </Text>
            ))}
          </View>
        </View>
      ) : null}
      <TitledCard title={`My schedule · ${term.name}`} meta={savedSummary(planned)}>
        <WeekGrid
          courses={planned}
          legend={[
            { label: "Saved", tone: "saved" },
            { label: "Clashes", tone: "clash" },
          ]}
        />
      </TitledCard>
      <TitledCard title="Saved" meta={`${courseCount(planned.length)}, ${creditsLabel(creditSum(planned))}`}>
        {planned.map((course, at) => (
          <View key={`${entryKey(course)}#${at}`} testID="schedule-item" style={[styles.item, at > 0 && styles.rule]}>
            <View style={{ flex: 1 }}>
              <Text style={styles.itemTitle}>
                {course.code} · {course.title}
              </Text>
              <Text style={styles.line}>{entryLine(course)}</Text>
              {"rating" in course ? <RmpLine rating={course.rating} instructor={course.instructor} /> : null}
              {!course.meeting && !course.crn ? <SectionPicker termCode={term.code} course={course} onChoose={replace} /> : null}
              {classmates[entryKey(course)] ? (
                <AvatarGroup
                  people={classmates[entryKey(course)].people}
                  total={classmates[entryKey(course)].total}
                  style={{ marginTop: 6 }}
                />
              ) : null}
            </View>
            <HeartButton on onPress={() => toggle(course)} label={`Remove ${course.code} from your schedule`} />
          </View>
        ))}
        <Text style={styles.foot}>Heart a course in the catalogue to plan it here. Tap a filled heart to remove it.</Text>
      </TitledCard>
    </View>
  );
}

/** The current term (S34): the courses in progress on the week, and Enrolled, with no hearts. */
function NowView({ term, taking, record, entries, replace }) {
  const byCode = new Map(entries.map((entry) => [entry.code, entry]));
  const onWeek = taking.map((course) => byCode.get(course.code)).filter(Boolean);
  return (
    <View style={{ gap: 12 }}>
      <TitledCard title={`My schedule · ${term.name}`} meta={inProgressSummary(record)}>
        <WeekGrid courses={onWeek} legend={[{ label: "Enrolled, in progress", tone: "saved" }]} />
      </TitledCard>
      <TitledCard title={`Enrolled · ${term.name}`} meta={`${courseCount(taking.length)}, ${creditsLabel(creditSum(taking))}`}>
        {taking.length === 0 ? (
          <Text style={styles.muted}>{`No courses in progress on file for ${term.name}.`}</Text>
        ) : (
          taking.map((course, at) => {
            const entry = byCode.get(course.code);
            return (
              <View key={`${course.code}-${at}`} style={[styles.item, at > 0 && styles.rule]}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.itemTitle}>
                    {course.code} · {course.title}
                  </Text>
                  {entry ? <Text style={styles.line}>{entryLine(entry)}</Text> : null}
                  {entry && !entry.meeting && !entry.crn ? (
                    <SectionPicker termCode={term.code} course={entry} onChoose={replace} />
                  ) : null}
                </View>
                <Pill>In progress</Pill>
              </View>
            );
          })
        )}
        <Text style={styles.foot}>You are taking these now, so there are no hearts here. Grades arrive when the term ends.</Text>
      </TitledCard>
    </View>
  );
}

/**
 * Courses > My schedule for the planning term (what is hearted for it) or the
 * current term (what the record says is in progress). A past term is
 * PastTermView.
 */
export function ScheduleView({ term, planned, taking, record, entries, toggle, replace }) {
  return term.kind === "now" ? (
    <NowView term={term} taking={taking} record={record} entries={entries} replace={replace} />
  ) : (
    <PlanningView term={term} planned={planned} toggle={toggle} replace={replace} />
  );
}

const styles = StyleSheet.create({
  cardHead: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", alignItems: "baseline", gap: 8, marginBottom: 10 },
  eyebrow: { fontSize: 11, fontWeight: "600", letterSpacing: 1.4, textTransform: "uppercase", color: colors.muted2 },
  meta: { fontSize: 13, color: colors.muted },
  muted: { fontSize: 14, color: colors.muted },
  alert: {
    flexDirection: "row",
    gap: 10,
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#fbc4d0",
    backgroundColor: "#fff1f3",
  },
  alertTitle: { fontSize: 15, fontWeight: "700", color: colors.rose },
  alertText: { fontSize: 14, color: colors.rose, marginTop: 2 },
  item: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10 },
  rule: { borderTopWidth: 1, borderTopColor: colors.hairline },
  itemTitle: { fontSize: 15, fontWeight: "700", color: colors.ink },
  line: { fontSize: 13, color: colors.muted, marginTop: 3 },
  foot: { fontSize: 13, color: colors.muted, marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: colors.hairline },
});
