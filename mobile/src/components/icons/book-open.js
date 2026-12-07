import { Easing, View } from "react-native";
import { Path } from "react-native-svg";
import { Layer, scaleXAbout } from "./Layer";
import { useIconMotion } from "./useIconMotion";

/* Paths from Lucide, ISC licence. Motion from animate-ui's icons-lucide-book-open
   (default variant): the right page turns over the spine, scaleX 1 to 0.02 to -1
   about x = 12 while fading out in its last fifth, over 0.75 s; then two lines
   of text draw in on the left page (0.55 s and 0.65 s in, 0.25 s each). The
   source draws them with pathLength, which the native driver cannot, so they
   grow from their left end instead. The run is 0.9 s to hold all of that. */

const RUN = 900;
const TURN = Easing.inOut(Easing.ease);
const t = (seconds) => seconds / (RUN / 1000);

/** An animated open book; plays when `play` turns true. The lines stay while the tab is focused. */
export function BookOpen({ color, size, play }) {
  const p = useIconMotion({ play, duration: RUN, easing: Easing.linear });
  const turn = {
    opacity: p.interpolate({ inputRange: [0, t(0.6), t(0.75), 1], outputRange: [1, 1, 0, 0] }),
    transform: scaleXAbout(
      12,
      size,
      p.interpolate({ inputRange: [0, t(0.3), t(0.6), 1], outputRange: [1, 0.02, -1, -1], easing: TURN }),
    ),
  };
  const line = (s, e) => ({
    opacity: p.interpolate({ inputRange: [0, s, s + 0.04, 1], outputRange: [0, 0, 1, 1] }),
    transform: scaleXAbout(6, size, p.interpolate({ inputRange: [0, s, e, 1], outputRange: [0.01, 0.01, 1, 1] })),
  });
  return (
    <View style={{ width: size, height: size }}>
      <Layer size={size} color={color}>
        <Path d="M12 5v16" />
        <Path d="M12 5A5 5 0 0 0 8 3H4A2 2 0 0 0 2 5V17A2 2 0 0 0 3.999 19H8A5 5 0 0 1 12 21" />
        <Path d="M12 5A5 5 0 0 1 16 3.002L20.001 3A2 2 0 0 1 22 5V17A2 2 0 0 1 20.001 19H16A5 5 0 0 0 12 21" />
      </Layer>
      <Layer size={size} color={color} style={turn}>
        <Path d="M12 5A5 5 0 0 1 16 3.002L20.001 3A2 2 0 0 1 22 5V17A2 2 0 0 1 20.001 19H16A5 5 0 0 0 12 21V5Z" />
      </Layer>
      <Layer size={size} color={color} style={line(t(0.55), t(0.8))}>
        <Path d="M6 8h2" />
      </Layer>
      <Layer size={size} color={color} style={line(t(0.65), t(0.9))}>
        <Path d="M6 12h2" />
      </Layer>
    </View>
  );
}
