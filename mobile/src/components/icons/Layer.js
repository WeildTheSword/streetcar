import { Animated, StyleSheet } from "react-native";
import Svg from "react-native-svg";

/* A part of an icon on its own transparent 24-unit canvas, so a native-driver
   transform or opacity can move it apart from the rest. react-native-svg's
   parts cannot take those, a View can. Stacked, the layers read as one icon.
   Stroke 2, round caps and joins, as Lucide draws them. */

/** One layer of an icon: `children` are SVG parts, `style` an Animated transform/opacity. */
export function Layer({ size, color, style, children }) {
  return (
    <Animated.View style={[StyleSheet.absoluteFill, style]}>
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
        {children}
      </Svg>
    </Animated.View>
  );
}

/** Scales a layer along X about the viewBox column `x` (0 to 24), the way `transform-origin` would. */
export function scaleXAbout(x, size, scaleX) {
  const ox = ((x - 12) / 24) * size;
  return [{ translateX: ox }, { scaleX }, { translateX: -ox }];
}

/** A part that draws in between progress `s` and `e` (a stand-in for pathLength 0 to 1): visible at rest. */
export function reveal(p, s, e, x, size) {
  return {
    opacity: p.interpolate({ inputRange: [0, 0.001, s, e, 1], outputRange: [1, 0, 0, 1, 1] }),
    transform: scaleXAbout(
      x,
      size,
      p.interpolate({ inputRange: [0, 0.001, s, e, 1], outputRange: [1, 0.01, 0.01, 1, 1] }),
    ),
  };
}
