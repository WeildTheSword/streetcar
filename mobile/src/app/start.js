import { useEffect, useRef, useState } from "react";
import { Animated, Easing, Image, Pressable, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { Redirect, router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Crowd } from "../components/crowd";
import { HeadlineOpening } from "../components/HeadlineOpening";
import { Button, ErrorText } from "../components/ui";
import { useSession } from "../lib/session";
import { DEMO, DEMO_PASSWORD, useSignInActions } from "../lib/useSignInActions";
import { colors } from "../theme";

/* The welcome, where a signed-out person lands.

   The entrance: HeadlineOpening has the screen to itself and plays the
   line in the middle of it (YOUR CAREER STARTS, turned over to TODAY.,
   which echoes). Once it has finished it rises towards the top, fading,
   as the welcome comes in: the Streetcar name and the line at the top,
   the crowd walking up from below, and the two ways on at the bottom.
   Nothing is there to see, touch or hear before that. */
const ENTER_MS = 750;
/* where the crowd stands, pt from its resting place, as it comes in */
const CROWD_FROM = 220;
/* the brand's ease-out */
const EASE_OUT = Easing.bezier(0.16, 1, 0.3, 1);

/** The welcome: "Get started" to make an account, or log in. */
export default function Start() {
  const { session } = useSession();
  const { error, busy, withPassword } = useSignInActions();
  const { height: screenHeight } = useWindowDimensions();
  /* 0 while the opening plays, 1 once the welcome is in */
  const [reveal] = useState(() => new Animated.Value(0));
  /* the welcome takes touches and is read aloud only once it can be seen */
  const [revealed, setRevealed] = useState(false);
  /* the crowd is not there at all until the opening has finished */
  const [crowdIn, setCrowdIn] = useState(false);
  /* the opening is taken away once the welcome is in */
  const [openingGone, setOpeningGone] = useState(false);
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
          style={[styles.crowd, { opacity: crowdShow, transform: [{ translateY: crowdMove }] }]}
        >
          <Crowd count={11} height={260} style={{ flex: 1 }} />
        </Animated.View>
      )}

      <Animated.View {...hidden} style={[styles.top, { opacity: topShow, transform: [{ translateY: topMove }] }]}>
        <View style={styles.brand}>
          <Image
            source={require("../../assets/streetcar-mark.png")}
            accessibilityIgnoresInvertColors
            resizeMode="contain"
            style={styles.mark}
          />
          <Text style={styles.wordmark} accessibilityLabel="Streetcar">
            STREETCAR
          </Text>
        </View>
        <Text accessibilityRole="header" accessibilityLabel="Your career starts today" style={styles.headline}>
          {"YOUR CAREER\nSTARTS TODAY."}
        </Text>
        <Text style={styles.sub}>See the courses and skills that get you to the job you want.</Text>
      </Animated.View>

      <Animated.View
        {...hidden}
        style={[styles.bottom, { opacity: bottomShow, transform: [{ translateY: bottomMove }] }]}
      >
        <Button title="Get started" onPress={() => router.push("/create-account")} style={styles.big} />
        <Button
          title="I already have an account"
          variant="secondary"
          onPress={() => router.push("/sign-in")}
          style={[styles.big, styles.outline]}
        />
        <ErrorText>{error}</ErrorText>
        <View style={styles.demo}>
          <Text style={styles.demoLabel}>Try a demo:</Text>
          {DEMO.map((account) => (
            <Pressable
              key={account.email}
              disabled={busy}
              accessibilityRole="button"
              accessibilityLabel={account.label}
              hitSlop={8}
              onPress={() => withPassword(account.email, DEMO_PASSWORD)}
            >
              <Text style={styles.demoLink}>{account.label.replace(" demo", "")}</Text>
            </Pressable>
          ))}
        </View>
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
  top: { alignItems: "center", paddingHorizontal: 24, paddingTop: 28 },
  brand: { flexDirection: "row", alignItems: "center", gap: 8 },
  /* the trolley from the brand logo (assets/StreetcarTrolley.png), 480 x 341 */
  mark: { width: 44, height: 31 },
  wordmark: { fontSize: 17, fontWeight: "800", letterSpacing: 2, color: colors.ink },
  headline: {
    marginTop: 48,
    fontSize: 44,
    lineHeight: 46,
    fontWeight: "800",
    letterSpacing: -1,
    textAlign: "center",
    color: colors.ink,
  },
  sub: { marginTop: 14, maxWidth: 300, fontSize: 16, lineHeight: 23, textAlign: "center", color: colors.muted },
  /* above the buttons, and tall enough that the highest-walking head
     still clears the top of the strip */
  crowd: { position: "absolute", left: 0, right: 0, bottom: 170, height: 330 },
  bottom: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 24,
    paddingTop: 16,
    paddingBottom: 40,
    gap: 12,
    backgroundColor: colors.canvas,
  },
  big: { paddingVertical: 17, borderRadius: 14 },
  outline: { backgroundColor: colors.surface, borderWidth: 1.5, borderColor: "#e2e1dc" },
  demo: { flexDirection: "row", justifyContent: "center", gap: 14, paddingTop: 4 },
  demoLabel: { fontSize: 13, color: colors.muted2 },
  demoLink: { fontSize: 13, fontWeight: "600", color: colors.burgundy },
});
