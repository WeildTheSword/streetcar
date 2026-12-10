import { Animated, View } from "react-native";
import { Path } from "react-native-svg";
import { Layer, reveal } from "./Layer";
import { useIconMotion } from "./useIconMotion";

/* Paths from Lucide, ISC licence. The motion is this app's own, in the spirit of
   the house: over 0.6 s the scroll lifts a unit and settles, and its two lines
   of text write themselves in again from their left end, one after the other. */

/** An animated scroll with text; plays when `play` turns true. */
export function ScrollText({ color, size, play }) {
  const p = useIconMotion({ play, duration: 600 });
  const up = p.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, (-1 / 24) * size, 0] });
  return (
    <View style={{ width: size, height: size }}>
      <Animated.View style={{ width: size, height: size, transform: [{ translateY: up }] }}>
        <Layer size={size} color={color}>
          <Path d="M19 17V5a2 2 0 0 0-2-2H4" />
          <Path d="M8 21h12a2 2 0 0 0 2-2v-1a1 1 0 0 0-1-1H11a1 1 0 0 0-1 1v1a2 2 0 1 1-4 0V5a2 2 0 1 0-4 0v2a1 1 0 0 0 1 1h3" />
        </Layer>
        <Layer size={size} color={color} style={reveal(p, 0.15, 0.5, 10, size)}>
          <Path d="M15 8h-5" />
        </Layer>
        <Layer size={size} color={color} style={reveal(p, 0.45, 0.8, 10, size)}>
          <Path d="M15 12h-5" />
        </Layer>
      </Animated.View>
    </View>
  );
}
