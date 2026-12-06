import { useEffect, useState } from "react";
import { AccessibilityInfo, Animated, Easing, StyleSheet, View } from "react-native";
import { colors } from "../theme";

/* ══ Word rise ════════════════════════════════════════════
   A line that comes in a word at a time: each word slides up out of a
   slot that hides it, one after another, and stays. It plays once, from
   `delay`, and under Reduce Motion the words are simply there. Read out
   as one heading, whatever the words are cut into. */

const STAGGER_MS = 140;
const RISE_MS = 700;
const EASE_OUT = Easing.bezier(0.16, 1, 0.3, 1);

/** `text`, its words rising in one by one after `delay` ms. */
export function WordRise({ text, size = 34, delay = 0, style, textStyle }) {
  const words = text.split(" ");
  const [rise] = useState(() => words.map(() => new Animated.Value(0)));
  /* null until the system says whether to hold still */
  const [still, setStill] = useState(null);

  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((on) => alive && setStill(on))
      .catch(() => alive && setStill(false));
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (still === null) return undefined;
    if (still) {
      rise.forEach((value) => value.setValue(1));
      return undefined;
    }
    const play = Animated.stagger(
      STAGGER_MS,
      rise.map((value) =>
        Animated.timing(value, {
          toValue: 1,
          duration: RISE_MS,
          easing: EASE_OUT,
          useNativeDriver: true,
        }),
      ),
    );
    const timer = setTimeout(() => play.start(), delay);
    return () => {
      clearTimeout(timer);
      play.stop();
    };
  }, [still, rise, delay]);

  const lh = Math.round(size * 1.15);
  return (
    <View
      accessible
      accessibilityRole="header"
      accessibilityLabel={text}
      style={[styles.line, style]}
    >
      {words.map((word, i) => (
        /* the slot: one line tall, so a word below it is hidden */
        <View key={i} style={[styles.slot, { height: lh }]} importantForAccessibility="no-hide-descendants">
          <Animated.Text
            allowFontScaling={false}
            style={[
              styles.word,
              { fontSize: size, lineHeight: lh },
              textStyle,
              {
                opacity: rise[i],
                transform: [
                  { translateY: rise[i].interpolate({ inputRange: [0, 1], outputRange: [lh, 0] }) },
                ],
              },
            ]}
          >
            {word}
          </Animated.Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", columnGap: 10 },
  slot: { overflow: "hidden" },
  word: { fontWeight: "800", letterSpacing: -0.8, color: colors.ink },
});
