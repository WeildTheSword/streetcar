import { useEffect, useRef, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { HeroHeader, Segmented } from "../../components/kit";
import { Screen } from "../../components/ui";
import { SaveError } from "../../components/SaveError";
import { CatalogueView } from "../../components/courses/CatalogueView";
import { PastTermView } from "../../components/courses/PastTermView";
import { ScheduleRow } from "../../components/courses/ScheduleRow";
import { ScheduleView } from "../../components/courses/ScheduleView";
import { SemesterSheet } from "../../components/courses/SemesterSheet";
import { api } from "../../lib/api";
import {
  CURRENT_TERM,
  PLANNING_TERM,
  coursesIn,
  latestProfile,
  nowCourses,
  plannedEntries,
  profileCodes,
  resolveTerm,
  termsFor,
} from "../../lib/terms";
import { useCompletedCourses } from "../../lib/useCompletedCourses";
import { useLoad } from "../../lib/useLoad";
import { useSchedule } from "../../lib/useSchedule";
import { useSession } from "../../lib/session";
import { colors, radius } from "../../theme";

/* "CMPS 1500", "cmps-1500" and "CMPS1500" are the same course */
const normalize = (code) => (code ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
const one = (value) => (Array.isArray(value) ? value[0] : value);
/* how much of the page stays above a section scrolled to, pt, and how long the page follows it */
const SECTION_ROOM = 16;
const FOLLOW_MS = 1600;

const TABS = [
  { key: "catalogue", label: "Catalogue" },
  { key: "schedule", label: "My schedule" },
];

/** A past term reached from Catalogue: it opened in My schedule, with a way back (S37). */
function OpenedNote({ term }) {
  return (
    <View testID="opened-note" style={styles.note}>
      <Ionicons name="information-circle-outline" size={18} color="#0c4a6e" />
      <Text style={styles.noteText}>
        <Text style={{ fontWeight: "700" }}>{`${term.name} opened in My schedule.`}</Text>
        {" The catalogue lists terms you can still take. "}
        <Text
          accessibilityRole="link"
          accessibilityLabel={`Back to the ${PLANNING_TERM.name} catalogue`}
          onPress={() => router.setParams({ term: PLANNING_TERM.code, tab: "catalogue" })}
          style={styles.noteLink}
        >
          {`Back to the ${PLANNING_TERM.name} catalogue`}
        </Text>
      </Text>
    </View>
  );
}

/**
 * The Courses tab (S28 to S37): the catalogue, the student's schedule and
 * their record behind one semester picker. `?tab=catalogue|schedule` picks
 * the view and `?term=<code>` the term (the current one by default). A past
 * term has no catalogue, so it always shows My schedule; reached from
 * Catalogue it says so, with a way back.
 */
export default function Courses() {
  const { session } = useSession();
  const params = useLocalSearchParams();
  /* `?section=recommended` (Dawn's courses step) scrolls Recommended for you near the top once
     the catalogue and the strip in it are laid out, and again while the notes above it load in
     and push it down; after a moment it is taken off the URL, so the next ask scrolls again */
  const section = one(params.section);
  const scroller = useRef(null);
  const [catalogueAt, setCatalogueAt] = useState(null);
  const [recommendedAt, setRecommendedAt] = useState(null);
  useEffect(() => {
    if (section !== "recommended" || catalogueAt == null || recommendedAt == null) return;
    scroller.current?.scrollTo({ x: 0, y: Math.max(0, catalogueAt + recommendedAt - SECTION_ROOM), animated: true });
  }, [section, catalogueAt, recommendedAt]);
  useEffect(() => {
    if (section !== "recommended") return;
    const done = setTimeout(() => router.setParams({ section: undefined }), FOLLOW_MS);
    return () => clearTimeout(done);
  }, [section]);
  const code = one(params.term) || CURRENT_TERM.code;
  const asked = one(params.tab) === "schedule" ? "schedule" : "catalogue";
  /* the past term the picker opened from Catalogue, for its note */
  const [opened, setOpened] = useState(null);

  const [entries, toggle, isSaved, saveError, replace] = useSchedule(session.profileId);
  const { courses: record, status: recordStatus, codes: audited } = useCompletedCourses(session.profileId);
  const { data: table, error: tableError, reload: reloadTable } = useLoad(api.courses);
  const { data: submissions, error: submissionsError } = useLoad(api.submissions);

  const terms = termsFor(record);
  const term = resolveTerm(code, terms);
  const past = term.kind === "past";
  const tab = past ? "schedule" : asked;
  const fromCatalogue = past && (asked === "catalogue" || opened === term.code);
  const planned = plannedEntries(entries, record);
  const profile = latestProfile(submissions ?? []);

  /* completed: from the transcript, and from the latest submitted academic profile */
  const completed = new Set([...audited, ...profileCodes(profile)].map(normalize));
  const inProgress = new Set(nowCourses(record).map((course) => normalize(course.code)));

  const chooseTerm = (next) => {
    const nextPast = resolveTerm(next, terms).kind === "past";
    setOpened(nextPast && tab === "catalogue" ? next : null);
    router.setParams({ term: next, tab: nextPast ? "schedule" : tab });
  };
  const chooseTab = (next) => {
    if (next === "catalogue" && past) {
      /* a past term has no catalogue: Catalogue goes to the planning term's */
      router.setParams({ term: PLANNING_TERM.code, tab: "catalogue" });
      return;
    }
    router.setParams({ tab: next });
  };

  let body;
  if (past) {
    body =
      recordStatus === "loading" ? (
        <Text style={styles.muted}>Loading your record…</Text>
      ) : (
        <PastTermView
          term={term}
          courses={coursesIn(record, term)}
          profile={profile}
          profileLoaded={submissions !== null || Boolean(submissionsError)}
        />
      );
  } else if (tab === "schedule") {
    body =
      recordStatus === "loading" ? (
        <Text style={styles.muted}>Loading your schedule…</Text>
      ) : (
        <ScheduleView
          term={term}
          planned={planned}
          taking={nowCourses(record)}
          record={record}
          entries={entries}
          toggle={toggle}
          replace={replace}
        />
      );
  } else {
    body = (
      <>
        <ScheduleRow term={term} record={record} planned={planned} onOpen={() => chooseTab("schedule")} />
        <View testID="catalogue-place" onLayout={(event) => setCatalogueAt(event.nativeEvent.layout.y)}>
          <CatalogueView
            term={term}
            profileId={session.profileId}
            table={table}
            tableError={tableError}
            reloadTable={reloadTable}
            isCompleted={(courseCode) => completed.has(normalize(courseCode))}
            inProgress={inProgress}
            entries={entries}
            isSaved={isSaved}
            toggle={toggle}
            onChooseTerm={(next) => router.setParams({ term: next, tab: "catalogue" })}
            onRecommendedAt={setRecommendedAt}
          />
        </View>
      </>
    );
  }

  return (
    <Screen scrollRef={scroller}>
      <HeroHeader title="COURSES." subline="THE CATALOGUE, YOUR SCHEDULE AND YOUR RECORD IN ONE PLACE." />
      <Segmented options={TABS} value={tab} onChange={chooseTab} accessibilityLabel="Courses views" />
      <View style={{ marginTop: 8 }}>
        <SemesterSheet term={term} terms={terms} record={record} planned={planned} onChoose={chooseTerm} />
      </View>
      <View style={styles.rule} />
      <SaveError message={saveError} />
      {fromCatalogue ? <OpenedNote term={term} /> : null}
      {body}
    </Screen>
  );
}

const styles = StyleSheet.create({
  rule: { height: 2, backgroundColor: colors.ink, marginVertical: 8, marginHorizontal: -16 },
  muted: { fontSize: 15, color: colors.muted },
  note: {
    flexDirection: "row",
    gap: 10,
    alignItems: "flex-start",
    padding: 14,
    borderRadius: radius,
    borderWidth: 1,
    borderColor: "#bae6fd",
    backgroundColor: "#f0f9ff",
  },
  noteText: { flex: 1, fontSize: 14, lineHeight: 20, color: "#0c4a6e" },
  noteLink: { fontWeight: "700", color: colors.burgundy, textDecorationLine: "underline" },
});
