import { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Animated, Easing, StyleSheet, View } from "react-native";
import { colors } from "../theme";

/* ══ Headline opening ═════════════════════════════════════
   The line the app opens on, played once with the screen to itself:
   YOUR, CAREER and STARTS pop in one word at a time, left to right,
   each overshooting a little before it settles; then TODAY. rolls in,
   each letter turning up into its slot from below, after Skiper UI's
   TextRoll (skiper58, see CREDITS.md). Then `onDone` says the screen
   can move on.

   Under Reduce Motion the whole line is simply there, and `onDone` is
   called at once. */

/* when each popped word starts, ms from mount */
const WORDS_AT = [250, 560, 870];
const POP_MS = 460;
/* TODAY. starts rolling once STARTS has landed, a letter at a time */
const ROLL_AT = 1450;
const ROLL_STAGGER_MS = 60;
const ROLL_MS = 520;
const TODAY = "TODAY.".split("");
/* the last letter is in by about 2.27 s; a beat on it, then done */
export const OPENING_MS = 2650;

/* a pop that overshoots and settles */
const POP = Easing.out(Easing.back(2));
/* the roll lands with a little give */
const ROLL = Easing.out(Easing.back(1.4));

/** "Your career starts today", opened once, word by word. */
export function HeadlineOpening({ size: maxSize = 40, onDone, style }) {
  const [words] = useState(() => WORDS_AT.map(() => new Animated.Value(0)));
  const [letters] = useState(() => TODAY.map(() => new Animated.Value(0)));
  const [width, setWidth] = useState(null);
  /* the latest onDone, so a new function from the parent neither
     restarts the opening nor is missed by it */
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  }, [onDone]);

  /* the longest line, STARTS TODAY., has to fit: heavy capitals run
     about 0.62 of their size wide each */
  const size = width ? Math.min(maxSize, Math.floor(width / (13 * 0.62))) : maxSize;

  useEffect(() => {
    let alive = true;
    let play;
    let finish;
    AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((still) => {
        if (!alive) return;
        if (still) {
          [...words, ...letters].forEach((value) => value.setValue(1));
          done.current?.({ still: true });
          return;
        }
        const pops = words.map((value, i) =>
          Animated.sequence([
            Animated.delay(WORDS_AT[i]),
            Animated.timing(value, { toValue: 1, duration: POP_MS, easing: POP, useNativeDriver: true }),
          ]),
        );
        const rolls = letters.map((value, i) =>
          Animated.sequence([
            Animated.delay(ROLL_AT + i * ROLL_STAGGER_MS),
            Animated.timing(value, { toValue: 1, duration: ROLL_MS, easing: ROLL, useNativeDriver: true }),
          ]),
        );
        play = Animated.parallel([...pops, ...rolls]);
        play.start();
        finish = setTimeout(() => done.current?.({ still: false }), OPENING_MS);
      });
    return () => {
      alive = false;
      clearTimeout(finish);
      play?.stop();
    };
  }, [words, letters]);

  const lh = size;
  const text = [styles.text, { fontSize: size, lineHeight: lh }];
  const gap = { width: size * 0.3 };

  /* a popped word: from small and nothing to full size, past it and back */
  const pop = (value, i, word) => (
    <Animated.Text
      key={word}
      testID="headline-word"
      allowFontScaling={false}
      style={[
        text,
        {
          opacity: value.interpolate({ inputRange: [0, 0.25], outputRange: [0, 1], extrapolate: "clamp" }),
          transform: [
            { translateX: value.interpolate({ inputRange: [0, 1], outputRange: [-size * 0.35, 0] }) },
            { scale: value.interpolate({ inputRange: [0, 1], outputRange: [0.35, 1] }) },
          ],
        },
      ]}
    >
      {word}
    </Animated.Text>
  );

  return (
    <View
      accessible
      accessibilityRole="header"
      accessibilityLabel="Your career starts today"
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={[styles.block, style]}
    >
      <View style={styles.row} importantForAccessibility="no-hide-descendants">
        {pop(words[0], 0, "YOUR")}
        <View style={gap} />
        {pop(words[1], 1, "CAREER")}
      </View>
      <View style={styles.row} importantForAccessibility="no-hide-descendants">
        {pop(words[2], 2, "STARTS")}
        <View style={gap} />
        {TODAY.map((char, i) => (
          /* the slot: one letter tall, so a letter below it is hidden
             until it has rolled up into place */
          <View key={i} style={[styles.slot, { height: lh, marginRight: -0.03 * size }]}>
            <Animated.Text
              testID="headline-today"
              allowFontScaling={false}
              style={[
                text,
                {
                  opacity: letters[i].interpolate({ inputRange: [0, 0.2], outputRange: [0, 1], extrapolate: "clamp" }),
                  transform: [{ translateY: letters[i].interpolate({ inputRange: [0, 1], outputRange: [lh, 0] }) }],
                },
              ]}
            >
              {char}
            </Animated.Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  block: { alignItems: "center" },
  row: { flexDirection: "row", alignItems: "center" },
  slot: { overflow: "hidden" },
  text: { fontWeight: "800", color: colors.ink, includeFontPadding: false },
});
