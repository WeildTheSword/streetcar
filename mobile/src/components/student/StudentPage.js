import { Pressable, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { Body, styles as ui } from "../ui";
import { colors } from "../../theme";

/** "‹ Portal": back to the student portal, from a page that has no tab of its own. */
export function BackToPortal() {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Back to the portal"
      hitSlop={12}
      onPress={() => router.navigate("/student")}
      style={styles.back}
    >
      <Text style={styles.backText}>‹ Portal</Text>
    </Pressable>
  );
}

/** The top of a student page reached from the portal: a way back, the page's name and what it is for. */
export function StudentPageHeader({ title, lede }) {
  return (
    <View style={styles.head}>
      <BackToPortal />
      <Text accessibilityRole="header" style={ui.title}>{title}</Text>
      {lede ? <Body muted>{lede}</Body> : null}
    </View>
  );
}

/** A small rounded label, tinted by tone. */
const TONES = {
  sky: { bg: "#e0f2fe", fg: "#0369a1" },
  amber: { bg: "#fef3c7", fg: "#b45309" },
  mint: { bg: "#d1fae5", fg: "#047857" },
  rose: { bg: "#ffe4e6", fg: "#be123c" },
  muted: { bg: "#eceae5", fg: colors.muted },
};

export function Pill({ children, tone = "muted" }) {
  const t = TONES[tone] ?? TONES.muted;
  return (
    <View style={[styles.pill, { backgroundColor: t.bg }]}>
      <Text style={[styles.pillText, { color: t.fg }]}>{children}</Text>
    </View>
  );
}

/** The applications' four states, as the website's lib/applicationStatus.js. */
export const APPLICATION_STATUSES = [
  { value: "applied", label: "Applied", tone: "sky" },
  { value: "interview", label: "Interview", tone: "amber" },
  { value: "offer", label: "Offer", tone: "mint" },
  { value: "rejected", label: "Rejected", tone: "rose" },
];
export const applicationStatus = (value) =>
  APPLICATION_STATUSES.find((s) => s.value === value) ?? { value, label: value, tone: "muted" };

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** "2026-10-03" as "Oct 3, 2026"; "" when it is not a date. */
export function formatDate(value) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value ?? "");
  return m ? `${MONTHS[Number(m[2]) - 1]} ${Number(m[3])}, ${m[1]}` : "";
}

/** An instant as "Thu, Oct 3, 11:30 am" in the phone's time zone; "" when it is not one. */
export function formatDateTime(iso) {
  const d = new Date(iso ?? "");
  if (!iso || Number.isNaN(d.getTime())) return "";
  const day = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][d.getDay()];
  const h = d.getHours() % 12 || 12;
  const min = String(d.getMinutes()).padStart(2, "0");
  return `${day}, ${MONTHS[d.getMonth()]} ${d.getDate()}, ${h}:${min} ${d.getHours() >= 12 ? "pm" : "am"}`;
}

/** Today as "YYYY-MM-DD" in the phone's time zone. */
export function todayIsoDate(now = new Date()) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

const styles = StyleSheet.create({
  head: { gap: 6 },
  back: { alignSelf: "flex-start", marginBottom: 4 },
  backText: { fontSize: 17, fontWeight: "500", color: colors.ink },
  pill: { alignSelf: "flex-start", borderRadius: 999, paddingHorizontal: 9, paddingVertical: 3 },
  pillText: { fontSize: 11.5, fontWeight: "600" },
});
