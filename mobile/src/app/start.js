import { useEffect, useRef, useState } from "react";
import { Animated, Easing, StyleSheet, Text, useWindowDimensions } from "react-native";
import { Redirect, router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Crowd } from "../components/crowd";
import { HeadlineOpening } from "../components/HeadlineOpening";
import { Button } from "../components/ui";
import { useSession } from "../lib/session";
import { colors } from "../theme";

/* The welcome, where a signed-out person lands.

   The entrance: HeadlineOpening has the screen to itself and plays the
   line in the middle of it (YOUR CAREER STARTS, turned over to TODAY.,
   which echoes). When it has finished it rises away, and the welcome
   plays out on one clock, `clock`, in ms from then:
     - FIND YOUR PATH TO THE RIGHT JOB. comes in quickly and goes again;
     - the streetcar zooms in, holds, and drives off to the left;
     - STREETCAR fades in with the people, and stays;
     - then the two ways on and the line under them, which stay.
   Nothing is there to see, touch or hear before that. Under Reduce
   Motion it goes straight to how it ends. */
/* the welcome's beats, ms after the opening has finished */
const OPENING_OUT = [0, 400];
const HEAD_IN = [250, 520];
const HEAD_OUT = [1350, 1600];
const CAR_IN = [1500, 2150];
const CAR_OUT = [2750, 3350];
const BRAND_IN = [3050, 3750];
const BOTTOM_IN = [3350, 3900];
export const ENTER_MS = BOTTOM_IN[1];
/* where the crowd stands, pt from its resting place, as it comes in */
const CROWD_FROM = 40;
/* the crowd's strip, the people standing in it */
const CROWD_H = 160;
/* the brand's ease-out, an overshoot for the zoom, and a pull away */
const EASE_OUT = Easing.bezier(0.16, 1, 0.3, 1);
const ZOOM = Easing.out(Easing.back(1.4));
const AWAY = Easing.in(Easing.cubic);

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
  /* the headline: in, a moment, out */
  const headShow = clock.interpolate({
    inputRange: [HEAD_IN[0], HEAD_IN[1], HEAD_OUT[0], HEAD_OUT[1]],
    outputRange: [0, 1, 1, 0],
    extrapolate: "clamp",
  });
  const headMove = clock.interpolate({
    inputRange: [HEAD_IN[0], HEAD_IN[1], HEAD_OUT[0], HEAD_OUT[1]],
    outputRange: [16, 0, 0, -16],
    extrapolate: "clamp",
  });
  /* the streetcar: zooms in from small, then drives off to the left,
     the way it faces */
  const carShow = clock.interpolate({
    inputRange: [CAR_IN[0], CAR_IN[0] + 200, CAR_OUT[1] - 1, CAR_OUT[1]],
    outputRange: [0, 1, 1, 0],
    extrapolate: "clamp",
  });
  const carScale = beat(CAR_IN, [0.15, 1], ZOOM);
  const carDrive = beat(CAR_OUT, [0, -(screenWidth + 160)], AWAY);
  /* the name with the people, then the two ways on */
  const brandShow = beat(BRAND_IN, [0, 1]);
  const crowdMove = beat(BRAND_IN, [CROWD_FROM, 0]);
  const bottomShow = beat(BOTTOM_IN, [0, 1]);
  const bottomMove = beat(BOTTOM_IN, [30, 0]);
  const hidden = {
    accessibilityElementsHidden: !revealed,
    importantForAccessibility: revealed ? "auto" : "no-hide-descendants",
    pointerEvents: revealed ? "box-none" : "none",
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.canvas }}>
      {/* the crowd, walking by above the two buttons */}
      {crowdIn && (
        <Animated.View
          pointerEvents="none"
          style={[styles.crowd, { bottom: panelH, opacity: brandShow, transform: [{ translateY: crowdMove }] }]}
        >
          <Crowd count={7} height={170} line style={{ flex: 1 }} />
        </Animated.View>
      )}

      {/* the entrance's two passing beats, the headline and the streetcar,
          neither of them left on the screen, so neither is read aloud */}
      <Animated.View
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={[styles.top, StyleSheet.absoluteFill]}
      >
        <Animated.Image
          source={require("../../assets/streetcar-logo.png")}
          accessibilityIgnoresInvertColors
          resizeMode="contain"
          style={[styles.logo, { opacity: carShow, transform: [{ translateX: carDrive }, { scale: carScale }] }]}
        />
        <Animated.Text
          adjustsFontSizeToFit
          numberOfLines={2}
          style={[styles.headline, { opacity: headShow, transform: [{ translateY: headMove }] }]}
        >
          {"FIND YOUR PATH\nTO THE "}
          <Text style={styles.underline}>RIGHT</Text>
          {" JOB."}
        </Animated.Text>
      </Animated.View>

      {/* the name, standing just over the crowd's heads, with them */}
      <Animated.View
        {...hidden}
        style={[styles.nameRow, { bottom: panelH + CROWD_H - 24, opacity: brandShow, transform: [{ translateY: crowdMove }] }]}
      >
        <Text
          style={styles.wordmark}
          accessibilityRole="header"
          accessibilityLabel="Streetcar. Find your path to the right job."
          adjustsFontSizeToFit
          numberOfLines={1}
        >
          STREETCAR
        </Text>
      </Animated.View>

      <Animated.View
        {...hidden}
        onLayout={(e) => setPanelH(e.nativeEvent.layout.height)}
        style={[styles.bottom, { opacity: bottomShow, transform: [{ translateY: bottomMove }] }]}
      >
        <Button title="Get started" onPress={() => router.push("/create-account")} style={styles.big} />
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
  /* the logo: a St. Charles car in three-quarter view, drawn for this app
     as one solid shape leaning forward, speed lines behind it
     (assets/streetcar-logo.png, 456 x 154), padded on the left so the
     car, not the speed lines, sits in the middle of the screen; wider
     than the screen, so the speed lines run off its right edge */
  logo: { width: 456, height: 154, marginHorizontal: -57 },
  /* nearly the screen's width; the spacing iOS adds after the last letter
     is made up on the left, so the word sits in the middle */
  nameRow: { position: "absolute", left: 0, right: 0, alignItems: "center", paddingHorizontal: 20 },
  wordmark: { fontSize: 46, lineHeight: 50, fontWeight: "800", letterSpacing: 9, paddingLeft: 9, color: colors.ink },
  /* left-aligned under the centred logo, as laid out in the spacing
     playground; shrinks a little on a narrow phone rather than wrap */
  headline: {
    alignSelf: "stretch",
    marginTop: 34,
    fontSize: 39,
    lineHeight: 41,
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
  outline: { backgroundColor: colors.surface, borderWidth: 1.5, borderColor: "#e2e1dc" },
});
