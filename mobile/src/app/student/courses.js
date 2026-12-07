import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { router } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import {
  Body,
  Card,
  Eyebrow,
  Loadable,
  Screen,
  Title,
  styles as ui,
} from "../../components/ui";
import { AvatarGroup } from "../../components/AvatarGroup";
import { HeartButton } from "../../components/HeartButton";
import { RmpLine } from "../../components/RmpLine";
import { SaveError } from "../../components/SaveError";
import { ApiError, api } from "../../lib/api";
import { useClassmates } from "../../lib/useClassmates";
import { useCompletedCourses } from "../../lib/useCompletedCourses";
import { useLoad } from "../../lib/useLoad";
import { formatDateTime } from "../../components/student/StudentPage";
import { entryKey, useSchedule } from "../../lib/useSchedule";
import { useSession } from "../../lib/session";
import { colors, radius } from "../../theme";

const DEBOUNCE_MS = 300;
const LIMIT = 50;

/* "CMPS 1500", "cmps-1500" and "CMPS1500" are the same course, as on the website */
const normalize = (code) => (code ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");

/** The most recent submission, by createdAt and then id. */
function latestOf(submissions) {
  return [...submissions].sort(
    (a, b) => new Date(b.createdAt ?? 0) - new Date(a.createdAt ?? 0) || (b.id ?? 0) - (a.id ?? 0),
  )[0];
}

/** The course codes a submission lists as completed, trimmed and without blanks. */
const completedCodes = (submission) =>
  (submission?.completedCourses ?? "")
    .split(",")
    .map((code) => code.trim())
    .filter(Boolean);

/* as the website's Courses page: the course table and the student's profiles, the latest of which says what they completed */
const loadRecord = () =>
  Promise.all([api.courses(), api.submissions()]).then(([courses, submissions]) => ({
    courses: courses ?? [],
    latest: latestOf(submissions ?? []),
  }));

/** The record panel's heading, with a document icon so the card reads as the student's own record. */
function RecordHeading({ style }) {
  return (
    <View style={[ui.row, { gap: 6 }, style]}>
      <Ionicons name="document-text-outline" size={15} color={colors.muted} testID="record-icon" />
      <Eyebrow style={{ marginBottom: 0 }}>Your record</Eyebrow>
    </View>
  );
}

/** "Your record", as the website's: from the latest submitted profile, the completed courses
 *  the catalogue does not have, or a prompt to submit a profile first. */
function RecordCard({ record, error }) {
  if (!record) {
    return error ? (
      <Card>
        <RecordHeading style={{ marginBottom: 6 }} />
        <Body muted style={styles.small}>Could not load your record. Pull down to try again.</Body>
      </Card>
    ) : null;
  }
  const completed = completedCodes(record.latest);
  const catalogue = new Set(record.courses.map((c) => normalize(c.code)));
  const outside = completed.filter((code) => !catalogue.has(normalize(code)));
  return (
    <Card>
      <View style={[ui.row, { marginBottom: 6 }]}>
        <RecordHeading style={{ flex: 1 }} />
        {record.latest ? <Text style={styles.meta}>{completed.length} completed</Text> : null}
      </View>
      {!record.latest ? (
        <View>
          <Body muted style={styles.small}>
            No profile submitted yet. Submit one to mark the courses you have completed.
          </Body>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Submit a profile"
            hitSlop={8}
            onPress={() => router.navigate("/student/profiles")}
            style={{ alignSelf: "flex-start", marginTop: 8 }}
          >
            <Text style={styles.link}>Submit a profile</Text>
          </Pressable>
        </View>
      ) : (
        <View style={{ gap: 8 }}>
          {formatDateTime(record.latest.createdAt) ? (
            <Text style={styles.meta}>From your profile submitted {formatDateTime(record.latest.createdAt)}.</Text>
          ) : null}
          <Text style={styles.subhead}>Not in the catalogue</Text>
          {outside.length === 0 ? (
            <Body muted style={styles.small}>Every completed course is in the catalogue.</Body>
          ) : (
            <View accessibilityLabel="Completed courses not in the catalogue" style={styles.chips}>
              {outside.map((code) => (
                <Text key={code} testID="outside-course" style={styles.chip}>
                  {code}
                </Text>
              ))}
            </View>
          )}
        </View>
      )}
    </Card>
  );
}

/** One section of a course: who teaches it, when and where, with a heart that puts it on the schedule,
 *  and under it the other students who have it saved. */
function SectionRow({ course, section, first, saved, onSave, classmates }) {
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
          {classmates && (
            <AvatarGroup people={classmates.people} total={classmates.total} style={{ marginTop: 6 }} />
          )}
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
  const [saved, toggle, isSaved, saveError] = useSchedule(session.profileId);
  const { codes: audited } = useCompletedCourses(session.profileId);
  const { data: record, error: recordError, reload: reloadRecord } = useLoad(loadRecord);
  /* completed: from the degree audit, and from the latest submitted profile as on the website */
  const completed = new Set([...audited, ...completedCodes(record?.latest)].map(normalize));
  const isCompleted = (code) => completed.has(normalize(code));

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
  /* the sections on screen, for who else has each saved; read again after a heart or an unheart */
  const sectionKeys =
    data && !data.legacy ? data.items.slice(0, LIMIT).flatMap((c) => (c.sections ?? []).map((sec) => sec.crn)) : [];
  const classmates = useClassmates(sectionKeys, saved.map(entryKey).join(","));
  const reload = () => {
    setAgain((n) => n + 1);
    reloadRecord();
  };

  return (
    <Screen refreshing={loading && !!data} onRefresh={reload}>
      <View>
        <Title>Course catalogue</Title>
        <Body muted>Fall 2026 · from tulanecourses.com</Body>
        <SaveError message={saveError} />
      </View>
      <RecordCard record={record} error={recordError} />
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
            {courses.length > 0 && (
              <Text testID="catalogue-meta" style={styles.meta}>
                {Math.min(courses.length, LIMIT)} courses · {courses.slice(0, LIMIT).filter((c) => isCompleted(c.code)).length} completed
              </Text>
            )}
            {courses.length === 0 ? (
              <Body muted>No courses match that search.</Body>
            ) : (
              courses.slice(0, LIMIT).map((c) => (
                <Card key={c.code}>
                  <View style={ui.row}>
                    <Text style={styles.code}>{c.code}</Text>
                    {isCompleted(c.code) && <Text style={styles.completed}>Completed</Text>}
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
                          classmates={sec.crn != null ? classmates[String(sec.crn)] : undefined}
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
  meta: { fontSize: 12, color: colors.muted2 },
  small: { fontSize: 13 },
  subhead: { fontSize: 12.5, fontWeight: "600", color: colors.ink2 },
  link: { fontSize: 13, fontWeight: "600", color: colors.burgundy },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  chip: {
    fontSize: 11.5,
    fontWeight: "600",
    color: colors.muted,
    backgroundColor: "#eceae5",
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 3,
    overflow: "hidden",
  },
});
