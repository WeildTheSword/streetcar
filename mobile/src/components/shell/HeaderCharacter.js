import { Pressable, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useCharacter } from "../../lib/useCharacter";
import { useCharacterTip } from "../../lib/characterTip";
import { useSession } from "../../lib/session";
import { Portrait } from "../character/Portrait";
import { TourTarget, useTourTarget } from "../dawn/targets";
import { colors } from "../../theme";

/* the header avatar (S53, A01): a 40 pt face with its ring in a 44 pt button */
const AVATAR = 40;
const BUTTON = 44;
/* the tip bubble: its right edge from the screen's, and its pointer's side */
const TIP_EDGE = 12;
const POINT = 14;

export const CHARACTER_TIP = "This is you now. Students see this face beside your messages and in the huddle.";

/** The signed-in person's character at the header's top right. A press opens
 *  the account (`/account`) and puts away the advisor's tip if it is showing. */
export function HeaderCharacter() {
  const { session } = useSession();
  const router = useRouter();
  const [character] = useCharacter();
  const tip = useCharacterTip(session);

  const open = () => {
    tip.dismiss();
    router.push("/account");
  };

  return (
    <TourTarget name="account" style={styles.target}>
      <Pressable accessibilityRole="button" accessibilityLabel="Your account" onPress={open} hitSlop={4} style={styles.button}>
        {/* the button names it; the picture inside is not read out again */}
        <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Portrait character={character} name={session?.displayName} size={AVATAR} ring testID="header-character" />
        </View>
      </Pressable>
    </TourTarget>
  );
}

/** The advisor's first-run tip (A03): a dark bubble under the header character,
 *  shown once after their first character is saved. A tap on it puts it away. */
export function CharacterTip({ headerBottom }) {
  const { session } = useSession();
  const { due, dismiss } = useCharacterTip(session);
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  /* where the character was measured, when it has been; otherwise under the header */
  const box = useTourTarget("account");
  if (!due) return null;
  const top = box ? box.y + box.height + 10 : headerBottom ?? insets.top + 74;
  /* the point sits under the character's centre; the bubble's right edge is TIP_EDGE from the screen's */
  const pointRight = box ? Math.max(12, width - (box.x + box.width / 2) - TIP_EDGE - POINT / 2) : 22;
  return (
    <Pressable testID="character-tip" accessibilityRole="button" accessibilityHint="Puts the tip away" onPress={dismiss} style={[styles.tip, { top }]}>
      <View style={[styles.point, { right: pointRight }]} />
      <Text style={styles.tipText}>{CHARACTER_TIP}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  target: { marginRight: 12 },
  button: { minWidth: BUTTON, minHeight: BUTTON, alignItems: "center", justifyContent: "center" },
  tip: {
    position: "absolute",
    right: TIP_EDGE,
    maxWidth: 300,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 14,
    backgroundColor: colors.ink,
  },
  point: {
    position: "absolute",
    top: -6,
    width: POINT,
    height: POINT,
    backgroundColor: colors.ink,
    transform: [{ rotate: "45deg" }],
  },
  tipText: { fontSize: 15, lineHeight: 21, color: colors.surface },
});
