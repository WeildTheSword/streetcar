import { Easing, View } from "react-native";
import { Path } from "react-native-svg";
import { Layer, reveal } from "./Layer";
import { useIconMotion } from "./useIconMotion";

/* Paths from Lucide, ISC licence. Motion from animate-ui's icons-lucide-file-text:
   the three lines of text are written in one after another, each over 0.35 s,
   starting 0.05 s, 0.25 s and 0.45 s in. The source draws them with
   pathLength; here each grows from its left end and fades in. */

const RUN = 800;
const EASE = Easing.out(Easing.quad);
const LINES = [
  ["M8 9h2", 0.05],
  ["M8 13h8", 0.25],
  ["M8 17h8", 0.45],
];

/** An animated document; plays when `play` turns true. */
export function FileText({ color, size, play }) {
  const p = useIconMotion({ play, duration: RUN, easing: EASE });
  return (
    <View style={{ width: size, height: size }}>
      <Layer size={size} color={color}>
        <Path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z" />
        <Path d="M14 2v5a1 1 0 0 0 1 1h5" />
      </Layer>
      {LINES.map(([d, delay]) => (
        <Layer key={d} size={size} color={color} style={reveal(p, delay / 0.8, (delay + 0.35) / 0.8, 8, size)}>
          <Path d={d} />
        </Layer>
      ))}
    </View>
  );
}
