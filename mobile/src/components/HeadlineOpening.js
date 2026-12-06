import { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Animated, Easing, StyleSheet, View } from "react-native";
import { colors } from "../theme";

/* ══ Headline opening ═════════════════════════════════════
   The line the app opens on, played once with the screen to itself:

   1. YOUR, CAREER and STARTS pop in one word at a time, left to right,
      each overshooting a little before it settles.
   2. They turn away over the top, one after another, like the face of
      a drum rolling forward ...
   3. ... and TODAY. turns up into the middle of the screen behind them,
      alone and large, after Skiper UI's TextRoll (skiper58, see
      CREDITS.md).
   4. TODAY. echoes: fainter copies of it swell out from it and fade.

   Then `onDone` says the screen can move on. Under Reduce Motion it is
   called at once. */

/* the whole opening's speed: its timings below are as first designed,
   each multiplied by this (0.7 plays it 30% faster) */
const TEMPO = 0.7;
const t = (ms) => Math.round(ms * TEMPO);
/* when each popped word starts, ms from mount */
const WORDS_AT = [250, 560, 870].map(t);
const POP_MS = t(460);
/* the turn: the words go over the top one after another, and TODAY.
   comes up behind them */
const TURN_AT = t(1750);
const TURN_STAGGER_MS = t(80);
const TURN_OUT_MS = t(420);
const TODAY_AT = t(1980);
const TODAY_MS = t(560);
/* the echo: copies swell out of TODAY. one after another */
const ECHO_AT = t(2480);
const ECHOES = 3;
const ECHO_STAGGER_MS = t(150);
const ECHO_MS = t(900);
/* TODAY. holds the screen alone a moment once the last echo has
   faded, then the screen moves on */
const HOLD_MS = 50;
export const OPENING_MS = ECHO_AT + (ECHOES - 1) * ECHO_STAGGER_MS + ECHO_MS + HOLD_MS;

/* a pop that overshoots and settles */
const POP = Easing.out(Easing.back(2));
/* the drum: words leave gathering speed, TODAY. lands with a little give */
const TURN_OUT = Easing.in(Easing.cubic);
const TURN_IN = Easing.out(Easing.back(1.3));
const ECHO = Easing.out(Easing.cubic);

const WORDS = ["YOUR", "CAREER", "STARTS"];
const LABEL = "Your career starts today";

/* heavy capitals run about 0.62 of their size wide each */
const fit = (width, chars, max) => (width ? Math.min(max, Math.floor(width / (chars * 0.62))) : max);

/** "Your career starts today", opened once, in the middle of the screen. */
export function HeadlineOpening({ onDone, style }) {
  const [words] = useState(() => WORDS.map(() => new Animated.Value(0)));
  /* 0 → 1 as each word turns away */
  const [gone] = useState(() => WORDS.map(() => new Animated.Value(0)));
  const [today] = useState(() => new Animated.Value(0));
  const [echoes] = useState(() => Array.from({ length: ECHOES }, () => new Animated.Value(0)));
  const [width, setWidth] = useState(null);
  /* the latest onDone, so a new function from the parent neither
     restarts the opening nor is missed by it */
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  }, [onDone]);

  /* YOUR CAREER on one line and STARTS under it; TODAY. on its own,
     as large as fits */
  const size = fit(width && width - 48, 11, 46);
  const big = fit(width && width - 48, 6, 84);

  useEffect(() => {
    let alive = true;
    let play;
    let finish;
    AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((still) => {
        if (!alive) return;
        if (still) {
          done.current?.({ still: true });
          return;
        }
        const at = (ms, value, duration, easing) =>
          Animated.sequence([
            Animated.delay(ms),
            Animated.timing(value, { toValue: 1, duration, easing, useNativeDriver: true }),
          ]);
        play = Animated.parallel([
          ...words.map((value, i) => at(WORDS_AT[i], value, POP_MS, POP)),
          ...gone.map((value, i) => at(TURN_AT + i * TURN_STAGGER_MS, value, TURN_OUT_MS, TURN_OUT)),
          at(TODAY_AT, today, TODAY_MS, TURN_IN),
          ...echoes.map((value, i) => at(ECHO_AT + i * ECHO_STAGGER_MS, value, ECHO_MS, ECHO)),
        ]);
        play.start();
        finish = setTimeout(() => done.current?.({ still: false }), OPENING_MS);
      });
    return () => {
      alive = false;
      clearTimeout(finish);
      play?.stop();
    };
  }, [words, gone, today, echoes]);

  const lh = size * 1.05;
  const text = [styles.text, { fontSize: size, lineHeight: lh }];
  const bigText = [styles.text, styles.centred, { fontSize: big, lineHeight: big * 1.05 }];

  /* a word: pops in from small, past full size and back; then turns
     away over the top, tipping back as it goes */
  const word = (i) => (
    <Animated.Text
      key={WORDS[i]}
      testID="headline-word"
      allowFontScaling={false}
      style={[
        text,
        {
          opacity: Animated.multiply(
            words[i].interpolate({ inputRange: [0, 0.25], outputRange: [0, 1], extrapolate: "clamp" }),
            gone[i].interpolate({ inputRange: [0, 0.8, 1], outputRange: [1, 0.2, 0] }),
          ),
          transform: [
            { perspective: 600 },
            { translateX: words[i].interpolate({ inputRange: [0, 1], outputRange: [-size * 0.35, 0] }) },
            { translateY: gone[i].interpolate({ inputRange: [0, 1], outputRange: [0, -lh * 0.9] }) },
            { rotateX: gone[i].interpolate({ inputRange: [0, 1], outputRange: ["0deg", "90deg"] }) },
            { scale: words[i].interpolate({ inputRange: [0, 1], outputRange: [0.35, 1] }) },
          ],
        },
      ]}
    >
      {WORDS[i]}
    </Animated.Text>
  );

  return (
    <View
      testID="headline-opening"
      accessible
      accessibilityRole="header"
      accessibilityLabel={LABEL}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={[styles.stage, style]}
    >
      {/* YOUR CAREER / STARTS, in the middle */}
      <View style={styles.middle} importantForAccessibility="no-hide-descendants">
        <View style={styles.row}>
          {word(0)}
          <View style={{ width: size * 0.3 }} />
          {word(1)}
        </View>
        <View style={styles.row}>{word(2)}</View>
      </View>

      {/* TODAY., in the same middle, with its echoes behind it */}
      <View style={styles.middle} importantForAccessibility="no-hide-descendants">
        <View>
          {echoes.map((echo, i) => (
            <Animated.Text
              key={i}
              testID="headline-echo"
              allowFontScaling={false}
              style={[
                bigText,
                styles.echo,
                {
                  opacity: echo.interpolate({ inputRange: [0, 0.05, 1], outputRange: [0, 0.35 - i * 0.08, 0] }),
                  transform: [{ scale: echo.interpolate({ inputRange: [0, 1], outputRange: [1, 1.5 + i * 0.25] }) }],
                },
              ]}
            >
              TODAY.
            </Animated.Text>
          ))}
          <Animated.Text
            testID="headline-today"
            allowFontScaling={false}
            style={[
              bigText,
              {
                opacity: today.interpolate({ inputRange: [0, 0.3], outputRange: [0, 1], extrapolate: "clamp" }),
                transform: [
                  { perspective: 600 },
                  { translateY: today.interpolate({ inputRange: [0, 1], outputRange: [big * 0.9, 0] }) },
                  { rotateX: today.interpolate({ inputRange: [0, 1], outputRange: ["-90deg", "0deg"] }) },
                ],
              },
            ]}
          >
            TODAY.
          </Animated.Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  stage: { ...StyleSheet.absoluteFill },
  middle: { ...StyleSheet.absoluteFill, alignItems: "center", justifyContent: "center", paddingHorizontal: 24 },
  row: { flexDirection: "row", alignItems: "center" },
  text: { fontWeight: "800", color: colors.ink, includeFontPadding: false },
  centred: { textAlign: "center" },
  echo: { position: "absolute", left: 0, right: 0, top: 0 },
});
