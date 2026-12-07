import { useEffect, useState } from "react";
import { AccessibilityInfo, Animated, Easing, StyleSheet, View, useWindowDimensions } from "react-native";
import { LinearGradient } from "expo-linear-gradient";

/* ══ PastelBackground ════════════════════════════════════
   Behind every screen: the logo's six pastels, as a gradient running
   across, three screens wide, drifting slowly left. It runs straight
   across rather than on a slant: a slanted one does not meet itself
   where the two cycles join, and showed a seam. The colours run once round
   and end on the first again, and the strip is two such cycles long, so
   when it has slid one cycle it looks the same as at the start and the
   loop has no seam. It never catches a touch and screen readers skip it.
   Under Reduce Motion it stays still: it is decoration. */

const PASTELS = ["#BFE8CF", "#BFDDF3", "#D9CCF2", "#F7C5CC", "#FAD2B4", "#F8E7A6"];
/* the six, then the first again, so one cycle ends where the next begins */
const CYCLE = [...PASTELS, PASTELS[0]];
const DRIFT_MS = 15000;

/** The sliding pastel gradient, filling its parent. */
export function PastelBackground({ style }) {
  const { width } = useWindowDimensions();
  const [still, setStill] = useState(null);
  const [drift] = useState(() => new Animated.Value(0));

  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((on) => alive && setStill(on))
      .catch(() => alive && setStill(false));
    return () => {
      alive = false;
    };
  }, []);

  const on = still === false;
  /* one cycle is a screen and a half; the strip holds two of them, three screens */
  const cycle = width * 1.5;

  useEffect(() => {
    if (!on) return undefined;
    drift.setValue(0);
    const run = Animated.loop(Animated.timing(drift, { toValue: 1, duration: DRIFT_MS, easing: Easing.linear, useNativeDriver: true }));
    run.start();
    return () => run.stop();
  }, [on, drift]);

  return (
    <View
      testID="pastel-background"
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.fill, style]}
    >
      <Animated.View
        style={[
          styles.strip,
          { width: width * 3, transform: [{ translateX: drift.interpolate({ inputRange: [0, 1], outputRange: [0, -cycle] }) }] },
        ]}
      >
        <LinearGradient colors={CYCLE} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={styles.half} />
        <LinearGradient colors={CYCLE} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={styles.half} />
      </Animated.View>
      {/* a white veil over the colour: it reads as a soft tint, not a loud
          one, so text on the cards and on the canvas stays easy to read */}
      <View style={styles.veil} />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { ...StyleSheet.absoluteFill, overflow: "hidden" },
  strip: { position: "absolute", top: 0, bottom: 0, left: 0, flexDirection: "row" },
  half: { flex: 1 },
  veil: { ...StyleSheet.absoluteFill, backgroundColor: "#ffffff", opacity: 0.55 },
});
