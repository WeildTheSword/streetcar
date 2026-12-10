import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { AvatarGroup } from "../AvatarGroup";
import { HeartButton } from "../HeartButton";
import { RmpLine } from "../RmpLine";
import { colors } from "../../theme";

/** A section as the schedule saves it. */
const asEntry = (course, section) => ({
  code: course.code,
  title: course.title,
  credits: course.credits ?? null,
  instructor: section.instructor ?? null,
  meeting: section.meeting ?? null,
  section: section.section,
  crn: section.crn ?? null,
  rating: section.rating ?? null,
});

/** A small pill: mint for Completed and In progress. */
export function Pill({ children, tone = "mint" }) {
  return <Text style={[styles.pill, TONES[tone] ?? TONES.mint]}>{children}</Text>;
}

const TONES = {
  mint: { color: "#047857", backgroundColor: "#dcf5ea" },
  sky: { color: "#0c4a6e", backgroundColor: "#e0f2fe" },
  amber: { color: "#92400e", backgroundColor: "#fdf0c8" },
  grey: { color: colors.muted, backgroundColor: "#efeee9" },
};

/** One section of an open course: who teaches it, when and where, its RMP line, on a term still to
 *  take a heart, and under it who else has it saved. */
function SectionRow({ course, section, first, saved, onSave, classmates }) {
  const detail = [section.instructor, section.meeting, section.location].filter(Boolean).join(" · ");
  return (
    <View style={[styles.section, !first && styles.sectionRule]}>
      <View style={{ flex: 1 }}>
        <Text style={styles.sectionTitle}>Section {section.section}</Text>
        {detail ? <Text style={styles.detail}>{detail}</Text> : null}
        <RmpLine rating={section.rating} instructor={section.instructor} />
        {classmates ? <AvatarGroup people={classmates.people} total={classmates.total} style={{ marginTop: 6 }} /> : null}
      </View>
      {onSave ? (
        <HeartButton on={saved} onPress={onSave} label={`Save ${course.code} section ${section.section} to your schedule`} />
      ) : null}
    </View>
  );
}

/**
 * One catalogue course (S28, S30, S31). Closed, a line: code and title, the
 * first section's instructor and time, and Completed or In progress. Pressed,
 * it opens: credits, description and every section. `toggle` is null on a
 * term being taken, so no hearts show.
 */
export function CourseRow({ course, completed, inProgress, isSaved, toggle, classmates }) {
  const [open, setOpen] = useState(false);
  const first = course.sections?.[0];
  const line = first ? [first.instructor, first.meeting].filter(Boolean).join(" · ") : "";
  const credits = course.creditsText ?? course.credits;
  return (
    <View testID={`course-${course.code}`} style={styles.course}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${course.code} · ${course.title}`}
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen((on) => !on)}
        style={styles.head}
      >
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>{`${course.code} · ${course.title}`}</Text>
          {line ? <Text style={styles.detail}>{line}</Text> : null}
        </View>
        <View style={styles.pills}>
          {completed ? <Pill>Completed</Pill> : null}
          {inProgress ? <Pill>In progress</Pill> : null}
        </View>
        <Ionicons name={open ? "chevron-up" : "chevron-down"} size={16} color={colors.muted2} />
      </Pressable>
      {open ? (
        <View style={styles.body}>
          {credits != null ? <Text style={styles.credits}>{`${credits} credits`}</Text> : null}
          {course.description ? <Text style={styles.description}>{course.description}</Text> : null}
          {course.sections?.length > 0 ? (
            <View style={{ marginTop: 10 }}>
              <Text style={styles.eyebrow}>Sections</Text>
              {course.sections.map((section, at) => (
                <SectionRow
                  key={section.crn ?? `${course.code}-${section.section}`}
                  course={course}
                  section={section}
                  first={at === 0}
                  saved={isSaved(section.crn ?? course.code)}
                  classmates={section.crn != null ? classmates?.[String(section.crn)] : undefined}
                  onSave={toggle ? () => toggle(asEntry(course, section)) : null}
                />
              ))}
            </View>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  course: { borderTopWidth: 1, borderTopColor: colors.hairline },
  head: { minHeight: 44, flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 12 },
  title: { fontSize: 15.5, fontWeight: "700", color: colors.ink },
  detail: { fontSize: 13, color: colors.muted, marginTop: 3 },
  pills: { alignItems: "flex-end", gap: 4 },
  pill: {
    fontSize: 12,
    fontWeight: "600",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    overflow: "hidden",
  },
  body: { paddingBottom: 14 },
  credits: { fontSize: 13, color: colors.muted2 },
  description: { fontSize: 14, lineHeight: 20, color: colors.ink2, marginTop: 6 },
  eyebrow: { fontSize: 11, fontWeight: "600", letterSpacing: 1.4, textTransform: "uppercase", color: colors.muted2 },
  section: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10 },
  sectionRule: { borderTopWidth: 1, borderTopColor: colors.hairline },
  sectionTitle: { fontSize: 15, fontWeight: "700", color: colors.ink },
});
