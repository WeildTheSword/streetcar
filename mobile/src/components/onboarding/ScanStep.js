import { useEffect, useState } from "react";
import { AccessibilityInfo, ActivityIndicator, Animated, Easing, StyleSheet, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { colors } from "../../theme";

/* ══ ScanStep ════════════════════════════════════════════
   One step of the fingerprint scan, as a row on a timeline: a mark on
   the left and, under it, the line running down to the next step's.
   - waiting: an empty ring, the label grey;
   - under way: a small spinner in the ring, the label dark;
   - done: a green disc with a check pops in on a spring, the detail
     fades in under the label, and the line below fills green from the
     top, leading the eye to the next step.
   All of it on the native thread, once, and nothing loops but the
   spinner while its step is under way. Under Reduce Motion (`still`)
   a done step is simply done. */

const POP = { stiffness: 260, damping: 14, mass: 0.8 };
const FILL_MS = 360;
const FILL_DELAY_MS = 120;
const EASE_OUT = Easing.bezier(0.16, 1, 0.3, 1);

/** Whether Reduce Motion is on: null until the system has said. */
export function useStill() {
  const [still, setStill] = useState(null);
  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((on) => alive && setStill(on))
      .catch(() => alive && setStill(false));
    return () => {
      alive = false;
    };
  }, []);
  return still;
}

/** A step: `state` is "waiting", "active" or "done"; `last` has no line below it. */
export function ScanStep({ label, detail, state, last = false, still, testID }) {
  const done = state === "done";
  const [pop] = useState(() => new Animated.Value(0));
  const [fill] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (!done) {
      pop.setValue(0);
      fill.setValue(0);
      return undefined;
    }
    if (still !== false) {
      /* Reduce Motion, or not yet known: done, with nothing to watch */
      if (still) {
        pop.setValue(1);
        fill.setValue(1);
      }
      return undefined;
    }
    const anim = Animated.parallel([
      Animated.spring(pop, { toValue: 1, ...POP, useNativeDriver: true }),
      Animated.timing(fill, { toValue: 1, duration: FILL_MS, delay: FILL_DELAY_MS, easing: EASE_OUT, useNativeDriver: true }),
    ]);
    anim.start();
    return () => anim.stop();
  }, [done, still, pop, fill]);

  const mark = {
    opacity: pop.interpolate({ inputRange: [0, 0.4], outputRange: [0, 1], extrapolate: "clamp" }),
    transform: [{ scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) }],
  };
  const detailIn = {
    opacity: pop,
    transform: [{ translateY: pop.interpolate({ inputRange: [0, 1], outputRange: [4, 0], extrapolate: "clamp" }) }],
  };

  return (
    <View
      testID={testID}
      accessible
      accessibilityLabel={done ? `${label}, done. ${detail}` : state === "active" ? `${label}, under way` : `${label}, waiting`}
      style={styles.row}
    >
      <View style={styles.rail}>
        <View style={[styles.ring, state !== "waiting" && styles.ringOn]}>
          {state === "active" && <ActivityIndicator size="small" color={colors.ink} style={styles.spinner} />}
          {done && (
            <Animated.View testID={testID && `${testID}-check`} style={[styles.check, mark]}>
              <Ionicons name="checkmark" size={15} color="#fff" />
            </Animated.View>
          )}
        </View>
        {!last && (
          <View style={styles.track}>
            <Animated.View style={[StyleSheet.absoluteFill, styles.trackFill, { transform: [{ scaleY: fill }] }]} />
          </View>
        )}
      </View>
      <View style={[styles.text, !last && styles.textGap]}>
        <Text style={[styles.label, state === "waiting" && styles.labelWaiting]}>{label}</Text>
        {/* always laid out, so a step finishing does not push the ones below */}
        <Animated.Text style={[styles.detail, detailIn]}>{detail}</Animated.Text>
      </View>
    </View>
  );
}

const MARK = 24;

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: 14 },
  rail: { width: MARK, alignItems: "center" },
  ring: {
    width: MARK,
    height: MARK,
    borderRadius: MARK / 2,
    borderWidth: 1.5,
    borderColor: colors.hairlineStrong,
    alignItems: "center",
    justifyContent: "center",
  },
  ringOn: { borderColor: colors.ink },
  spinner: { transform: [{ scale: 0.7 }] },
  check: {
    position: "absolute",
    top: -1.5,
    left: -1.5,
    width: MARK,
    height: MARK,
    borderRadius: MARK / 2,
    backgroundColor: colors.green,
    alignItems: "center",
    justifyContent: "center",
  },
  track: { flex: 1, width: 2, marginVertical: 4, borderRadius: 1, backgroundColor: colors.hairline, overflow: "hidden" },
  trackFill: { backgroundColor: colors.green, transformOrigin: "top" },
  text: { flex: 1, paddingTop: 2 },
  textGap: { paddingBottom: 18 },
  label: { fontSize: 15, fontWeight: "600", color: colors.ink },
  labelWaiting: { color: colors.muted2 },
  detail: { marginTop: 2, fontSize: 13, color: colors.muted },
});
