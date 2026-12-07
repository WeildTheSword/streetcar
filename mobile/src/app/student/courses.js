import { useEffect, useState } from "react";
import { StyleSheet, Text, TextInput, View } from "react-native";
import {
  Body,
  Card,
  Eyebrow,
  Loadable,
  Screen,
  Title,
  styles as ui,
} from "../../components/ui";
import { HeartButton } from "../../components/HeartButton";
import { RmpLine } from "../../components/RmpLine";
import { SaveError } from "../../components/SaveError";
import { ApiError, api } from "../../lib/api";
import { useCompletedCourses } from "../../lib/useCompletedCourses";
import { useSchedule } from "../../lib/useSchedule";
import { useSession } from "../../lib/session";
import { colors, radius } from "../../theme";

const DEBOUNCE_MS = 300;
const LIMIT = 50;

/** One section of a course: who teaches it, when and where, with a heart that puts it on the schedule. */
function SectionRow({ course, section, first, saved, onSave }) {
  const detail = [section.instructor, section.meeting, section.location]
    .filter(Boolean)
    .join(" · ");
  return (
    <View>
      {!first && <View style={ui.divider} />}
      <View style={ui.row}>
        <View style={{ flex: 1 }}>
          <Text style={styles.sectionTitle}>Section {section.section}</Text>
          {detail ? <Text style={styles.detail}>{detail}</Text> : null}
          <RmpLine rating={section.rating} instructor={section.instructor} />
        </View>
        <HeartButton
          on={saved}
          onPress={onSave}
          label={`Save ${course.code} section ${section.section} to your schedule`}
        />
      </View>
    </View>
  );
}

/** The course catalogue: Fall 2026 courses from tulanecourses.com, searched through GET /catalog. */
export default function Courses() {
  const { session } = useSession();
  const [query, setQuery] = useState("");
  const [term, setTerm] = useState("");
  const [, toggle, isSaved, saveError] = useSchedule(session.profileId);
  const { codes: completed } = useCompletedCourses(session.profileId);

  /* the search waits for a pause in typing */
  useEffect(() => {
    const timer = setTimeout(() => setTerm(query), DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [query]);

  /* a server that does not have /catalog yet (404) gets the plain course list, filtered here */
  const [result, setResult] = useState({ term: null, data: null, error: null });
  const [again, setAgain] = useState(0);
  useEffect(() => {
    let alive = true;
    const q = term.trim().toLowerCase();
    const fetchCourses = async () => {
      try {
        return { legacy: false, items: await api.catalog(term, LIMIT) };
      } catch (e) {
        if (!(e instanceof ApiError) || e.status !== 404) throw e;
        const all = await api.courses();
        return {
          legacy: true,
          items: q ? all.filter((c) => `${c.code} ${c.title} ${c.description}`.toLowerCase().includes(q)) : all,
        };
      }
    };
    fetchCourses().then(
      (data) => alive && setResult({ term, data, error: null }),
      (e) => alive && setResult((prev) => ({ term, data: prev.data, error: e.message })),
    );
    return () => {
      alive = false;
    };
  }, [term, again]);
  const { data, error } = result;
  const loading = result.term !== term;
  const reload = () => setAgain((n) => n + 1);

  return (
    <Screen refreshing={loading && !!data} onRefresh={reload}>
      <View>
        <Title>Course catalogue</Title>
        <Body muted>Fall 2026 · from tulanecourses.com</Body>
        <SaveError message={saveError} />
      </View>
      <TextInput
        value={query}
        onChangeText={setQuery}
        onSubmitEditing={() => setTerm(query)}
        returnKeyType="search"
        placeholder="Search by code, title or topic"
        placeholderTextColor={colors.muted2}
        style={styles.search}
        autoCorrect={false}
        autoCapitalize="none"
      />
      <Loadable loading={loading} error={error} data={data} onRetry={reload}>
        {({ legacy, items: courses }) => (
          <>
            {legacy && (
              <Body muted>
                The full Fall 2026 catalogue arrives with the next server
                update.
              </Body>
            )}
            {courses.length === 0 ? (
              <Body muted>No courses match that search.</Body>
            ) : (
              courses.slice(0, LIMIT).map((c) => (
                <Card key={c.code}>
                  <View style={ui.row}>
                    <Text style={styles.code}>{c.code}</Text>
                    {completed.has(c.code) && <Text style={styles.completed}>Completed</Text>}
                  </View>
                  <Text style={styles.title}>{c.title}</Text>
                  {(c.creditsText ?? c.credits) != null && (
                    <Text style={styles.credits}>
                      {c.creditsText ?? c.credits} credits
                    </Text>
                  )}
                  {c.description ? (
                    <Body muted numberOfLines={3} style={{ marginTop: 4 }}>
                      {c.description}
                    </Body>
                  ) : null}
                  {!legacy && c.sections?.length > 0 && (
                    <View style={{ marginTop: 8 }}>
                      <Eyebrow>Sections</Eyebrow>
                      {c.sections.map((sec, i) => (
                        <SectionRow
                          key={sec.crn ?? `${c.code}-${sec.section}`}
                          course={c}
                          section={sec}
                          first={i === 0}
                          saved={isSaved(sec.crn ?? c.code)}
                          onSave={() =>
                            toggle({
                              code: c.code,
                              title: c.title,
                              credits: c.credits ?? null,
                              instructor: sec.instructor ?? null,
                              meeting: sec.meeting ?? null,
                              section: sec.section,
                              crn: sec.crn ?? null,
                              rating: sec.rating ?? null,
                            })
                          }
                        />
                      ))}
                    </View>
                  )}
                </Card>
              ))
            )}
          </>
        )}
      </Loadable>
    </Screen>
  );
}

const styles = StyleSheet.create({
  search: {
    borderWidth: 1,
    borderColor: colors.hairlineStrong,
    borderRadius: radius,
    backgroundColor: colors.surface,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    color: colors.ink,
  },
  code: {
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 1,
    color: colors.burgundy,
  },
  completed: {
    fontSize: 11,
    fontWeight: "600",
    color: colors.green,
    borderWidth: 1,
    borderColor: colors.green,
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 1,
    overflow: "hidden",
  },
  title: { fontSize: 16, fontWeight: "600", color: colors.ink, marginTop: 2 },
  credits: { fontSize: 12, color: colors.muted2, marginTop: 2 },
  sectionTitle: { fontSize: 13.5, fontWeight: "600", color: colors.ink },
  detail: { fontSize: 12, color: colors.muted2, marginTop: 2 },
});
