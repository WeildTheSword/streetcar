import { Animated, View } from "react-native";
import { Path } from "react-native-svg";
import { Layer, scaleXAbout } from "./Layer";
import { useIconMotion } from "./useIconMotion";

/* Paths from Lucide, ISC licence. Motion from animate-ui's icons-lucide-house:
   the whole house bobs up 1 unit and back, and the door squashes to a quarter
   of its width about its left edge and back, both over 0.6 s. */

/** An animated house; plays when `play` turns true. */
export function House({ color, size, play }) {
  const p = useIconMotion({ play, duration: 600 });
  const up = p.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, (-1 / 24) * size, 0] });
  const door = p.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, 0.25, 1] });
  return (
    <View style={{ width: size, height: size }}>
      <Animated.View style={{ width: size, height: size, transform: [{ translateY: up }] }}>
        <Layer size={size} color={color}>
          <Path d="M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
        </Layer>
        <Layer size={size} color={color} style={{ transform: scaleXAbout(9, size, door) }}>
          <Path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8" />
        </Layer>
      </Animated.View>
    </View>
  );
}
