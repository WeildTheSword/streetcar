import { View } from "react-native";
import { Circle, Path } from "react-native-svg";
import { Layer } from "./Layer";
import { useIconMotion } from "./useIconMotion";

/* Paths from Lucide, ISC licence. The motion is this app's own, in the spirit of
   the user icon: over 0.6 s the front person's shoulders and head dip and settle,
   and the second person behind them rises a unit and settles. */

/** Two animated people; plays when `play` turns true. */
export function Users({ color, size, play }) {
  const p = useIconMotion({ play, duration: 600 });
  const u = size / 24;
  const y = (a, b, c) => ({
    transform: [{ translateY: p.interpolate({ inputRange: [0, 1 / 3, 2 / 3, 1], outputRange: [0, a * u, b * u, c * u] }) }],
  });
  return (
    <View style={{ width: size, height: size }}>
      <Layer size={size} color={color} style={y(2, -2, 0)}>
        <Path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      </Layer>
      <Layer size={size} color={color} style={y(3, -1, 0)}>
        <Circle cx={9} cy={7} r={4} />
      </Layer>
      <Layer size={size} color={color} style={y(-1, 1, 0)}>
        <Path d="M22 21v-2a4 4 0 0 0-3-3.87" />
        <Path d="M16 3.13a4 4 0 0 1 0 7.75" />
      </Layer>
    </View>
  );
}
