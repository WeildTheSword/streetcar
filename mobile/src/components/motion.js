import { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Animated, Easing } from "react-native";

/* ══ motion ══════════════════════════════════════════════
   The two ways buttons move, shared by every screen:
   - a press: the button springs down a little under the finger and
     back up when let go (usePress);
   - an arrival: on a screen that opens with buttons, they surge up into
     place one after another, overshooting a touch, as the welcome's
     buttons do (Rise).
   Both run on the native thread. Under Reduce Motion nothing arrives;
   it is simply there. */

/* how far a held button sinks */
const HELD = 0.96;
/* the arrival: from how far below (pt), how long, and the gap between one and the next */
const RISE_FROM = 28;
const RISE_MS = 420;
const RISE_STAGGER_MS = 70;
const SURGE = Easing.out(Easing.back(1.4));

/** A press's scale and the handlers that drive it. */
export function usePress() {
  const [scale] = useState(() => new Animated.Value(1));
  const to = (toValue) =>
    Animated.spring(scale, { toValue, speed: 40, bounciness: toValue === 1 ? 10 : 0, useNativeDriver: true }).start();
  return { scale, onPressIn: () => to(HELD), onPressOut: () => to(1) };
}

/** Its children surging up into place as the screen opens, `order`
 *  places after the first. */
export function Rise({ order = 0, style, children }) {
  const [still, setStill] = useState(null);
  const [progress] = useState(() => new Animated.Value(0));
  const anim = useRef(null);

  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((on) => alive && setStill(on))
      .catch(() => alive && setStill(false));
    return () => {
      alive = false;
      anim.current?.stop();
    };
  }, []);

  useEffect(() => {
    if (still !== false) return;
    anim.current = Animated.timing(progress, {
      toValue: 1,
      duration: RISE_MS,
      delay: order * RISE_STAGGER_MS,
      easing: SURGE,
      useNativeDriver: true,
    });
    anim.current.start();
  }, [still, order, progress]);

  const moving =
    still === false
      ? {
          opacity: progress.interpolate({ inputRange: [0, 0.3], outputRange: [0, 1], extrapolate: "clamp" }),
          transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [RISE_FROM, 0] }) }],
        }
      : null;
  /* until the system has said whether to hold still, out of sight */
  const waiting = still === null ? { opacity: 0 } : null;
  return (
    <Animated.View testID="rise" style={[style, waiting, moving]}>
      {children}
    </Animated.View>
  );
}
