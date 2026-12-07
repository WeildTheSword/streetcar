import { Children, useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Animated } from "react-native";

/* ══ Effect, Effects ═════════════════════════════════════
   After animate-ui's Effect and Effects primitives (web components, so
   not usable here): what they wrap enters with a fade, a slide up and a
   zoom in, all settling on a spring; Effects does it for each of its
   children in turn, `holdDelay` ms apart.
   - The slide and the zoom spring (stiffness 200, damping 20, mass 1),
     on the native thread. The fade is a short timing instead: a spring
     on opacity would overshoot past 1 and flicker, and it should be
     done well before the movement settles.
   - The web version can also blur in. React Native has no blur filter
     on iOS, so there is no blur here.
   - Under Reduce Motion nothing moves and nothing fades; the content is
     simply there. Until the system has said which, it is held out of
     sight, as Rise (motion.js) does. */

const FADE_MS = 300;
const SPRING = { stiffness: 200, damping: 20, mass: 1 };

/** `children` fading, sliding up `slide` pt and zooming in from `zoom`, after `delay` ms. */
export function Effect({ children, style, delay = 0, fade = true, slide = 24, zoom = 0.96, testID = "effect" }) {
  const [still, setStill] = useState(null);
  const [progress] = useState(() => new Animated.Value(0));
  const [opacity] = useState(() => new Animated.Value(0));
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
    const moves = Animated.spring(progress, { toValue: 1, ...SPRING, delay, useNativeDriver: true });
    const parts = [moves];
    if (fade) parts.push(Animated.timing(opacity, { toValue: 1, duration: FADE_MS, delay, useNativeDriver: true }));
    anim.current = Animated.parallel(parts);
    anim.current.start();
  }, [still, delay, fade, progress, opacity]);

  const moving =
    still === false
      ? {
          opacity: fade ? opacity : 1,
          transform: [
            { translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [slide, 0] }) },
            { scale: progress.interpolate({ inputRange: [0, 1], outputRange: [zoom, 1] }) },
          ],
        }
      : null;
  /* until the system has said whether to hold still, out of sight */
  const waiting = still === null ? { opacity: 0 } : null;
  return (
    <Animated.View testID={testID} style={[style, waiting, moving]}>
      {children}
    </Animated.View>
  );
}

/** Each of `children` entering as an Effect, `holdDelay` ms after the one before. */
export function Effects({ children, holdDelay = 90, delay = 0, ...rest }) {
  return Children.toArray(children)
    .filter((child) => child !== null && child !== false)
    .map((child, i) => (
      <Effect key={child.key ?? i} delay={delay + i * holdDelay} {...rest}>
        {child}
      </Effect>
    ));
}
