import { useState } from "react";
import { Pressable, Share, StyleSheet, Text, TextInput, View } from "react-native";
import { router } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { HeroHeader, Segmented } from "../kit";
import { Body, Card, ErrorText, Eyebrow, Loadable, Screen } from "../ui";
import { ProfilesScreen } from "../../screens/ProfilesScreen";
import { api } from "../../lib/api";
import { useLoad } from "../../lib/useLoad";
import { colors, radius } from "../../theme";
import { InsightsView } from "./InsightsView";
import { ROSTER_COLUMNS, toCsv } from "./csv";
import { todayIsoDate } from "./format";
import { RosterCards } from "./RosterCards";

const load = () => api.studentReports();

/* the Students place's three views (StudentsHeader.jsx on the web) */
const VIEWS = [
  { key: "roster", label: "Roster" },
  { key: "profiles", label: "Profiles" },
  { key: "insights", label: "Insights" },
];

/** `?tab=`: profiles or insights; anything else is the roster. */
const viewOf = (tab) => (tab === "profiles" || tab === "insights" ? tab : "roster");

/** Each view stays on this tab, written to `?tab=`. */
function choose(key) {
  router.setParams({ tab: key });
}

const INSIGHT_VIEWS = [
  { key: "hiring", label: "Hiring" },
  { key: "outcomes", label: "Outcomes" },
];
const INSIGHT_SUBLINES = {
  hiring: "WHERE STUDENTS APPLY, WHERE ALUMNI LAND.",
  outcomes: "HOW APPLICATIONS ARE CONVERTING.",
};

/** Download CSV: every student's row, whatever the search shows, handed to the share sheet. */
function DownloadCsv({ rows, onError }) {
  const disabled = !rows || rows.length === 0;

  async function share() {
    onError(null);
    try {
      await Share.share({ message: toCsv(ROSTER_COLUMNS, rows), title: `streetcar-students-${todayIsoDate()}.csv` });
    } catch (e) {
      onError(e.message || "Could not open the share sheet.");
    }
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Download CSV"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={() => void share()}
      style={[styles.download, disabled && styles.disabled]}
    >
      <Ionicons name="download-outline" size={22} color="#fff" />
    </Pressable>
  );
}

/** Search name or email, beside Download CSV. */
function RosterTools({ rows, query, setQuery, onError }) {
  return (
    <View style={styles.tools}>
      <View style={styles.search}>
        <Ionicons name="search" size={18} color={colors.muted2} />
        <TextInput
          accessibilityLabel="Search name or email"
          placeholder="Search name or email"
          placeholderTextColor={colors.muted2}
          value={query}
          onChangeText={setQuery}
          autoCapitalize="none"
          autoCorrect={false}
          style={styles.searchInput}
        />
      </View>
      <DownloadCsv rows={rows} onError={onError} />
    </View>
  );
}

/** The hero shared by the views: the caps title and line, then Roster, Profiles, Insights. */
function Header({ view, title, subline, children }) {
  return (
    <View style={styles.header}>
      <HeroHeader title={title} subline={subline} />
      <Segmented accessibilityLabel="Students views" options={VIEWS} value={view} onChange={choose} />
      {children}
    </View>
  );
}

/** The roster (A23): every student account as a card, searchable, with Download CSV. */
function Roster() {
  const { data: rows, error, loading, reload } = useLoad(load);
  const [query, setQuery] = useState("");
  const [shareError, setShareError] = useState(null);
  const needle = query.trim().toLowerCase();
  const shown = (rows ?? []).filter(
    (row) => !needle || row.name.toLowerCase().includes(needle) || row.email.toLowerCase().includes(needle),
  );
  const open = (id) => router.push({ pathname: "/advisor-records/student", params: { id: String(id) } });

  return (
    <Screen refreshing={loading && !!rows} onRefresh={reload}>
      <Header view="roster" title="STUDENTS." subline={rows ? `${rows.length} ON YOUR LIST.` : undefined}>
        <RosterTools rows={rows} query={query} setQuery={setQuery} onError={setShareError} />
        <ErrorText>{shareError}</ErrorText>
      </Header>
      <Loadable loading={loading} error={error} data={rows} onRetry={reload}>
        {(all) => (
          <View style={{ gap: 12 }}>
            <View style={styles.listHead}>
              <Eyebrow style={{ marginBottom: 0 }}>Roster</Eyebrow>
              <Text style={styles.meta}>{`Showing ${shown.length} of ${all.length} · tap a card for the record`}</Text>
            </View>
            {all.length === 0 ? (
              <Card>
                <Body muted>No student accounts yet.</Body>
              </Card>
            ) : (
              <RosterCards rows={shown} onOpen={open} />
            )}
          </View>
        )}
      </Loadable>
    </Screen>
  );
}

/** Profiles (A30 to A33): every academic profile, with the advisor's Delete. */
function Profiles() {
  return (
    <Screen>
      <Header view="profiles" title="PROFILES." subline="EVERY ACADEMIC PROFILE, NEWEST FIRST." />
      <ProfilesScreen embedded />
    </Screen>
  );
}

/** Insights (A34 to A37): Hiring or Outcomes, chosen under the hero. */
function Insights() {
  const [sub, setSub] = useState("hiring");
  return (
    <Screen>
      <Header view="insights" title="INSIGHTS." subline={INSIGHT_SUBLINES[sub]}>
        <Segmented accessibilityLabel="Insights views" options={INSIGHT_VIEWS} value={sub} onChange={setSub} />
      </Header>
      <InsightsView view={sub} />
    </Screen>
  );
}

/**
 * The advisor's Students tab: `tab` (from `?tab=`) picks Roster, Profiles or
 * Insights; an unknown one is the Roster.
 */
export function AdvisorStudentsPage({ tab }) {
  const view = viewOf(tab);
  if (view === "profiles") return <Profiles />;
  return view === "insights" ? <Insights /> : <Roster />;
}

const styles = StyleSheet.create({
  header: { gap: 14, paddingBottom: 18, marginBottom: 6, borderBottomWidth: 2, borderBottomColor: colors.ink },
  tools: { flexDirection: "row", alignItems: "center", gap: 10 },
  search: {
    flex: 1,
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: colors.hairlineStrong,
    borderRadius: radius,
    backgroundColor: colors.surface,
  },
  searchInput: { flex: 1, fontSize: 15, color: colors.ink, paddingVertical: 10 },
  download: {
    minWidth: 44,
    minHeight: 44,
    width: 48,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
    backgroundColor: colors.ink,
  },
  disabled: { opacity: 0.4 },
  listHead: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", flexWrap: "wrap", gap: 8 },
  meta: { fontSize: 13, color: colors.muted, flexShrink: 1, textAlign: "right" },
});
