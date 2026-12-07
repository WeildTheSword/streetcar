import { Animated } from "react-native";
import Svg, { Rect } from "react-native-svg";
import { useIconMotion } from "./useIconMotion";

/* Paths from Lucide, ISC licence. Motion from animate-ui's icons-lucide-layout-dashboard
   (its default-loop variant), over 0.6 s: the four tiles trade heights and back,
   the tall ones shrinking 9 to 5 (the lower one also sliding down 4) and the
   short ones growing 5 to 9 (the lower one sliding up 4). It moves SVG
   props, which the native driver cannot, so this icon runs on the JS thread. */

const Tile = Animated.createAnimatedComponent(Rect);

/** An animated dashboard grid; plays when `play` turns true. */
export function LayoutDashboard({ color, size, play }) {
  const p = useIconMotion({ play, duration: 600, native: false });
  const swing = (a, b) => p.interpolate({ inputRange: [0, 0.5, 1], outputRange: [a, b, a] });
  const common = { width: 7, rx: 1, ry: 1 };
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <Tile {...common} x={3} y={3} height={swing(9, 5)} />
      <Tile {...common} x={14} y={3} height={swing(5, 9)} />
      <Tile {...common} x={14} y={swing(12, 16)} height={swing(9, 5)} />
      <Tile {...common} x={3} y={swing(16, 12)} height={swing(5, 9)} />
    </Svg>
  );
}
