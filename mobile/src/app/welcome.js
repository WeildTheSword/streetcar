import { useCallback, useEffect, useRef, useState } from "react";
import { Redirect, router, useIsFocused, useLocalSearchParams } from "expo-router";
import { AccessibilityInfo, Animated, Easing, Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { WordRise } from "../components/WordRise";
import { PEOPLE, PICTURE_H, PICTURE_W } from "../components/crowd/people";
import { CHASE, ChaseStreetcar, chaseProject } from "../components/dither/chaseScene";
import { DRAWN, DrawnStreetcar, drawnDoor } from "../components/drawn/DrawnStreetcar";
import { ST_CHARLES, StCharlesStreetcar } from "../components/stcharles/StCharlesStreetcar";
import { useSession } from "../lib/session";
import { colors } from "../theme";

/* ══ Welcome ══════════════════════════════════════════════
   The first screen a signed-out user sees, a short story in two styles.
   The whole screen is a streetcar printed in black dots on white: a
   camera finds it from a bird's eye, dives in as it races down its line,
   and settles as the car brakes and stops at a stop. "Welcome to
   Streetcar" rises in a word at a time on the way. When the rear door
   opens, a passenger steps off, drawn like the people on sign-in rather
   than in dots, and walks toward you as the dotted picture fades away
   behind them; then the app moves on to sign-in, where "Your career
   starts today" takes over and the crowd walks by. A tap anywhere goes
   there sooner. Under Reduce Motion the picture holds still and only the
   tap moves on.

   The timeline counts from when the dotted picture first shows (Dither's
   onStart), so the passenger meets the door even if the phone took a
   moment to start drawing.

   There is a second look, /welcome?look=drawn: the same story with the
   streetcar inked like the people themselves (DrawnStreetcar), so
   nothing changes style when the passenger steps off.

   The default since SCRUM-140 is the St. Charles look: a Perley Thomas
   car coming up the avenue under the oaks, sketched in pencil, that
   washes into watercolour at its car stop, with no passenger; then sign-in, in about four
   seconds. The two older looks stay at ?look=dots and ?look=drawn. */

const STEP_OFF_MS = 1700;
const FADE_MS = 1000;
const EASE = Easing.bezier(0.16, 1, 0.3, 1);

/* the passenger: one of the crowd's people, smiling, facing right */
const PASSENGER = PEOPLE[20].picture;
/* the pictures are head to waist, 240 by 324 */
const PEEP_ASPECT = PICTURE_W / PICTURE_H;
/* in the doorway: the waist a metre above the car floor, one metre tall */
const DOOR_Z = (CHASE.door.z0 + CHASE.door.z1) / 2;
const IN_DOOR = [1.32, CHASE.door.y0 + 0.95, DOOR_Z];
const IN_DOOR_HEIGHT = 1.0;

/* the two looks: each one's picture, its timeline (ms from its start)
   and where its door is on the screen once the car has stopped */
const LOOKS = {
  stcharles: {
    Picture: StCharlesStreetcar,
    label: "A St. Charles streetcar coming up the avenue under the oaks, sketched in pencil, washed with watercolour at its stop",
    ...ST_CHARLES,
    door: null,
    /* the whole screen is the picture: no title, no hint (a tap still
       goes on) */
    words: false,
  },
  dots: {
    Picture: DottedPicture,
    label: "A streetcar racing down its tracks and stopping, printed in dots",
    titleAt: 2600,
    /* the door opens a moment after the car stops */
    stepOffAt: (CHASE.stop + 0.45) * 1000,
    fadeAt: (CHASE.stop + 0.9) * 1000,
    onwardAt: (CHASE.stop + 2.3) * 1000,
    door: (box) => {
      const d = chaseProject(IN_DOOR, CHASE.stop, box.w, box.h);
      return { x: d.x, y: d.y, h: IN_DOOR_HEIGHT * d.scale };
    },
  },
  drawn: {
    Picture: DrawnStreetcar,
    label: "A streetcar drawn in ink racing down its tracks and stopping",
    ...DRAWN,
    door: drawnDoor,
  },
};

function DottedPicture({ paused, onStart, label }) {
  return (
    <ChaseStreetcar
      style={StyleSheet.absoluteFill}
      capsule={false}
      clear={0.24}
      colorFront="#000000"
      colorBack="#ffffff"
      colorPage="#ffffff"
      paused={paused}
      onStart={onStart}
      label={label}
    />
  );
}

export default function Welcome() {
  const { session } = useSession();
  const { look: lookKey } = useLocalSearchParams();
  const look = LOOKS[lookKey] ?? LOOKS.stcharles;
  /* under sign-in this screen stays mounted: the streetcar rests there */
  const focused = useIsFocused();
  /* null until the system says whether to hold still */
  const [still, setStill] = useState(null);
  /* when the dotted picture first showed, or null before it has */
  const [startedAt, setStartedAt] = useState(null);
  const [box, setBox] = useState(null);
  const [fade] = useState(() => new Animated.Value(1));
  const [walk] = useState(() => new Animated.Value(0));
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

  /* the picture's clock starts again each time the screen comes back into
     focus; only the first start begins the story */
  const onStart = useCallback(() => setStartedAt((was) => was ?? Date.now()), []);

  /* the story after the car stops: the passenger, the fade, sign-in */
  useEffect(() => {
    if (startedAt === null || still !== false || !focused || session || movedOn.current) {
      return undefined;
    }
    const since = Date.now() - startedAt;
    const at = (ms) => Math.max(ms - since, 0);
    const timers = [];
    /* the passenger and the fade, for the looks that have them */
    if (look.door) {
      timers.push(
        setTimeout(() => {
          Animated.timing(walk, {
            toValue: 1,
            duration: STEP_OFF_MS,
            easing: Easing.inOut(Easing.cubic),
            useNativeDriver: true,
          }).start();
        }, at(look.stepOffAt)),
        setTimeout(() => {
          Animated.timing(fade, { toValue: 0, duration: FADE_MS, easing: EASE, useNativeDriver: true }).start();
        }, at(look.fadeAt)),
      );
    }
    timers.push(
      setTimeout(() => {
        if (movedOn.current) return;
        movedOn.current = true;
        router.push("/sign-in");
      }, at(look.onwardAt)),
    );
    return () => timers.forEach(clearTimeout);
  }, [startedAt, still, focused, session, walk, fade, look]);

  /* back from sign-in: the picture again, without the passenger */
  useEffect(() => {
    if (focused && movedOn.current) {
      walk.stopAnimation();
      fade.stopAnimation();
      walk.setValue(0);
      fade.setValue(1);
    }
  }, [focused, walk, fade]);

  if (session) return <Redirect href="/" />;

  const onward = () => {
    movedOn.current = true;
    router.push("/sign-in");
  };

  return (
    <View
      style={styles.page}
      onLayout={(e) => setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
    >
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: fade }]}>
        <look.Picture box={box} still={still} paused={!focused} onStart={onStart} label={look.label} />
      </Animated.View>
      {box && still === false && look.door && <Passenger door={look.door(box)} box={box} walk={walk} />}
      <SafeAreaView style={styles.fill}>
        <Pressable
          style={styles.press}
          onPress={onward}
          accessibilityRole="button"
          accessibilityLabel="Continue to sign in"
        >
          {/* the words leave with the dotted picture, as the passenger comes */}
          {look.words !== false && (
          <Animated.View style={{ opacity: fade }}>
            <View style={styles.words}>
              {(still || startedAt !== null) && (
                <WordRise text="Welcome to Streetcar" size={34} delay={still ? 0 : look.titleAt} />
              )}
            </View>
            <Text style={styles.hint}>Tap to continue</Text>
          </Animated.View>
          )}
        </Pressable>
      </SafeAreaView>
    </View>
  );
}

/* The passenger, from the doorway (`door`: where the scene's camera sees
   the passenger's waist, and how tall they are, once the car has
   stopped) to large in the lower right, as if walking toward you; the
   bottom of the picture runs off the screen. */
function Passenger({ door, box, walk }) {
  const startH = door.h;
  const endH = box.h * 0.62;
  const endW = endH * PEEP_ASPECT;
  /* the end: a little right of centre, its bottom a tenth below the screen */
  const endCx = box.w * 0.6;
  const endCy = box.h * 1.1 - endH / 2;
  /* the start, as a centre: the waist point is the picture's bottom */
  const startCx = door.x;
  const startCy = door.y - startH / 2;
  const rest = (a, b) => walk.interpolate({ inputRange: [0, 1], outputRange: [a, b] });
  return (
    <Animated.Image
      source={PASSENGER}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        styles.passenger,
        {
          left: endCx - endW / 2,
          top: endCy - endH / 2,
          width: endW,
          height: endH,
          opacity: walk.interpolate({ inputRange: [0, 0.12, 1], outputRange: [0, 1, 1] }),
          transform: [
            { translateX: rest(startCx - endCx, 0) },
            { translateY: rest(startCy - endCy, 0) },
            /* a step's bob on the way */
            {
              translateY: walk.interpolate({
                inputRange: [0, 0.25, 0.5, 0.75, 1],
                outputRange: [0, -6, 0, -6, 0],
              }),
            },
            { scale: rest(startH / endH, 1) },
          ],
        },
      ]}
    />
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: "#ffffff" },
  fill: { flex: 1 },
  press: { flex: 1, paddingHorizontal: 24, paddingBottom: 28, justifyContent: "flex-end" },
  /* below the rails, where the ground has faded to white */
  words: { marginBottom: 56, minHeight: 40 },
  hint: { fontSize: 13, color: colors.muted2, textAlign: "center", letterSpacing: 0.3 },
  passenger: { position: "absolute" },
});
