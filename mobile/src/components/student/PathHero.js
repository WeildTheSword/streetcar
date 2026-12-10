import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { HeroHeader } from "../kit";
import { TourTarget } from "../dawn/targets";
import { ChangeGoalSheet, usePortalGoal } from "./ChangeGoalSheet";
import { fitFor } from "../PathDeck";
import { partOfDay } from "../../lib/greeting";
import { PLANNING_TERM } from "../../lib/terms";
import { useNow } from "../../lib/useNow";
import { colors, type } from "../../theme";

/* ══ PathHero ════════════════════════════════════════════
   The top of My Path (S16), after HeroSection and PathHeader on the web: the
   greeting by the part of the day with the first name in heavy caps, the fit
   line from the real percent for the goal's role, the goal on its own line
   with Change, then Plan for the planning term at full width, and Find
   alumni and Why sharing the row under it. Change opens ChangeGoalSheet (S19). */

/* the greeting moves on with the clock, checked once a minute */
const MINUTE_MS = 60_000;

/** "an" before a number said with a vowel sound (8, 11, 18, 80 to 89), else "a". */
const article = (percent) => (/^(8|11$|18$)/.test(String(percent)) ? "an" : "a");

/** `portal` is GET /students/{id}; `firstName` the signed-in student's. */
export function PathHero({ portal, firstName }) {
  const now = useNow(MINUTE_MS);
  const [goal] = usePortalGoal(portal);
  const [changing, setChanging] = useState(false);
  const percent = fitFor(portal, goal.role);
  const role = goal.role ?? "";

  return (
    <TourTarget name="hero" style={styles.hero}>
      <HeroHeader art={null} title={`${partOfDay(new Date(now))},\n${(firstName ?? "").toUpperCase()}.`} />

      <Text testID="fit-line" style={styles.fit}>
        {`YOU ARE ${article(percent).toUpperCase()} `}
        <Text style={styles.percent}>{`${percent}%`}</Text>
        {` FIT FOR ${role.toUpperCase()}.`}
      </Text>

      <View testID="goal-line" style={styles.goal}>
        <View style={styles.goalWords}>
          <Text style={styles.goalLabel}>Goal</Text>
          <Text style={styles.goalText}>{goal.company ? `${role} at ${goal.company}` : role}</Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Change your goal"
          onPress={() => setChanging(true)}
          hitSlop={4}
          style={({ pressed }) => [styles.change, pressed && { opacity: 0.6 }]}
        >
          <Text style={styles.changeText}>Change</Text>
        </Pressable>
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Plan ${PLANNING_TERM.name}`}
        onPress={() => router.navigate(`/student/courses?term=${PLANNING_TERM.code}&tab=catalogue`)}
        style={({ pressed }) => [styles.plan, pressed && { opacity: 0.85 }]}
      >
        <Ionicons name="calendar-outline" size={20} color="#fff" />
        <Text style={styles.planText}>{`Plan ${PLANNING_TERM.name}`}</Text>
      </Pressable>

      <View testID="hero-actions" style={styles.actions}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Find alumni"
          onPress={() => router.navigate("/student/messages?filter=alumni")}
          style={({ pressed }) => [styles.alumni, pressed && { opacity: 0.7 }]}
        >
          <Ionicons name="people-outline" size={19} color={colors.ink} />
          <Text style={styles.alumniText}>Find alumni</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Why ${percent}%`}
          onPress={() => router.push("/account?view=record")}
          style={({ pressed }) => [styles.why, pressed && { opacity: 0.6 }]}
        >
          <Text style={styles.whyText}>{`Why ${percent}%`}</Text>
          <Ionicons name="chevron-forward" size={16} color={colors.burgundy} />
        </Pressable>
      </View>

      <ChangeGoalSheet visible={changing} pick="role" portal={portal} onClose={() => setChanging(false)} />
    </TourTarget>
  );
}

const styles = StyleSheet.create({
  /* room above the greeting (REVISION item 4) */
  hero: { paddingTop: 18 },
  fit: { ...type.heroSub, fontSize: 26, lineHeight: 28, letterSpacing: -0.9, marginTop: 4 },
  percent: { textDecorationLine: "underline" },
  goal: { flexDirection: "row", alignItems: "center", gap: 12, marginTop: 26 },
  goalWords: { flex: 1, minWidth: 0 },
  goalLabel: { ...type.eyebrow, marginBottom: 3 },
  goalText: { fontSize: 17, fontWeight: "600", color: colors.ink2 },
  change: { minHeight: 44, minWidth: 44, flexShrink: 0, justifyContent: "center", alignItems: "flex-end" },
  changeText: { fontSize: 17, fontWeight: "600", color: colors.burgundy },
  plan: {
    marginTop: 14,
    minHeight: 44,
    paddingVertical: 15,
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    backgroundColor: colors.ink,
  },
  planText: { fontSize: 17, fontWeight: "600", color: "#fff" },
  actions: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 10 },
  alumni: {
    flex: 1,
    minHeight: 44,
    paddingVertical: 13,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.hairlineStrong,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: colors.surface,
  },
  alumniText: { fontSize: 17, fontWeight: "500", color: colors.ink },
  why: { flex: 1, minHeight: 44, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 },
  whyText: { fontSize: 17, fontWeight: "600", color: colors.burgundy },
});
