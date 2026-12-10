import { useEffect, useRef, useState } from "react";
import { Animated, Easing, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { Redirect, router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { StoppingLine } from "../components/crowd/StoppingLine";
import { HeadlineOpening } from "../components/HeadlineOpening";
import { Shine } from "../components/Shine";
import { Button } from "../components/ui";
import { useSession } from "../lib/session";
import { colors } from "../theme";

/* The welcome, where a signed-out person lands.

   The entrance: HeadlineOpening has the screen to itself and plays the
   line in the middle of it (YOUR CAREER STARTS, turned over to TODAY.,
   which echoes). When it has finished it rises away, and the welcome
   plays out on one clock, `clock`, in ms from then:
     - STREETCAR fades in over a line of people already walking by,
       rising into place;
     - as they reach it, the streetcar drops from above the screen onto
       the word, which is squashed flat, dust kicking out either side,
       and springs back up
       as the streetcar itself, the letters white down its side, the
       last six people stopping dead in front of it as it lands and
       taking on their colours, and at that same instant FIND YOUR PATH
       slams in at the top from the left, TO THE RIGHT JOB. from the
       right;
     - and the two ways on surge up from the bottom, the line under them.
   Nothing is there to see, touch or hear before that. Under Reduce
   Motion it goes straight to how it ends. */
/* the welcome's beats, ms after the opening has finished */
/* TODAY. rising and fading away, quickly */
const OPENING_OUT = [0, 200];
const BRAND_IN = [350, 1050];
/* the drop: falling, gathering speed; the landing squashes the word */
const FALL = [490, 1050];
/* the headline's two lines, each from its own side, quick, landing with the car */
const HEAD_IN = [FALL[1] - 260, FALL[1]];
const SMUSH = [1050, 1270];
const PUFF = [1070, 1520];
/* the spring back up as the streetcar: over-tall, under, over, settled */
const SPRING_AT = [1170, 1440, 1640, 1820, 2070];
/* the two ways on surge up with the car, in place as it lands */
const BOTTOM_IN = [FALL[1] - 180, FALL[1] + 120];
/* the crowd is already walking when it comes in: its walk is read from
   this long before the clock starts */
const WALKING_SINCE = -2000;
export const ENTER_MS = Math.max(BOTTOM_IN[1], SPRING_AT[SPRING_AT.length - 1]);
/* where the crowd stands, pt from its resting place, as it comes in */
const CROWD_FROM = 40;
/* the crowd's strip, the people standing in it */
const CROWD_H = 160;
/* the brand's ease-out, and falling */
const EASE_OUT = Easing.bezier(0.16, 1, 0.3, 1);
const GRAVITY = Easing.bezier(0.55, 0, 1, 0.45);
/* the streetcar with its name down the side (assets/streetcar-wordcar.png,
   425 x 107, its speed lines running off the right of the screen), and
   the height of the word it springs up from */
const CAR_W = 425;
const CAR_H = 107;
const WORD_H = 50;

/** The welcome: "Get started" to make an account, or log in. */
export default function Start() {
  const { session } = useSession();
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();
  /* ms into the welcome's entrance; the end of it once it is in */
  const [clock] = useState(() => new Animated.Value(0));
  /* the welcome takes touches and is read aloud only once it can be seen */
  const [revealed, setRevealed] = useState(false);
  /* the crowd is not there at all until the opening has finished */
  const [crowdIn, setCrowdIn] = useState(false);
  /* the opening is taken away once it has risen away */
  const [openingGone, setOpeningGone] = useState(false);
  /* the buttons' panel's height, the crowd standing right on top of it:
     its designed height until it is measured */
  const [panelH, setPanelH] = useState(174);
  /* the entrance under way, and its timers, to stop them all if the
     screen goes before they finish */
  const entering = useRef(null);

  useEffect(
    () => () => {
      clearTimeout(entering.current?.shown);
      clearTimeout(entering.current?.over);
      entering.current?.enter.stop();
    },
    [],
  );

  /* the opening has finished: play the welcome in, or under Reduce
     Motion show how it ends at once */
  function enter({ still }) {
    setCrowdIn(true);
    if (still) {
      clock.setValue(ENTER_MS);
      setRevealed(true);
      setOpeningGone(true);
      return;
    }
    const shown = setTimeout(() => setRevealed(true), BOTTOM_IN[0]);
    const over = setTimeout(() => setOpeningGone(true), OPENING_OUT[1]);
    const anim = Animated.timing(clock, { toValue: ENTER_MS, duration: ENTER_MS, easing: Easing.linear, useNativeDriver: true });
    entering.current = { shown, over, enter: anim };
    anim.start();
  }

  if (session) return <Redirect href="/" />;

  /* each beat's own stretch of the clock, eased, held at both ends */
  const beat = ([from, to], outputRange, easing = EASE_OUT) =>
    clock.interpolate({ inputRange: [from, to], outputRange, easing, extrapolate: "clamp" });
  const openingShow = beat(OPENING_OUT, [1, 0]);
  const openingRise = beat(OPENING_OUT, [0, -screenHeight * 0.3]);
  /* the drop */
  const fall = beat(FALL, [-screenHeight, 0], GRAVITY);
  const fallShow = clock.interpolate({ inputRange: [FALL[0], FALL[1] - 1, FALL[1] + 40], outputRange: [1, 1, 0], extrapolate: "clamp" });
  /* the word squashed from its foot: as it shrinks, it is moved down by half
     what it lost, so its bottom stays on the line */
  const smushAt = [SMUSH[0], SMUSH[0] + 120, SMUSH[1]];
  const wordSX = clock.interpolate({ inputRange: smushAt, outputRange: [1, 1.16, 1.2], extrapolate: "clamp" });
  const wordSY = clock.interpolate({ inputRange: smushAt, outputRange: [1, 0.22, 0.16], extrapolate: "clamp" });
  const wordDrop = clock.interpolate({ inputRange: smushAt, outputRange: [0, 0.39 * WORD_H, 0.42 * WORD_H], extrapolate: "clamp" });
  const wordGone = clock.interpolate({ inputRange: smushAt, outputRange: [1, 1, 0], extrapolate: "clamp" });
  const puffShow = beat(PUFF, [1, 0]);
  const puffOut = beat(PUFF, [0, 26]);
  const puffOn = clock.interpolate({ inputRange: [PUFF[0] - 1, PUFF[0]], outputRange: [0, 1], extrapolate: "clamp" });
  /* the spring, from near the car's foot */
  const carSX = clock.interpolate({ inputRange: SPRING_AT, outputRange: [1.18, 0.93, 1.04, 0.99, 1], extrapolate: "clamp" });
  const carSY = clock.interpolate({ inputRange: SPRING_AT, outputRange: [0.2, 1.12, 0.95, 1.02, 1], extrapolate: "clamp" });
  const carLift = Animated.multiply(Animated.add(1, Animated.multiply(carSY, -1)), CAR_H * 0.42);
  const carShow = clock.interpolate({ inputRange: [SPRING_AT[0] - 1, SPRING_AT[0]], outputRange: [0, 1], extrapolate: "clamp" });
  const headShow = beat(HEAD_IN, [0, 1], Easing.linear);
  const headFromLeft = beat(HEAD_IN, [-screenWidth, 0], Easing.out(Easing.quad));
  const headFromRight = beat(HEAD_IN, [screenWidth, 0], Easing.out(Easing.quad));
  /* one size for both lines, sized to the width inside the 24 pt sides: 36 pt on a 390 pt screen,
     where 39 cut TO THE RIGHT JOB. short, and smaller on a narrower one */
  const headSize = Math.min(36, (36 * screenWidth) / 390);
  /* the name with the people, then the two ways on */
  const brandShow = beat(BRAND_IN, [0, 1]);
  const crowdMove = beat(BRAND_IN, [CROWD_FROM, 0]);
  const bottomShow = clock.interpolate({ inputRange: [BOTTOM_IN[0], BOTTOM_IN[0] + 100], outputRange: [0, 1], extrapolate: "clamp" });
  const bottomMove = beat(BOTTOM_IN, [80, 0], Easing.out(Easing.back(1.4)));
  const hidden = {
    accessibilityElementsHidden: !revealed,
    importantForAccessibility: revealed ? "auto" : "no-hide-descendants",
    pointerEvents: revealed ? "box-none" : "none",
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.canvas }}>
      {/* the headline */}
      <Animated.View {...hidden} style={[styles.top, StyleSheet.absoluteFill]}>
        <View accessible accessibilityRole="header" accessibilityLabel="Find your path to the right job" style={styles.headBlock}>
          <Animated.Text
            numberOfLines={1}
            style={[styles.headline, { fontSize: headSize, lineHeight: headSize + 2, opacity: headShow, transform: [{ translateX: headFromLeft }] }]}
          >
            FIND YOUR PATH
          </Animated.Text>
          <Animated.Text
            numberOfLines={1}
            style={[styles.headline, { fontSize: headSize, lineHeight: headSize + 2, opacity: headShow, transform: [{ translateX: headFromRight }] }]}
          >
            {"TO THE "}
            <Text style={styles.underline}>RIGHT</Text>
            {" JOB."}
          </Animated.Text>
        </View>
      </Animated.View>

      {/* the name over the crowd's heads: first the word, then the
          streetcar that lands on it and springs up from it */}
      <Animated.View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        pointerEvents="none"
        style={[styles.nameRow, { bottom: panelH + CROWD_H - 24, opacity: brandShow, transform: [{ translateY: crowdMove }] }]}
      >
        <Animated.Text
          adjustsFontSizeToFit
          numberOfLines={1}
          style={[
            styles.wordmark,
            { opacity: wordGone, transform: [{ translateY: wordDrop }, { scaleX: wordSX }, { scaleY: wordSY }] },
          ]}
        >
          STREETCAR
        </Animated.Text>
        {[-1, 1].map((side) =>
          [0, 1].map((k) => (
            <Animated.View
              key={`${side}${k}`}
              style={[
                styles.puff,
                {
                  [side < 0 ? "left" : "right"]: 14 + k * 10,
                  top: WORD_H - 8 - k * 14,
                  opacity: Animated.multiply(puffShow, puffOn),
                  transform: [
                    { translateX: Animated.multiply(puffOut, side) },
                    { rotate: `${side * (k ? 8 : -25)}deg` },
                  ],
                },
              ]}
            />
          )),
        )}
      </Animated.View>
      <Animated.Image
        source={require("../../assets/streetcar-wordcar.png")}
        accessible
        accessibilityRole="image"
        accessibilityLabel="Streetcar"
        accessibilityIgnoresInvertColors
        resizeMode="contain"
        style={[
          styles.wordcar,
          {
            bottom: panelH + CROWD_H - 71,
            left: (screenWidth - 390) / 2 + 10,
            opacity: carShow,
            transform: [{ translateY: carLift }, { scaleX: carSX }, { scaleY: carSY }],
          },
        ]}
      />
      {/* the streetcar falling */}
      <Animated.Image
        source={require("../../assets/streetcar-logo.png")}
        accessibilityIgnoresInvertColors
        resizeMode="contain"
        pointerEvents="none"
        style={[styles.falling, { bottom: panelH + CROWD_H - 24 + WORD_H - 6, opacity: fallShow, transform: [{ translateY: fall }] }]}
      />

      {/* the crowd, walking by above the two buttons */}
      {crowdIn && (
        <Animated.View
          pointerEvents="none"
          style={[styles.crowd, { bottom: panelH, opacity: brandShow, transform: [{ translateY: crowdMove }] }]}
        >
          <StoppingLine clock={clock} walkFrom={WALKING_SINCE} stopAt={FALL[1]} height={170} screenWidth={screenWidth} style={{ flex: 1 }} />
        </Animated.View>
      )}

      <Animated.View
        {...hidden}
        onLayout={(e) => setPanelH(e.nativeEvent.layout.height)}
        style={[styles.bottom, { opacity: bottomShow, transform: [{ translateY: bottomMove }] }]}
      >
        {/* the way in for someone new, catching the light every so often */}
        <Shine loop loopDelay={500} style={styles.shine}>
          <Button title="Get started" onPress={() => router.push("/create-account")} style={styles.big} />
        </Shine>
        <Button
          title="I already have an account"
          variant="secondary"
          onPress={() => router.push("/sign-in")}
          style={[styles.big, styles.outline]}
        />
        {/* what Streetcar is, under the two ways on */}
        <Text style={styles.sub}>Courses, skills and advisors for Tulane students, in one place.</Text>
      </Animated.View>

      {/* over everything until the welcome is in: the opening */}
      {!openingGone && (
        <Animated.View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, { opacity: openingShow, transform: [{ translateY: openingRise }] }]}
        >
          <HeadlineOpening onDone={enter} />
        </Animated.View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  top: { alignItems: "center", paddingHorizontal: 24, paddingTop: 24 + 59 },
  /* the streetcar that falls: the logo, a St. Charles car in three-quarter view, drawn for this app
     as one solid shape leaning forward, speed lines behind it
     (assets/streetcar-logo.png, 130 x 44), padded on the left so the
     car, not the speed lines, sits in the middle of the screen */
  falling: { position: "absolute", alignSelf: "center", width: 150, height: 51 },
  /* the streetcar with its name, its lower half behind the crowd */
  wordcar: { position: "absolute", width: CAR_W, height: CAR_H },
  puff: { position: "absolute", width: 20, height: 3, borderRadius: 2, backgroundColor: colors.ink },
  /* nearly the screen's width; the spacing iOS adds after the last letter
     is made up on the left, so the word sits in the middle */
  nameRow: { position: "absolute", left: 0, right: 0, alignItems: "center", paddingHorizontal: 20 },
  wordmark: { fontSize: 46, lineHeight: 50, fontWeight: "800", letterSpacing: 9, paddingLeft: 9, color: colors.ink },
  /* two lines, left-aligned, as laid out in the spacing playground; the
     size is set in the render, smaller on a narrow phone rather than wrap */
  headBlock: { alignSelf: "stretch", marginTop: 74 },
  headline: {
    fontWeight: "800",
    letterSpacing: -1,
    textAlign: "left",
    color: colors.ink,
  },
  underline: { textDecorationLine: "underline" },
  sub: { maxWidth: 300, fontSize: 16, lineHeight: 23, color: colors.muted },
  /* people side by side, the bottoms of their pictures standing right on
     the buttons' panel (bottom is set to its height), well clear of the
     line above; a little taller than the walkers, for the bob of a step */
  crowd: { position: "absolute", left: 0, right: 0, height: CROWD_H },
  bottom: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 24,
    paddingTop: 16,
    paddingBottom: 28,
    gap: 12,
    backgroundColor: colors.canvas,
  },
  big: { paddingVertical: 17, borderRadius: 14 },
  shine: { borderRadius: 14 },
  outline: { backgroundColor: colors.surface, borderWidth: 1.5, borderColor: "#e2e1dc" },
});
