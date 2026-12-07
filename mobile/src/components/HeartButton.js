import { useEffect, useState } from "react";
import { AccessibilityInfo, Animated, Easing, Pressable, StyleSheet, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { colors } from "../theme";

/* ══ HeartButton ═════════════════════════════════════════
   After animate-ui's IconButton and IconButtonParticles (web components,
   so not usable here): a small square toggle that sinks a little while
   held, pops its icon when switched, and, when switched on, bursts a ring
   of dots from its top edge. Under Reduce Motion it only toggles: no
   scale, no pop, no particles. */

const DOTS = 6;
const REACH = 30;
const DOT = 4;
const SPRING = { stiffness: 550, damping: 30, useNativeDriver: true };
const OVERSHOOT = Easing.bezier(0.34, 1.56, 0.64, 1);

/** A heart toggle: `on` fills it, `onPress` flips it, `label` is what a screen reader hears. */
export function HeartButton({ on, onPress, label, size = 20, color = "#e5484d" }) {
  const [still, setStill] = useState(true);
  const [press] = useState(() => new Animated.Value(1));
  const [pop] = useState(() => new Animated.Value(1));
  const [dots] = useState(() => Array.from({ length: DOTS }, () => new Animated.Value(0)));
  const [bursts, setBursts] = useState(0);

  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((v) => alive && setStill(v))
      .catch(() => alive && setStill(false));
    return () => {
      alive = false;
    };
  }, []);

  const hold = (to) => {
    if (still) return;
    Animated.spring(press, { toValue: to, ...SPRING }).start();
  };

  const handlePress = () => {
    if (!still) {
      pop.stopAnimation();
      if (on) {
        Animated.sequence([
          Animated.timing(pop, { toValue: 0.85, duration: 160, easing: Easing.out(Easing.ease), useNativeDriver: true }),
          Animated.timing(pop, { toValue: 1, duration: 240, easing: OVERSHOOT, useNativeDriver: true }),
        ]).start();
      } else {
        pop.setValue(1);
        Animated.sequence([
          Animated.timing(pop, { toValue: 1.3, duration: 160, easing: Easing.out(Easing.ease), useNativeDriver: true }),
          Animated.timing(pop, { toValue: 1, duration: 240, easing: OVERSHOOT, useNativeDriver: true }),
        ]).start();
        dots.forEach((d) => {
          d.stopAnimation();
          d.setValue(0);
        });
        Animated.parallel(
          dots.map((d, i) =>
            Animated.sequence([
              Animated.delay(i * 50),
              Animated.timing(d, { toValue: 1, duration: 800, easing: Easing.out(Easing.ease), useNativeDriver: true }),
            ]),
          ),
        ).start();
        setBursts((n) => n + 1);
      }
    }
    onPress?.();
  };

  const showDots = !still && on && bursts > 0;
  return (
    <Pressable
      accessibilityRole="togglebutton"
      accessibilityLabel={label}
      accessibilityState={{ checked: on }}
      onPress={handlePress}
      onPressIn={() => hold(0.97)}
      onPressOut={() => hold(1)}
    >
      <Animated.View style={[styles.button, { transform: [{ scale: press }] }]}>
        <Animated.View style={{ transform: [{ scale: pop }] }}>
          <Ionicons name={on ? "heart" : "heart-outline"} size={size} color={on ? color : colors.muted} />
        </Animated.View>
        {showDots && (
          <View
            key={bursts}
            testID="heart-particles"
            pointerEvents="none"
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            style={styles.origin}
          >
            {dots.map((d, i) => {
              const angle = (i / DOTS) * 2 * Math.PI;
              return (
                <Animated.View
                  key={i}
                  style={[
                    styles.dot,
                    {
                      backgroundColor: color,
                      opacity: d.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 1, 0] }),
                      transform: [
                        { translateX: d.interpolate({ inputRange: [0, 1], outputRange: [0, Math.cos(angle) * REACH] }) },
                        { translateY: d.interpolate({ inputRange: [0, 1], outputRange: [0, Math.sin(angle) * REACH] }) },
                        { scale: d.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, 1, 0] }) },
                      ],
                    },
                  ]}
                />
              );
            })}
          </View>
        )}
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: 36,
    height: 36,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.hairlineStrong,
    backgroundColor: "#ffffff",
    alignItems: "center",
    justifyContent: "center",
  },
  origin: { position: "absolute", top: 0, left: "50%", width: 0, height: 0 },
  dot: { position: "absolute", width: DOT, height: DOT, borderRadius: DOT / 2, left: -DOT / 2, top: -DOT / 2 },
});
