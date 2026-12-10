import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { colors } from "../../theme";
import { useGoal } from "../../lib/useGoal";
import { useSession } from "../../lib/session";
import { FIRM_LOGOS } from "../firmLogos";
import { Sheet } from "../kit";
import { dealPaths, firmsByLikelihood } from "../PathDeck";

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
