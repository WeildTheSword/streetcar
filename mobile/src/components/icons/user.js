import { View } from "react-native";
import { Circle, Path } from "react-native-svg";
import { Layer } from "./Layer";
import { useIconMotion } from "./useIconMotion";

/* Paths from Lucide, ISC licence. Motion from animate-ui's icons-lucide-user, over
   0.6 s: the shoulders dip 2 units, rise 2 above rest and settle, while the
   head dips 4, rises 2 and settles, so the head nods against the body. */

/** An animated person; plays when `play` turns true. */
export function User({ color, size, play }) {
  const p = useIconMotion({ play, duration: 600 });
  const u = size / 24;
  const y = (a, b, c) => ({
    transform: [{ translateY: p.interpolate({ inputRange: [0, 1 / 3, 2 / 3, 1], outputRange: [0, a * u, b * u, c * u] }) }],
  });
  return (
    <View style={{ width: size, height: size }}>
      <Layer size={size} color={color} style={y(2, -2, 0)}>
        <Path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
      </Layer>
      <Layer size={size} color={color} style={y(4, -2, 0)}>
        <Circle cx={12} cy={7} r={4} />
      </Layer>
    </View>
  );
}
