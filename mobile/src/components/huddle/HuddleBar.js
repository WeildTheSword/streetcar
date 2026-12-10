import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import { useHuddleState } from "../../lib/useHuddle";
import { Huddle } from "../Huddle";
import { colors } from "../../theme";

/** The huddle under way, pinned above everything (the tabs and every pushed screen)
 *  while there is one (S24, A12, A18, M10). It takes the status bar's space itself,
 *  so the screen below uses `useTopInset` rather than adding that gap again.
 *  `onFinish` goes to the card's Finish meeting (an advisor's only); without one,
 *  Finish meeting opens the wrap-up of the huddle's session on Today (A14). */
export function HuddleBar({ onFinish = openWrapUp }) {
  const { huddle, toggle } = useHuddleState();
  const insets = useSafeAreaInsets();
  if (!huddle) return null;
  return (
    <View style={[styles.bar, { paddingTop: insets.top + 8 }]}>
      <Huddle huddle={huddle} onToggle={toggle} onFinish={onFinish} />
    </View>
  );
}

/** Today, with the wrap-up of `huddle`'s session over it: from a pushed screen it goes back to Today. */
function openWrapUp(huddle) {
  router.navigate(`/advisor?wrap=${huddle.appointmentId}`);
}

/** The top inset a screen under the huddle bar keeps: the status bar's while no huddle shows, else none. */
export function useTopInset() {
  const { huddle } = useHuddleState();
  const insets = useSafeAreaInsets();
  return huddle ? 0 : insets.top;
}

const styles = StyleSheet.create({
  bar: { paddingHorizontal: 16, paddingBottom: 8, backgroundColor: colors.sidebar },
});
