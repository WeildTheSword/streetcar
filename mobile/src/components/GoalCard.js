import { useState } from "react";
import { Image, Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { colors } from "../theme";
import { useGoal } from "../lib/useGoal";
import { useSession } from "../lib/session";
import { FIRM_LOGOS } from "./firmLogos";
import { Sheet } from "./kit";
import { SaveError } from "./SaveError";
import { dealPaths, firmsByLikelihood } from "./PathDeck";

/** The student's goal from `portal` (GET /students/{id}): the one they chose, else the best fit
 *  and the likeliest firm. [goal, setGoal, error], as useGoal gives them. */
export function usePortalGoal(portal) {
  const { session } = useSession();
  return useGoal(session?.profileId, { role: portal.targetRole, company: firmsByLikelihood(portal.firms)[0]?.name ?? "" });
}

/* A saved choice the list no longer offers still shows, first, as chosen. */
const withChoice = (list, value) => (value && !list.includes(value) ? [value, ...list] : list);

/** One choice in the sheet: the role with its fit as a bar and a percent, or the firm by its
 *  logo or name; checked when it is the current one. */
function Choice({ name, fit, logo, on, onPress }) {
  const known = Number.isFinite(fit);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={known ? `${name}, ${fit}% fit` : name}
      accessibilityState={{ selected: on }}
      onPress={onPress}
      style={({ pressed }) => [sheet.choice, on && sheet.choiceOn, pressed && { opacity: 0.7 }]}
    >
      <View style={{ flex: 1 }}>
        {logo ? (
          <Image source={logo.source} resizeMode="contain" style={{ height: logo.height * 0.7, width: logo.height * 0.7 * logo.ratio }} />
        ) : (
          <Text style={sheet.name}>{name}</Text>
        )}
        {known && (
          <View style={sheet.track}>
            <View style={[sheet.fill, { width: `${fit}%`, backgroundColor: on ? colors.green : "#b9b4aa" }]} />
          </View>
        )}
      </View>
      {known && <Text style={sheet.percent}>{fit}%</Text>}
      <View style={sheet.mark}>{on && <Ionicons name="checkmark" size={22} color={colors.burgundy} />}</View>
    </Pressable>
  );
}

/**
 * Change your goal (S19): an auto-height sheet listing the roles by current
 * fit (`pick="role"`) or the firms, the likeliest first (`pick="company"`).
 * Picking one saves it (PUT /me/goal) and closes the sheet; a tap on the
 * backdrop closes it without a change. `portal` is GET /students/{id}.
 */
export function ChangeGoalSheet({ visible, pick = "role", onClose, portal }) {
  const [goal, setGoal] = usePortalGoal(portal);
  const role = pick === "role";
  const fits = Object.fromEntries(dealPaths(portal).map((card) => [card.title, card.percent]));
  const names = role
    ? withChoice(Object.keys(fits), goal.role)
    : withChoice(firmsByLikelihood(portal.firms).map((firm) => firm.name), goal.company);
  const current = role ? goal.role : goal.company;
  return (
    <Sheet visible={visible} onClose={onClose} height="auto" title={role ? "Choose your target role" : "Choose your target company"}>
      <View testID="change-goal">
        <Text style={sheet.lede}>Pick one. Tap outside the list to close it.</Text>
        {names.map((name) => (
          <Choice
            key={name}
            name={name}
            fit={role ? fits[name] : undefined}
            logo={role ? null : FIRM_LOGOS[name]}
            on={name === current}
            onPress={() => {
              setGoal({ [pick]: name });
              onClose();
            }}
          />
        ))}
      </View>
    </Sheet>
  );
}

/* ══ GoalCard ════════════════════════════════════════════
   The first thing on the portal: the role and the company the student is
   aiming for, each a row to tap and change from a sheet of choices. */

/** `goal` { role, company }; `roles` and `companies` the choices, by name; `error` says a change could not be saved. */
export function GoalCard({ goal, roles, companies, onChange, error }) {
  /* which sheet is open: "role", "company" or null */
  const [picking, setPicking] = useState(null);
  const choices = picking === "role" ? roles : companies;

  return (
    <View style={styles.card}>
      <Text style={styles.heading}>Your goal</Text>
      <Row label="Target role" value={goal.role} onPress={() => setPicking("role")} />
      <View style={styles.rule} />
      <Row label="Target company" value={goal.company} logo={FIRM_LOGOS[goal.company]} onPress={() => setPicking("company")} />
      <SaveError message={error} />

      <Modal visible={picking !== null} transparent animationType="slide" onRequestClose={() => setPicking(null)}>
        <Pressable style={styles.scrim} accessibilityLabel="Close" onPress={() => setPicking(null)} />
        <View style={styles.sheet}>
          <View style={styles.grip} />
          <Text style={styles.sheetTitle}>{picking === "role" ? "Choose your target role" : "Choose your target company"}</Text>
          <ScrollView>
            {(choices ?? []).map((name) => {
              const on = name === (picking === "role" ? goal.role : goal.company);
              const logo = picking === "company" ? FIRM_LOGOS[name] : null;
              return (
                <Pressable
                  key={name}
                  accessibilityRole="button"
                  accessibilityLabel={name}
                  accessibilityState={{ selected: on }}
                  onPress={() => {
                    onChange({ [picking]: name });
                    setPicking(null);
                  }}
                  style={({ pressed }) => [styles.choice, on && styles.choiceOn, pressed && { opacity: 0.7 }]}
                >
                  {logo ? (
                    <Image source={logo.source} resizeMode="contain" style={{ height: logo.height * 0.7, width: logo.height * 0.7 * logo.ratio }} />
                  ) : (
                    <Text style={styles.choiceText}>{name}</Text>
                  )}
                  {on && <Ionicons name="checkmark-circle" size={20} color={colors.green} style={{ marginLeft: "auto" }} />}
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}

function Row({ label, value, logo, onPress }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${value}. Change`}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && { opacity: 0.6 }]}
    >
      <View style={{ flex: 1 }}>
        <Text style={styles.label}>{label}</Text>
        {logo ? (
          <Image source={logo.source} resizeMode="contain" style={{ height: logo.height * 0.8, width: logo.height * 0.8 * logo.ratio, marginTop: 4 }} />
        ) : (
          <Text style={styles.value}>{value}</Text>
        )}
      </View>
      <Text style={styles.change}>Change</Text>
      <Ionicons name="chevron-forward" size={16} color={colors.muted2} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    paddingHorizontal: 18,
    paddingVertical: 14,
    marginBottom: 16,
    backgroundColor: colors.surface,
    borderRadius: 20,
    borderWidth: 1.2,
    borderColor: "#e6e6ef",
  },
  heading: { fontSize: 12, fontWeight: "600", letterSpacing: 1.2, color: colors.muted, textTransform: "uppercase", marginBottom: 4 },
  row: { flexDirection: "row", alignItems: "center", gap: 6, paddingVertical: 10 },
  rule: { height: 1, backgroundColor: "#efeee9" },
  label: { fontSize: 12, color: colors.muted },
  value: { marginTop: 2, fontSize: 17, fontWeight: "700", color: colors.ink },
  change: { fontSize: 13, fontWeight: "600", color: colors.muted },
  scrim: { flex: 1, backgroundColor: "rgba(15,16,17,0.35)" },
  sheet: { maxHeight: "60%", paddingHorizontal: 20, paddingBottom: 34, paddingTop: 8, backgroundColor: colors.canvas, borderTopLeftRadius: 24, borderTopRightRadius: 24 },
  grip: { alignSelf: "center", width: 40, height: 5, borderRadius: 3, backgroundColor: "#dcdbd6", marginBottom: 12 },
  sheetTitle: { fontSize: 18, fontWeight: "800", color: colors.ink, marginBottom: 10 },
  choice: { flexDirection: "row", alignItems: "center", minHeight: 52, paddingHorizontal: 14, marginBottom: 8, borderRadius: 14, borderWidth: 1.2, borderColor: "#e6e6ef", backgroundColor: colors.surface },
  choiceOn: { borderColor: colors.green },
  choiceText: { fontSize: 16, fontWeight: "600", color: colors.ink },
});

const sheet = StyleSheet.create({
  lede: { fontSize: 15, color: colors.muted, marginBottom: 10 },
  choice: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 56, paddingHorizontal: 14, paddingVertical: 10, marginBottom: 6, borderRadius: 14 },
  choiceOn: { backgroundColor: colors.sidebar },
  name: { fontSize: 16, fontWeight: "600", color: colors.ink },
  track: { height: 6, marginTop: 8, maxWidth: 260, borderRadius: 3, overflow: "hidden", backgroundColor: "#eeede9" },
  fill: { height: "100%", borderRadius: 3 },
  percent: { fontSize: 17, fontWeight: "700", color: colors.ink, fontVariant: ["tabular-nums"] },
  mark: { width: 24, alignItems: "center" },
});
