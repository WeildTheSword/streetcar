import { useEffect, useState } from "react";
import { AccessibilityInfo, Animated, Easing } from "react-native";

/* ══ useIconMotion ═══════════════════════════════════════
   The trigger every animated icon shares. After animate-ui's icons, which play
   their variants when hovered: here they play when `play` turns true (a tab
   gaining focus). Returns one Animated.Value, `p`, that sits at 0 (the
   icon at rest) and runs 0 to 1 over `duration`; each icon reads its parts'
   motion off it. Under Reduce Motion, or while `play` is false, it stays at 0.
   `native` is false only for the one icon that moves an SVG prop (a height),
   which the native driver cannot reach. */

const EASE = Easing.inOut(Easing.ease);

/** The progress value for one icon: runs when `play` becomes true, never under Reduce Motion. */
export function useIconMotion({ play, duration, easing = EASE, native = true }) {
  const [still, setStill] = useState(null);
  const [p] = useState(() => new Animated.Value(0));

  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((on) => alive && setStill(on))
      .catch(() => alive && setStill(false));
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    p.setValue(0);
    if (!play || still !== false) return undefined;
    const run = Animated.timing(p, { toValue: 1, duration, easing, useNativeDriver: native });
    run.start();
    return () => run.stop();
  }, [play, still, p, duration, easing, native]);

  return p;
}
