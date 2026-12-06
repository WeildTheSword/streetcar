import { useEffect, useState } from "react";
import { AccessibilityInfo, Animated, Easing, StyleSheet, View } from "react-native";
import { colors } from "../theme";

/* ══ Text roll ════════════════════════════════════════════
   A headline whose letters roll over: each one slides up out of its
   slot while a copy of itself slides up into it from below, so the
   word turns over in place. Ported to React Native from Skiper UI's
   TextRoll (skiper58), which plays it on hover with framer-motion. A
   phone has no hover, so here it plays on its own, then rests, then
   plays again.

   The stagger is the original's: STAGGER seconds per letter, counted
   outward from the middle of the line, so the roll starts in the
   centre and spreads to both ends. Each line is its own row, so the
   centre is each line's own. */

const STAGGER = 0.035;
/* one letter's roll, and the rest between rolls, ms */
const ROLL_MS = 450;
const REST_MS = 2600;

function Letter({ char, progress, size }) {
  const lh = size;
  const up = progress.interpolate({ inputRange: [0, 1], outputRange: [0, -lh] });
  const fromBelow = progress.interpolate({ inputRange: [0, 1], outputRange: [lh, 0] });
  const style = [styles.letter, { fontSize: size, lineHeight: lh }];
  /* allowFontScaling is off: the slot and the roll are measured in the
     headline's own size, and a larger system text size would overflow the
     slot and leave half of each copy showing */
  return (
    /* the slot: one letter tall, so whatever has rolled out is hidden */
    <View style={[styles.slot, { height: lh, marginRight: -0.03 * size }]}>
      <Animated.Text allowFontScaling={false} style={[style, { transform: [{ translateY: up }] }]}>
        {char}
      </Animated.Text>
      <Animated.Text
        allowFontScaling={false}
        style={[style, styles.below, { transform: [{ translateY: fromBelow }] }]}
      >
        {char}
      </Animated.Text>
    </View>
  );
}

/** `lines` rolled over in heavy uppercase, read out as one heading. */
export function TextRoll({ lines, size: maxSize = 40, style }) {
  const chars = lines.map((line) => line.toUpperCase().split(""));
  const [progress] = useState(() => chars.map((row) => row.map(() => new Animated.Value(0))));
  const [width, setWidth] = useState(null);
  /* null until the system says whether to hold still */
  const [still, setStill] = useState(null);
  /* the longest line has to fit: heavy capitals run about 0.62 of their
     size wide each, so the size comes down on a narrow phone */
  const longest = Math.max(...chars.map((row) => row.length));
  const size = width ? Math.min(maxSize, Math.floor(width / (longest * 0.62))) : maxSize;

  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((on) => alive && setStill(on))
      .catch(() => alive && setStill(false));
    const sub = AccessibilityInfo.addEventListener?.("reduceMotionChanged", setStill);
    return () => {
      alive = false;
      sub?.remove?.();
    };
  }, []);

  useEffect(() => {
    if (still !== false) return undefined;
    const rolls = progress.flatMap((row) =>
      row.map((value, i) =>
        Animated.sequence([
          Animated.delay(STAGGER * 1000 * Math.abs(i - (row.length - 1) / 2)),
          Animated.timing(value, {
            toValue: 1,
            duration: ROLL_MS,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
        ]),
      ),
    );
    /* the copy that rolled in looks the same as the one that left,
       so each round starts again from 0 with nothing seen to jump */
    const loop = Animated.loop(
      Animated.sequence([Animated.delay(600), Animated.parallel(rolls), Animated.delay(REST_MS)]),
    );
    loop.start();
    return () => {
      loop.stop();
      progress.forEach((row) => row.forEach((value) => value.setValue(0)));
    };
  }, [still, progress]);

  return (
    <View
      accessible
      accessibilityRole="header"
      accessibilityLabel={lines.join(" ")}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={[styles.block, style]}
    >
      {chars.map((row, r) => (
        <View key={r} style={styles.row} importantForAccessibility="no-hide-descendants">
          {row.map((char, i) =>
            char === " " ? (
              <View key={i} style={{ width: size * 0.3 }} />
            ) : (
              <Letter key={i} char={char} progress={progress[r][i]} size={size} />
            ),
          )}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  block: { alignItems: "center" },
  row: { flexDirection: "row" },
  slot: { overflow: "hidden" },
  letter: { fontWeight: "800", color: colors.ink, includeFontPadding: false },
  below: { position: "absolute", left: 0, top: 0 },
});
