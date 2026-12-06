import { useEffect, useRef, useState } from "react";
import { Redirect, router, useIsFocused } from "expo-router";
import { AccessibilityInfo, Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { WordRise } from "../components/WordRise";
import { SideStreetcar } from "../components/dither/sideScene";
import { useSession } from "../lib/session";
import { colors } from "../theme";

/* ══ Welcome ══════════════════════════════════════════════
   The first screen a signed-out user sees: the whole screen is a
   streetcar printed in black dots on white, rolling in and coming to
   rest. As it stops, "Welcome to Streetcar" rises in under it a word at
   a time. When the car has rolled on out, the app moves on to sign-in
   by itself, where "Your career starts today" takes over; a tap anywhere
   goes there sooner. Under Reduce Motion everything holds still and only
   the tap moves on. */

/* the car comes to rest about 2.4 s into its loop, and is off the right
   of the screen by about 8 s */
const TITLE_AT_MS = 2300;
const ONWARD_AT_MS = 8200;

export default function Welcome() {
  const { session } = useSession();
  /* under sign-in this screen stays mounted: the streetcar rests there */
  const focused = useIsFocused();
  /* null until the system says whether to hold still */
  const [still, setStill] = useState(null);
  /* the screen moves on by itself once at most, so coming back to it
     from sign-in does not send you straight off again */
  const movedOn = useRef(false);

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
    if (still !== false || !focused || session) return undefined;
    const timer = setTimeout(() => {
      if (movedOn.current) return;
      movedOn.current = true;
      router.push("/sign-in");
    }, ONWARD_AT_MS);
    return () => clearTimeout(timer);
  }, [still, focused, session]);

  if (session) return <Redirect href="/" />;

  const onward = () => {
    movedOn.current = true;
    router.push("/sign-in");
  };

  return (
    <View style={styles.page}>
      <SideStreetcar
        style={StyleSheet.absoluteFill}
        capsule={false}
        fit={0.66}
        clear={0.24}
        colorFront="#000000"
        colorBack="#ffffff"
        colorPage="#ffffff"
        paused={!focused}
        label="A streetcar rolling in, printed in dots"
      />
      <SafeAreaView style={styles.fill}>
        <Pressable
          style={styles.press}
          onPress={onward}
          accessibilityRole="button"
          accessibilityLabel="Continue to sign in"
        >
          <View style={styles.words}>
            <WordRise text="Welcome to Streetcar" size={34} delay={still ? 0 : TITLE_AT_MS} />
          </View>
          <Text style={styles.hint}>Tap to continue</Text>
        </Pressable>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: "#ffffff" },
  fill: { flex: 1 },
  press: { flex: 1, paddingHorizontal: 24, paddingBottom: 28, justifyContent: "flex-end" },
  /* below the rails, where the ground has faded to white */
  words: { marginBottom: 56 },
  hint: { fontSize: 13, color: colors.muted2, textAlign: "center", letterSpacing: 0.3 },
});
