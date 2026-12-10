import { View } from "react-native";
import Svg, { Circle, G } from "react-native-svg";
import { colors } from "../../theme";

/* ported from SunAndClouds in frontend/src/components/student/HeroSection.jsx */
const PUFFS = [
  [0, 0, 22],
  [24, -8, 26],
  [50, 0, 20],
  [24, 8, 18],
];

function Cloud({ x, y, k }) {
  return (
    <G>
      {PUFFS.map(([dx, dy, r]) => (
        <Circle key={`o${dx}${dy}`} cx={x + dx * k} cy={y + dy * k} r={r * k} fill="none" stroke={colors.ink} strokeWidth={4} />
      ))}
      {PUFFS.map(([dx, dy, r]) => (
        <Circle key={`f${dx}${dy}`} cx={x + dx * k} cy={y + dy * k} r={r * k} fill="#fff" />
      ))}
    </G>
  );
}

/** The still sun with a cloud on it and one below, drawn beside hero headings. `size` is its width. */
export function SunArt({ size = 96 }) {
  return (
    <View
      testID="sun-art"
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ width: size, height: (size * 300) / 220 }}
    >
      <Svg width="100%" height="100%" viewBox="0 0 220 300">
        <Circle
          cx={150}
          cy={90}
          r={78}
          fill="#f8e7a6"
          stroke={colors.ink}
          strokeWidth={3}
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        <Cloud x={80} y={160} k={0.9} />
        <Cloud x={20} y={270} k={1.05} />
      </Svg>
    </View>
  );
}
