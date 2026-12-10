import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { fetchTermCatalog } from "../lib/courseCatalog";
import { CURRENT_TERM, resolveTerm } from "../lib/terms";
import { colors } from "../theme";

/** For a saved course with no meeting and no section (one a transcript put on the schedule): when the
 *  term's catalogue (`termCode`, the current term by default) lists several sections, a "Choose your
 *  section" link that opens them; the one picked is handed to `onChoose(course, entry)`. */
export function SectionPicker({ course, onChoose, termCode = CURRENT_TERM.code }) {
  const [sections, setSections] = useState([]);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let alive = true;
    Promise.resolve()
      .then(() => fetchTermCatalog(resolveTerm(termCode, []), course.code, 10))
      .then(
        (found) => {
          const match = (Array.isArray(found?.courses) ? found.courses : []).find((c) => c.code === course.code);
          if (alive) setSections(match?.sections ?? []);
        },
        () => {},
      );
    return () => {
      alive = false;
    };
  }, [termCode, course.code]);

  if (sections.length < 2) return null;
  return (
    <View style={{ marginTop: 6 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Choose your section"
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen((on) => !on)}
        style={styles.toggle}
      >
        <Text style={styles.link}>Choose your section</Text>
      </Pressable>
      {open &&
        sections.map((s) => {
          const label = [s.meeting ?? "Time to be announced", s.instructor].filter(Boolean).join(" · ");
          return (
            <Pressable
              key={s.crn ?? s.section}
              accessibilityRole="button"
              accessibilityLabel={label}
              style={styles.option}
              onPress={() =>
                onChoose(course, {
                  code: course.code,
                  title: course.title,
                  credits: course.credits ?? null,
                  instructor: s.instructor ?? null,
                  meeting: s.meeting ?? null,
                  section: s.section ?? null,
                  crn: s.crn ?? null,
                  rating: s.rating ?? null,
                })
              }
            >
              <Text style={styles.optionText}>{label}</Text>
            </Pressable>
          );
        })}
    </View>
  );
}

const styles = StyleSheet.create({
  toggle: { minHeight: 44, justifyContent: "center", alignSelf: "flex-start" },
  link: { fontSize: 13, fontWeight: "600", color: colors.burgundy, textDecorationLine: "underline" },
  option: { marginTop: 6, minHeight: 44, justifyContent: "center", borderWidth: 1, borderColor: colors.hairline, borderRadius: 10, paddingVertical: 8, paddingHorizontal: 10 },
  optionText: { fontSize: 13, color: colors.ink },
});
