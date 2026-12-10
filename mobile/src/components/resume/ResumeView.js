import { useCallback, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Body, Button, Card, ErrorText, Eyebrow, Screen } from "../ui";
import { HeroHeader } from "../kit";
import { api } from "../../lib/api";
import { useChat } from "../../lib/useChat";
import { useLoad } from "../../lib/useLoad";
import { useSession } from "../../lib/session";
import { colors } from "../../theme";

/** A date range with its dash shown as the word to ("Jun 2026 – Aug 2026" reads "Jun 2026 to Aug 2026"). */
export const displayDates = (dates) => (dates ?? "").replace(/\s*[–—]\s*/g, " to ");

const TINTS = { education: "#d9ccf2", experience: "#bfddf3", project: "#f7c5cc", skill: "#bfe8cf" };
const CYCLE = ["#f6dcb4", "#d4e6a8", "#f3c9e4", "#c5d2f5"];

/* the tint of a section's marks: fixed for the usual sections, cycling through the rest */
function tintFor(title, index) {
  const key = Object.keys(TINTS).find((word) => title.toLowerCase().includes(word));
  return key ? TINTS[key] : CYCLE[index % CYCLE.length];
}

const initialsOf = (name) => {
  const parts = (name ?? "").split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
};

function Entry({ entry, tint }) {
  const dates = displayDates(entry.dates);
  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <View style={[styles.mark, { backgroundColor: tint }]}>
          <Text style={styles.markText}>{entry.mark}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.heading}>{entry.heading}</Text>
          {!!entry.role && <Text style={styles.role}>{entry.role}</Text>}
        </View>
      </View>
      {(!!entry.place || !!dates) && (
        <View style={styles.meta}>
          {!!entry.place && <Text style={styles.place}>{entry.place}</Text>}
          {!!dates && (
            <View style={styles.datesPill}>
              <Text style={styles.dates}>{dates}</Text>
            </View>
          )}
        </View>
      )}
      {entry.bullets.length > 0 && (
        <View style={styles.panel}>
          {entry.bullets.map((bullet, index) => (
            <View key={index} style={styles.bullet}>
              <View style={[styles.dot, { backgroundColor: tint }]} />
              <Text style={styles.bulletText}>
                {!!bullet.lead && <Text style={styles.lead}>{bullet.lead}</Text>}
                {bullet.rest}
              </Text>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

/** A resume read from a PDF: a header card, then for each section a black label with a rule and a white
 *  card per entry with its bullets in one soft panel. The phone's counterpart of the website's ResumeView. */
export function ResumeView({ resume }) {
  const { header, sections } = resume;
  return (
    <View>
      <View style={styles.top}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{initialsOf(header.name)}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text accessibilityRole="header" style={styles.name}>{header.name}</Text>
          {!!header.contactLine && <Text style={styles.contact}>{header.contactLine}</Text>}
        </View>
      </View>
      {sections.map((section, index) => {
        const tint = tintFor(section.title, index);
        return (
          <View key={`${section.title}-${index}`} style={styles.section}>
            <View style={styles.sectionHead}>
              <View style={styles.pill}>
                <Text accessibilityRole="header" style={styles.pillText}>{section.title}</Text>
              </View>
              <View style={styles.rule} />
            </View>
            <View style={{ gap: 14, marginTop: 14 }}>
              {section.entries.map((entry, entryIndex) => (
                <Entry key={`${entry.heading}-${entryIndex}`} entry={entry} tint={tint} />
              ))}
            </View>
          </View>
        );
      })}
    </View>
  );
}

/* The resume as the API answers it: the resume, none (204), or a refusal in words the person can act on. */
async function loadResume(studentId) {
  try {
    const resume = await api.studentResume(studentId);
    return resume ? { resume } : { none: true };
  } catch (e) {
    if (e.status === 403) return { refused: "You do not have permission to view that resume." };
    throw e;
  }
}

/** The line under RESUME.: whose PDF it was read from, by first name once the resume has one. */
function heroLine(name) {
  const first = firstName(name);
  return `READ FROM THE PDF ${first ? first.toUpperCase() : "THE STUDENT"} UPLOADED.`;
}

const firstName = (name) => (name ?? "").trim().split(/\s+/)[0];

/** Where the back button goes: the thread it was opened from, the student's own Resume tab, or the advisor's record. */
function backFor(role, studentId, from) {
  if (from) return { label: "Thread", href: `/messages/${from}` };
  if (role === "STUDENT") return { label: "Resume", href: "/student/resume" };
  if (role === "ADVISOR") return { label: "Record", href: `/advisor-records/student?id=${studentId}` };
  return { label: "Back", href: "/alumni" };
}

function BackTo({ label, href }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Back to ${label}`}
      hitSlop={8}
      onPress={() => (router.canGoBack() ? router.back() : router.replace(href))}
      style={styles.back}
    >
      <Ionicons name="chevron-back" size={22} color={colors.burgundy} />
      <Text style={styles.backText}>{label}</Text>
    </Pressable>
  );
}

/** "Message <First>": opens the conversation with the student and goes to it. */
function MessageStudent({ studentId, first }) {
  const { openChat } = useChat();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  async function open() {
    setBusy(true);
    setError(null);
    try {
      const chat = await openChat({ studentId: Number(studentId) });
      router.push(`/messages/${chat.id}`);
    } catch {
      setError("Could not open the chat.");
    } finally {
      setBusy(false);
    }
  }

  const title = first ? `Message ${first}` : "Message";
  return (
    <View style={{ gap: 6 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={title}
        accessibilityState={{ disabled: busy }}
        disabled={busy}
        onPress={() => void open()}
        style={styles.message}
      >
        <Ionicons name="chatbox-outline" size={18} color="#fff" />
        <Text style={styles.messageText}>{title}</Text>
      </Pressable>
      <ErrorText>{error}</ErrorText>
    </View>
  );
}

/** One of the page's states, as a card with its label. */
function StateCard({ label, children }) {
  return (
    <Card>
      <Eyebrow>{label}</Eyebrow>
      {children}
    </Card>
  );
}

/**
 * The read-only resume at /resumes/<studentId>, for an advisor, any alum (no conversation needed) or the
 * student. Others get Message <First>; the back button returns to the thread (?from=), the record or Resume.
 */
export function ResumeFullView() {
  const { studentId, from } = useLocalSearchParams();
  const { session } = useSession();
  const role = session?.role;
  const load = useCallback(() => loadResume(studentId), [studentId]);
  const { data, error, loading, reload } = useLoad(load);
  const resume = data?.resume ?? null;
  const back = backFor(role, studentId, from);

  return (
    <Screen refreshing={loading && !!data} onRefresh={reload}>
      <BackTo {...back} />
      <HeroHeader title="RESUME." subline={heroLine(resume?.header?.name)} />
      {role !== "STUDENT" ? <MessageStudent studentId={studentId} first={firstName(resume?.header?.name)} /> : null}
      <View style={styles.heroRule} />
      {!data && !error ? (
        <StateCard label="Loading">
          <Body muted>Loading the resume…</Body>
        </StateCard>
      ) : null}
      {data?.none ? (
        <StateCard label="No resume on file">
          <Body muted>No resume on file for this student.</Body>
        </StateCard>
      ) : null}
      {data?.refused || (error && !data) ? (
        <StateCard label={data?.refused ? "Refused" : "Could not load"}>
          <Text accessibilityRole="alert" style={styles.alert}>
            {data?.refused ?? error}
          </Text>
          <Button title="Try again" variant="secondary" onPress={reload} style={styles.retry} />
        </StateCard>
      ) : null}
      {resume ? <ResumeView resume={resume} /> : null}
    </Screen>
  );
}

const shadow = { shadowColor: "#0f1011", shadowOpacity: 0.06, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 2 };

const styles = StyleSheet.create({
  back: { flexDirection: "row", alignItems: "center", alignSelf: "flex-start", minHeight: 44, marginLeft: -6 },
  backText: { fontSize: 17, fontWeight: "500", color: colors.burgundy },
  message: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderRadius: 14,
    backgroundColor: colors.ink,
  },
  messageText: { fontSize: 16, fontWeight: "600", color: "#fff" },
  heroRule: { height: 2, backgroundColor: colors.ink, marginHorizontal: -16, marginVertical: 4 },
  alert: { fontSize: 15, lineHeight: 21, color: colors.rose },
  retry: { alignSelf: "flex-start", minHeight: 44, paddingHorizontal: 18, marginTop: 12 },
  top: { flexDirection: "row", alignItems: "center", gap: 14, padding: 18, borderRadius: 22, borderWidth: 1, borderColor: "#e6e6ef", backgroundColor: "#fff" },
  avatar: { width: 56, height: 56, borderRadius: 28, backgroundColor: "#bfe8cf", alignItems: "center", justifyContent: "center" },
  avatarText: { fontSize: 19, fontWeight: "800", color: colors.ink },
  name: { fontSize: 26, fontWeight: "700", color: colors.ink, fontFamily: "serif" },
  contact: { marginTop: 4, fontSize: 13, color: "#2a2a2a" },
  section: { marginTop: 30 },
  sectionHead: { flexDirection: "row", alignItems: "center", gap: 12 },
  pill: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 99, backgroundColor: colors.ink },
  pillText: { color: "#fff", fontSize: 12, fontWeight: "700", letterSpacing: 1.6, textTransform: "uppercase" },
  rule: { flex: 1, height: 2, borderRadius: 1, backgroundColor: "#dcd9d1" },
  card: { padding: 16, borderRadius: 20, borderWidth: 1, borderColor: "#e9e8ee", backgroundColor: "#fff", ...shadow },
  head: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  mark: { width: 44, height: 44, borderRadius: 13, alignItems: "center", justifyContent: "center" },
  markText: { fontSize: 13, fontWeight: "800", color: colors.ink },
  heading: { fontSize: 16, fontWeight: "700", color: colors.ink },
  role: { marginTop: 2, fontSize: 14, fontStyle: "italic", color: "#2a2a2a" },
  meta: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 8, marginTop: 10 },
  place: { fontSize: 12.5, fontWeight: "600", color: "#6b6b6b" },
  datesPill: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 99, borderWidth: 1, borderColor: "#ebe9e3", backgroundColor: "#f4f3ef" },
  dates: { fontSize: 12.5, fontWeight: "700", color: colors.ink },
  panel: { marginTop: 12, gap: 8, padding: 12, borderRadius: 14, backgroundColor: "#f7f7f4" },
  bullet: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  dot: { width: 6, height: 6, borderRadius: 3, marginTop: 8 },
  bulletText: { flex: 1, fontSize: 14, lineHeight: 21, color: "#26282b" },
  lead: { fontWeight: "600", color: colors.ink },
});
