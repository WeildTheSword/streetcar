import { Easing, View } from "react-native";
import { Path, Rect } from "react-native-svg";
import { Layer } from "./Layer";
import { useIconMotion } from "./useIconMotion";

/* Paths from Lucide, ISC licence. Motion from animate-ui's icons-lucide-calendar-days:
   over 1 s the six day dots vanish and fade back in one after another,
   left to right, top row then bottom (each fades in over 8% of the second). */

/* [row of the dot's path, start of its fade, end of its fade], as fractions of the run */
const DAYS = [
  ["M8 13h.01", 0.1, 0.18],
  ["M12 13h.01", 0.22, 0.3],
  ["M16 13h.01", 0.34, 0.42],
  ["M8 17h.01", 0.46, 0.54],
  ["M12 17h.01", 0.58, 0.66],
  ["M16 17h.01", 0.7, 0.78],
];

/** An animated calendar; plays when `play` turns true. */
export function CalendarDays({ color, size, play }) {
  const p = useIconMotion({ play, duration: 1000, easing: Easing.linear });
  return (
    <View style={{ width: size, height: size }}>
      <Layer size={size} color={color}>
        <Path d="M8 2v3" />
        <Path d="M16 2v3" />
        <Rect x={3} y={3} width={18} height={18} rx={2} />
        <Path d="M3 9h18" />
      </Layer>
      {DAYS.map(([d, s, e]) => (
        <Layer
          key={d}
          size={size}
          color={color}
          style={{ opacity: p.interpolate({ inputRange: [0, 0.001, s, e, 1], outputRange: [1, 0, 0, 1, 1] }) }}
        >
          <Path d={d} />
        </Layer>
      ))}
    </View>
  );
}
