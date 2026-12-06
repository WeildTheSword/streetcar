import { useEffect, useRef, useState } from "react";
import { Animated, Easing, Image, StyleSheet, Text, useWindowDimensions } from "react-native";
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
   which echoes). Once it has finished it rises towards the top, fading,
   as the welcome comes in: the Streetcar name and its own headline at
   the top (FIND YOUR PATH TO THE RIGHT JOB., so the line is not said twice),
   the crowd walking up from below, and the two ways on at the bottom.
   Nothing is there to see, touch or hear before that. */
const ENTER_MS = 750;
/* where the crowd stands, pt from its resting place, as it comes in */
const CROWD_FROM = 160;
/* the crowd's strip, the people standing in it */
const CROWD_H = 160;
/* the brand's ease-out */
const EASE_OUT = Easing.bezier(0.16, 1, 0.3, 1);

/** The welcome: "Get started" to make an account, or log in. */
export default function Start() {
  const { session } = useSession();
  const { height: screenHeight } = useWindowDimensions();
  /* 0 while the opening plays, 1 once the welcome is in */
  const [reveal] = useState(() => new Animated.Value(0));
  /* the welcome takes touches and is read aloud only once it can be seen */
  const [revealed, setRevealed] = useState(false);
  /* the crowd is not there at all until the opening has finished */
  const [crowdIn, setCrowdIn] = useState(false);
  /* the opening is taken away once the welcome is in */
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

  /* the opening has finished: bring the welcome in, at once under
     Reduce Motion */
  function enter({ still }) {
    setCrowdIn(true);
    if (still) {
      reveal.setValue(1);
      setRevealed(true);
      setOpeningGone(true);
      return;
    }
    const shown = setTimeout(() => setRevealed(true), ENTER_MS * 0.4);
    const over = setTimeout(() => setOpeningGone(true), ENTER_MS);
    const anim = Animated.timing(reveal, { toValue: 1, duration: ENTER_MS, easing: EASE_OUT, useNativeDriver: true });
    entering.current = { shown, over, enter: anim };
    anim.start();
  }

  if (session) return <Redirect href="/" />;

  /* the opening rises from the middle towards the top, fading, as the
     welcome's own line comes into its place there */
  const openingShow = reveal.interpolate({ inputRange: [0, 0.6], outputRange: [1, 0], extrapolate: "clamp" });
  const openingRise = reveal.interpolate({ inputRange: [0, 1], outputRange: [0, -screenHeight * 0.3] });
  const topShow = reveal.interpolate({ inputRange: [0, 0.25, 0.8], outputRange: [0, 0, 1] });
  const topMove = reveal.interpolate({ inputRange: [0, 1], outputRange: [-18, 0] });
  const bottomShow = reveal.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0, 0, 1] });
  const bottomMove = reveal.interpolate({ inputRange: [0, 1], outputRange: [40, 0] });
  const crowdShow = reveal.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, 1, 1] });
  const crowdMove = reveal.interpolate({ inputRange: [0, 1], outputRange: [CROWD_FROM, 0] });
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
          style={[styles.crowd, { bottom: panelH, opacity: crowdShow, transform: [{ translateY: crowdMove }] }]}
        >
          <Crowd count={7} height={170} line style={{ flex: 1 }} />
        </Animated.View>
      )}

      <Animated.View {...hidden} style={[styles.top, { opacity: topShow, transform: [{ translateY: topMove }] }]}>
        <Image
          source={require("../../assets/streetcar-logo.png")}
          accessibilityIgnoresInvertColors
          resizeMode="contain"
          style={styles.logo}
        />
        <Text
          accessibilityRole="header"
          accessibilityLabel="Find your path to the right job"
          adjustsFontSizeToFit
          numberOfLines={2}
          style={styles.headline}
        >
          {"FIND YOUR PATH\nTO THE "}
          <Text style={styles.underline}>RIGHT</Text>
          {" JOB."}
        </Text>
      </Animated.View>

      {/* the name, standing just over the crowd's heads */}
      <Animated.View
        {...hidden}
        style={[styles.nameRow, { bottom: panelH + CROWD_H - 24, opacity: bottomShow, transform: [{ translateY: bottomMove }] }]}
      >
        <Text style={styles.wordmark} accessibilityLabel="Streetcar" adjustsFontSizeToFit numberOfLines={1}>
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
  top: { alignItems: "center", paddingHorizontal: 24, paddingTop: 24 },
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
