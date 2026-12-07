import { useEffect, useState } from "react";
import { AccessibilityInfo, Animated, Easing, StyleSheet, View } from "react-native";

/* ══ Shine ═══════════════════════════════════════════════
   After animate-ui's Shine effect (a web component, so not usable here):
   a skewed band of light sweeps left to right over what it wraps,
   clipped to it, and never catches a touch. With `loop` it sweeps again
   after `loopDelay`. Under Reduce Motion there is no shine: it is
   decorative. The band's soft edges are stripes of rising and falling
   light, there being no gradient fill without another package. */

/* the band, as stripes across its width: how bright each is, of `opacity` */
const STRIPES = [0.25, 0.6, 1, 0.6, 0.25];
const EASE = Easing.bezier(0.4, 0, 0.2, 1);

/** Light sweeping over `children`, clipped to `style` (give it the child's borderRadius). */
export function Shine({
  children,
  style,
  color = "#ffffff",
  opacity = 0.3,
  duration = 1200,
  delay = 0,
  loop = false,
  loopDelay = 0,
  deg = -15,
  enable = true,
}) {
  const [still, setStill] = useState(null);
  const [width, setWidth] = useState(0);
  const [sweep] = useState(() => new Animated.Value(0));

  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((on) => alive && setStill(on))
      .catch(() => alive && setStill(false));
    return () => {
      alive = false;
    };
  }, []);

  const on = enable && still === false;

  useEffect(() => {
    if (!on || width === 0) return undefined;
    const once = Animated.timing(sweep, { toValue: 1, duration, easing: EASE, useNativeDriver: true });
    const run = loop
      ? Animated.sequence([
          Animated.delay(delay),
          Animated.loop(Animated.sequence([once, Animated.delay(loopDelay), Animated.timing(sweep, { toValue: 0, duration: 0, useNativeDriver: true })])),
        ])
      : Animated.sequence([Animated.delay(delay), once]);
    run.start();
    return () => run.stop();
  }, [on, width, sweep, duration, delay, loop, loopDelay]);

  const band = Math.max(40, width * 0.35);
  return (
    <View testID="shine-clip" style={[styles.clip, style]} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {children}
      {on && width > 0 && (
        <Animated.View
          testID="shine"
          pointerEvents="none"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={[
            styles.band,
            {
              width: band,
              transform: [
                { translateX: sweep.interpolate({ inputRange: [0, 1], outputRange: [-band * 1.5, width + band * 0.5] }) },
                { skewX: `${deg}deg` },
              ],
            },
          ]}
        >
          {STRIPES.map((k, i) => (
            <View key={i} style={{ flex: 1, backgroundColor: color, opacity: opacity * k }} />
          ))}
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  clip: { overflow: "hidden" },
  band: { position: "absolute", top: -10, bottom: -10, left: 0, flexDirection: "row" },
});
