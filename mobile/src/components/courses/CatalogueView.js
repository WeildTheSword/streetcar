import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Button, Card } from "../ui";
import { CourseRow } from "./CourseRow";
import { RecommendedStrip } from "./RecommendedStrip";
import { fetchTermCatalog } from "../../lib/courseCatalog";
import { PLANNING_TERM, resolveTerm } from "../../lib/terms";
import { useClassmates } from "../../lib/useClassmates";
import { colors, radius } from "../../theme";

const DEBOUNCE_MS = 300;
const LIMIT = 50;

/* "CMPS 1500", "cmps-1500" and "CMPS1500" are the same course */
const normalize = (code) => (code ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");

/**
 * The Core list, as the web's: each GET /courses course the term's catalogue
 * holds, looked up by its own code, keeping only the exact code, and matched
 * on code or title against the search box. `shown` says which term.
 */
async function fetchCoreCatalog(term, codes, search) {
  const found = await Promise.all(codes.map((code) => fetchTermCatalog(term, code, LIMIT)));
  const text = search.trim().toLowerCase();
  const matches = (course) =>
    !text || course.code.toLowerCase().includes(text) || (course.title ?? "").toLowerCase().includes(text);
  const courses = found
    .flatMap((each, at) => (each?.courses ?? []).filter((course) => normalize(course.code) === normalize(codes[at])))
    .filter(matches);
  return { courses, shown: found[0]?.shown ?? term };
}

/** A list's state before its first load. */
const NOTHING_LOADED = { code: null, search: null, attempt: -1, key: null, courses: null, shown: null, error: null };

const SKY = { box: { borderColor: "#bae6fd", backgroundColor: "#f0f9ff" }, text: { color: "#0c4a6e" } };
const AMBER = { box: { borderColor: "#fcd34d", backgroundColor: "#fffbeb" }, text: { color: "#78350f" } };

/** A note in a soft box with an info icon: sky for the browse note, amber for the fallback. */
function Note({ testID, tone = "sky", children }) {
  const look = tone === "amber" ? AMBER : SKY;
  return (
    <View testID={testID} style={[styles.note, look.box]}>
      <Ionicons name="information-circle-outline" size={18} color={look.text.color} />
      <Text style={[styles.noteText, look.text]}>{children}</Text>
    </View>
  );
}

/** An All or Core list chip. */
function Chip({ label, on, onPress }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: on }}
      onPress={onPress}
      style={[styles.chip, on && styles.chipOn]}
    >
      <Text style={[styles.chipText, on && styles.chipTextOn]}>{label}</Text>
    </Pressable>
  );
}

/**
 * Courses > Catalogue (S28, S30, S31) for the planning or the current term.
 * On the planning term Recommended for you leads and every section has a
 * heart; the current term is being taken, so it is browse only. Until Tulane
 * publishes the planning term, its catalogue is the current one, marked so.
 */
export function CatalogueView({ term, profileId, table, tableError, reloadTable, isCompleted, inProgress, entries, isSaved, toggle, onChooseTerm, onRecommendedAt }) {
  const planning = term.kind === "planning";
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [coreOnly, setCoreOnly] = useState(false);
  const [result, setResult] = useState(NOTHING_LOADED);
  const [coreResult, setCoreResult] = useState(NOTHING_LOADED);
  /* the Core list's codes, one per course, as a key its lookups can depend on; null until GET /courses is in */
  const coreKey = table
    ? JSON.stringify([...new Map((table ?? []).map((course) => [normalize(course.code), course.code])).values()])
    : null;

  /* the search waits for a pause in typing */
  useEffect(() => {
    const timer = setTimeout(() => setSearch(query), DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [query]);

  const code = term.code;
  useEffect(() => {
    let alive = true;
    fetchTermCatalog(resolveTerm(code, []), search, LIMIT).then(
      (found) => alive && setResult({ code, search, attempt, courses: found?.courses ?? [], shown: found?.shown ?? null, error: null }),
      (failure) => alive && setResult((previous) => ({ ...previous, code, search, attempt, error: failure.message })),
    );
    return () => {
      alive = false;
    };
  }, [code, search, attempt]);

  /* the Core list, looked up while its chip is on and GET /courses is in */
  useEffect(() => {
    if (!coreOnly || coreKey === null) return undefined;
    let alive = true;
    const key = coreKey;
    fetchCoreCatalog(resolveTerm(code, []), JSON.parse(key), search).then(
      (found) => alive && setCoreResult({ code, search, attempt, key, courses: found.courses, shown: found.shown, error: null }),
      (failure) => alive && setCoreResult((previous) => ({ ...previous, code, search, attempt, key, error: failure.message })),
    );
    return () => {
      alive = false;
    };
  }, [coreOnly, coreKey, code, search, attempt]);

  const view = coreOnly ? coreResult : result;
  const settled = view.code === code && view.search === search && view.attempt === attempt && (!coreOnly || view.key === coreKey);
  const loadError = coreOnly && tableError ? tableError : settled ? view.error : null;
  const shown = view.code === code && view.shown ? view.shown : term;
  const fallback = shown.code !== term.code;
  const courses = view.code === code ? (coreOnly ? (view.courses ?? []) : (view.courses ?? []).slice(0, LIMIT)) : [];
  const retry = () => (coreOnly && tableError ? reloadTable() : setAttempt((n) => n + 1));

  /* who else has each section on screen saved; read again after a heart or an unheart */
  const sectionKeys = courses.flatMap((course) => (course.sections ?? []).map((section) => section.crn));
  const classmates = useClassmates(sectionKeys, entries.map((entry) => entry.crn ?? entry.code).join(","));

  let list;
  if (loadError) {
    list = (
      <Card>
        <Text style={styles.error}>{loadError}</Text>
        <Button title="Try again" variant="secondary" onPress={retry} style={{ marginTop: 12 }} />
      </Card>
    );
  } else if (view.code !== code || !view.courses) {
    list = <Text style={styles.muted}>Loading courses…</Text>;
  } else if (courses.length === 0) {
    list = <Text style={styles.muted}>{coreOnly ? "No core list courses match." : "No courses match that search."}</Text>;
  } else {
    list = courses.map((course) => (
      <CourseRow
        key={course.code}
        course={course}
        completed={isCompleted(course.code)}
        inProgress={inProgress.has(normalize(course.code))}
        isSaved={isSaved}
        toggle={planning ? toggle : null}
        classmates={classmates}
      />
    ));
  }

  return (
    <View style={{ gap: 12 }}>
      <View style={styles.search}>
        <Ionicons name="search" size={18} color={colors.muted2} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          onSubmitEditing={() => setSearch(query)}
          returnKeyType="search"
          accessibilityLabel="Search courses"
          placeholder={`Search ${shown.name} sections`}
          placeholderTextColor={colors.muted2}
          style={styles.searchInput}
          autoCorrect={false}
          autoCapitalize="none"
        />
      </View>
      <View style={styles.chips}>
        <Chip label="All" on={!coreOnly} onPress={() => setCoreOnly(false)} />
        <Chip label="Core list" on={coreOnly} onPress={() => setCoreOnly(true)} />
      </View>

      {term.kind === "now" ? (
        <Note testID="browse-note">
          {`${term.name} is under way, so this list is to browse. To plan with hearts, choose `}
          <Text
            accessibilityRole="link"
            accessibilityLabel={PLANNING_TERM.name}
            onPress={() => onChooseTerm(PLANNING_TERM.code)}
            style={styles.noteLink}
          >
            {PLANNING_TERM.name}
          </Text>
          .
        </Note>
      ) : null}
      {fallback ? <Note tone="amber">{`${term.name} courses are not in yet. ${shown.name} is shown until they are.`}</Note> : null}

      {planning ? (
        <View testID="recommended-place" onLayout={(event) => onRecommendedAt?.(event.nativeEvent.layout.y)}>
          <RecommendedStrip profileId={profileId} term={term} isSaved={isSaved} onToggle={toggle} />
        </View>
      ) : null}

      <View>
        <View style={styles.listHead}>
          <Text style={styles.eyebrow}>{`All ${shown.name} courses`}</Text>
          <Text style={styles.source}>{`${shown.name} · from tulanecourses.com`}</Text>
        </View>
        {list}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  search: {
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: colors.hairlineStrong,
    borderRadius: 14,
    backgroundColor: colors.surface,
  },
  searchInput: { flex: 1, minHeight: 44, fontSize: 16, color: colors.ink },
  chips: { flexDirection: "row", gap: 10 },
  chip: {
    minHeight: 44,
    paddingHorizontal: 16,
    justifyContent: "center",
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.hairlineStrong,
    backgroundColor: colors.surface,
  },
  chipOn: { borderColor: colors.ink, borderWidth: 1.5 },
  chipText: { fontSize: 15, fontWeight: "500", color: colors.muted },
  chipTextOn: { color: colors.ink, fontWeight: "600" },
  note: { flexDirection: "row", gap: 10, alignItems: "flex-start", padding: 14, borderRadius: radius, borderWidth: 1 },
  noteText: { flex: 1, fontSize: 14, lineHeight: 20 },
  noteLink: { fontWeight: "700", color: colors.burgundy },
  listHead: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", gap: 6, marginBottom: 6 },
  eyebrow: { fontSize: 11, fontWeight: "600", letterSpacing: 1.4, textTransform: "uppercase", color: colors.muted2 },
  source: { fontSize: 13, color: colors.muted },
  muted: { fontSize: 14, color: colors.muted, paddingVertical: 8 },
  error: { color: colors.danger, fontSize: 14, lineHeight: 20 },
});
