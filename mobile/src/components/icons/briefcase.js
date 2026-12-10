import { Animated, View } from "react-native";
import { Path, Rect } from "react-native-svg";
import { Layer } from "./Layer";
import { useIconMotion } from "./useIconMotion";

/* Paths from Lucide, ISC licence. The motion is this app's own, in the spirit of
   the house: over 0.6 s the briefcase is picked up by its handle, rising a unit
   and settling, the handle a half unit ahead of the case. */

/** An animated briefcase; plays when `play` turns true. */
export function Briefcase({ color, size, play }) {
  const p = useIconMotion({ play, duration: 600 });
  const u = size / 24;
  const rise = (by) => ({
    transform: [{ translateY: p.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, -by * u, 0] }) }],
  });
  return (
    <View style={{ width: size, height: size }}>
      <Animated.View style={[{ width: size, height: size }, rise(1)]}>
        <Layer size={size} color={color}>
          <Rect width={20} height={14} x={2} y={6} rx={2} />
        </Layer>
        <Layer size={size} color={color} style={rise(0.5)}>
          <Path d="M16 20V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" />
        </Layer>
      </Animated.View>
    </View>
  );
}
