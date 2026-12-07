import { View } from "react-native";
import { Path } from "react-native-svg";
import { Layer } from "./Layer";
import { useIconMotion } from "./useIconMotion";

/* Path from Lucide, ISC licence. The motion is this app's own: over 0.6 s the
   bubble tilts one way, then the other, and settles. */

/** An animated speech bubble; plays when `play` turns true. */
export function MessageCircle({ color, size, play }) {
  const p = useIconMotion({ play, duration: 600 });
  const rotate = p.interpolate({ inputRange: [0, 0.3, 0.65, 1], outputRange: ["0deg", "-8deg", "6deg", "0deg"] });
  return (
    <View style={{ width: size, height: size }}>
      <Layer size={size} color={color} style={{ transform: [{ rotate }] }}>
        <Path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z" />
      </Layer>
    </View>
  );
}
