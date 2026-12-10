import { View } from "react-native";
import { Circle, Path } from "react-native-svg";
import { Layer } from "./Layer";
import { useIconMotion } from "./useIconMotion";

/* Paths from Lucide, ISC licence. The motion is this app's own, in the spirit of
   the house: over 0.6 s the rays turn an eighth of a turn about the centre
   while the sun's disc swells a little and settles. */

/** An animated sun; plays when `play` turns true. */
export function Sun({ color, size, play }) {
  const p = useIconMotion({ play, duration: 600 });
  const turn = p.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "45deg"] });
  const swell = p.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, 1.15, 1] });
  return (
    <View style={{ width: size, height: size }}>
      <Layer size={size} color={color} style={{ transform: [{ scale: swell }] }}>
        <Circle cx={12} cy={12} r={4} />
      </Layer>
      <Layer size={size} color={color} style={{ transform: [{ rotate: turn }] }}>
        <Path d="M12 2v2" />
        <Path d="M12 20v2" />
        <Path d="m4.93 4.93 1.41 1.41" />
        <Path d="m17.66 17.66 1.41 1.41" />
        <Path d="M2 12h2" />
        <Path d="M20 12h2" />
        <Path d="m6.34 17.66-1.41 1.41" />
        <Path d="m19.07 4.93-1.41 1.41" />
      </Layer>
    </View>
  );
}
