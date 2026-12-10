import { useEffect, useState } from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Card, Eyebrow } from "../ui";
import { ChangeGoalSheet, usePortalGoal } from "./ChangeGoalSheet";
import { FIRM_LOGOS } from "../firmLogos";
import { SaveError } from "../SaveError";
import { WeekStack } from "../WeekStack";
import { api } from "../../lib/api";
import { colors } from "../../theme";

/* ══ PlanSection ═════════════════════════════════════════
   My Path's PLAN (S17, S20), after the web's PlanColumn: the date and the
   weeks to graduation as its meta, Your goal (the target role and the
   target company, each opening Change your goal on its own list), then
   This week. */

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const WEEK_MS = 7 * 86_400_000;

/**
 * When an expected graduation such as "May 2027" or "December 2026" (the
 * onboarding answer) falls: the middle of that month, about when Tulane
 * holds commencement. Null for anything else.
 */
function graduationDate(term) {
  const match = /^([A-Za-z]+)\s+(\d{4})$/.exec(String(term ?? "").trim());
  const month = match ? MONTHS.findIndex((name) => name.toLowerCase() === match[1].toLowerCase()) : -1;
  return month < 0 ? null : new Date(Number(match[2]), month, 15);
}

/** "December 7 · 23 weeks to graduation", or the date alone when graduation is unknown or past. */
export function planMeta(now, graduation) {
  const today = `${MONTHS[now.getMonth()]} ${now.getDate()}`;
  const at = graduationDate(graduation);
  if (!at || at <= now) return today;
  const weeks = Math.ceil((at - now) / WEEK_MS);
  return `${today} · ${weeks} ${weeks === 1 ? "week" : "weeks"} to graduation`;
}

/** The expected graduation from onboarding (GET /me/onboarding); null until it arrives, or without one. */
function useGraduation() {
  const [graduation, setGraduation] = useState(null);
  useEffect(() => {
    let live = true;
    Promise.resolve()
      .then(() => api.onboarding())
      .then(
        (answers) => live && setGraduation(answers?.expectedGraduation ?? null),
        () => {
          // without it Plan shows the date alone
        },
      );
    return () => {
      live = false;
    };
  }, []);
  return graduation;
}

/** One goal row: its label, the value (the firm by its logo when there is one), and Change. */
function GoalRow({ label, value, logo, onPress }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${value}. Change`}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && { opacity: 0.6 }]}
    >
      <View style={styles.rowWords}>
        <Text style={styles.label}>{label}</Text>
        <View style={styles.valueLine}>
          {logo ? (
            <View style={styles.logo}>
              <Image source={logo.source} resizeMode="contain" style={{ height: logo.height * 0.6, width: logo.height * 0.6 * logo.ratio }} />
            </View>
          ) : null}
          <Text style={styles.value}>{value}</Text>
        </View>
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.muted2} />
    </Pressable>
  );
}

/** `portal` is GET /students/{id}; `now` the date the meta reads. */
export function PlanSection({ portal, now = new Date() }) {
  const graduation = useGraduation();
  const [goal, , goalError] = usePortalGoal(portal);
  /* which list Change your goal opens: "role", "company" or null */
  const [picking, setPicking] = useState(null);
  const actions = portal.weeklyActions ?? [];

  return (
    <View testID="plan-section" style={styles.section}>
      <View style={styles.head}>
        <Text accessibilityRole="header" style={styles.heading}>
          PLAN
        </Text>
        <Text testID="plan-meta" style={styles.meta}>
          {planMeta(now, graduation)}
        </Text>
      </View>

      <Card style={styles.card}>
        <Eyebrow>Your goal</Eyebrow>
        <GoalRow label="Target role" value={goal.role} onPress={() => setPicking("role")} />
        <View style={styles.rule} />
        <GoalRow label="Target company" value={goal.company} logo={FIRM_LOGOS[goal.company]} onPress={() => setPicking("company")} />
        <SaveError message={goalError} />
      </Card>

      {/* the stack's own cards carry it, as in the web's PlanColumn */}
      {actions.length > 0 && <WeekStack actions={actions} />}

      <ChangeGoalSheet visible={picking !== null} pick={picking ?? "role"} portal={portal} onClose={() => setPicking(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  section: { marginTop: 24, gap: 12 },
  head: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", flexWrap: "wrap", gap: 8, marginBottom: 2 },
  heading: { fontSize: 34, lineHeight: 36, fontWeight: "900", letterSpacing: -1.4, color: colors.ink },
  meta: { flexShrink: 1, fontSize: 14, color: colors.muted },
  card: { marginBottom: 0 },
  row: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 44, paddingVertical: 8 },
  rowWords: { flex: 1 },
  label: { fontSize: 13, color: colors.muted },
  valueLine: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 4 },
  logo: { paddingHorizontal: 4, paddingVertical: 2, borderRadius: 8, borderWidth: 1, borderColor: colors.hairline, backgroundColor: colors.surface },
  value: { flexShrink: 1, fontSize: 18, fontWeight: "700", color: colors.ink },
  rule: { height: 1, backgroundColor: colors.hairline },
});
