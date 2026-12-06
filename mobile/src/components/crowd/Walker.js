import { useEffect, useMemo, useState } from "react";
import { Animated, Easing, Image, StyleSheet, View } from "react-native";
import { turnToWalk } from "./cast";
import { FIGURE_H, figureOf } from "./legs";
import { PICTURE_H, PICTURE_W } from "./people";
import { BOB, crossSeconds, strideCurves, strideSeconds } from "./walkCycle";
import { Panel, WalkingLegs } from "./WalkingLegs";

/* how far past either edge a walk starts and ends, as a share of the
   picture's width, so a foot reaching out ahead is off the screen too */
const OFFSTAGE = 0.3;

/* ══ Walker ═══════════════════════════════════════════════
   One person crossing the stage, head to shoe, the picture `height`
   points tall, standing on the bottom of a box that starts at `top`.
   The outer view carries them across; the middle one turns them to face
   the way they walk, legs and all; inside it the legs and the body each
   ride the same bob, and the body also sways about the waist (the bottom
   of the picture) so the head moves most and the waist least.
   The turn is kept out of the native-driven transform on purpose: a
   still value beside an animated one is fixed when the native animation
   is first attached, so when a slot was recast to walk the other way,
   the new walker kept the old one's mirror and walked backwards.
   Walking, the person sits one bob lower, so a foot on the ground is on
   the same ground as a foot standing still.
   With `still` (Reduce Motion) they stand where the walk starts, on two
   straight legs. When they reach the far side, `onArrive` asks the
   crowd for someone new in its `slot`. */
export function Walker({ walk, slot, phase, stageW, top, height, still, onArrive }) {
  const scale = height / PICTURE_H;
  const width = PICTURE_W * scale;
  const figure = useMemo(() => figureOf(walk.person), [walk.person]);
  /* made once per walker and kept: Animated drives them natively */
  const [x] = useState(() => new Animated.Value(-width));
  const [stride] = useState(() => new Animated.Value(0));

  const { bob, sway, legs } = useMemo(() => {
    const curves = strideCurves(phase, scale);
    const along = (outputRange) => stride.interpolate({ inputRange: curves.inputRange, outputRange });
    const lift = along(curves.translateY);
    return {
      bob: [{ translateY: lift }],
      sway: [
        { translateY: lift },
        { rotate: along(curves.rotate) },
        { scaleX: along(curves.scaleX) },
        { scaleY: along(curves.scaleY) },
      ],
      legs: curves.legs.map((leg) => ({ thigh: along(leg.thigh), knee: along(leg.knee) })),
    };
  }, [phase, scale, stride]);

  useEffect(() => {
    const off = width * OFFSTAGE;
    const from = walk.dir === 1 ? -width - off : stageW + off;
    const to = walk.dir === 1 ? stageW + off : -width - off;
    x.setValue(from + (to - from) * walk.progress);
    stride.setValue(0);
    if (still) return undefined;

    const cross = Animated.timing(x, {
      toValue: to,
      duration: crossSeconds(walk.speed, Math.abs(to - from) / scale) * 1000 * (1 - walk.progress),
      easing: Easing.linear,
      useNativeDriver: true,
    });
    const stepping = Animated.loop(
      Animated.timing(stride, {
        toValue: 1,
        duration: strideSeconds(walk.speed) * 1000,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    );
    stepping.start();
    cross.start(({ finished }) => finished && onArrive(slot));
    return () => {
      cross.stop();
      stepping.stop();
    };
  }, [walk, slot, still, stageW, width, scale, x, stride, onArrive]);

  return (
    <Animated.View
      testID="walker"
      style={[
        styles.walker,
        {
          top: top + (still ? 0 : BOB * scale),
          width,
          height: FIGURE_H * scale,
          transform: [{ translateX: x }],
        },
      ]}
    >
      <View testID="walker-facing" style={[styles.fill, { transform: [{ scaleX: turnToWalk(walk.person, walk.dir) }] }]}>
        <Animated.View testID="walker-hips" style={[StyleSheet.absoluteFill, !still && { transform: bob }]}>
          <WalkingLegs figure={figure} scale={scale} legs={still ? null : legs} />
        </Animated.View>
        <Animated.View testID="walker-body" style={[styles.body, { width, height }, !still && { transform: sway }]}>
          <Image testID="walker-picture" source={walk.person.picture} style={{ width, height }} resizeMode="contain" />
          <Panel part={figure.hemLine} scale={scale} />
        </Animated.View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  walker: { position: "absolute", left: 0 },
  fill: { flex: 1 },
  body: { position: "absolute", left: 0, top: 0, transformOrigin: "bottom" },
});
