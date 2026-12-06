import { useEffect, useMemo, useState } from "react";
import { Animated, Easing, Image, StyleSheet, View } from "react-native";
import { turnToWalk } from "./cast";
import { PICTURE_H, PICTURE_W } from "./people";
import { crossSeconds, strideCurves, strideSeconds } from "./walkCycle";

/* ══ Walker ═══════════════════════════════════════════════
   One person crossing the stage, `height` points tall, along `top`.
   The outer view carries them across; the middle one turns them to face
   the way they walk; the inner one walks them, swaying about the waist (the
   bottom of the picture) so the head moves most and the waist least.
   The turn is kept out of the native-driven transform on purpose: a
   still value beside an animated one is fixed when the native animation
   is first attached, so when a slot was recast to walk the other way,
   the new walker kept the old one's mirror and walked backwards.
   With `still` (Reduce Motion) they stand where the walk starts, in
   an ordinary pose. When they reach the far side, `onArrive` asks the
   crowd for someone new in its `slot`. */
export function Walker({ walk, slot, phase, stageW, top, height, still, onArrive }) {
  const scale = height / PICTURE_H;
  const width = PICTURE_W * scale;
  /* made once per walker and kept: Animated drives them natively */
  const [x] = useState(() => new Animated.Value(-width));
  const [stride] = useState(() => new Animated.Value(0));

  const pose = useMemo(() => {
    const curves = strideCurves(phase, scale);
    const along = (outputRange) => stride.interpolate({ inputRange: curves.inputRange, outputRange });
    return [
      { translateY: along(curves.translateY) },
      { rotate: along(curves.rotate) },
      { scaleX: along(curves.scaleX) },
      { scaleY: along(curves.scaleY) },
    ];
  }, [phase, scale, stride]);

  useEffect(() => {
    const from = walk.dir === 1 ? -width : stageW;
    const to = walk.dir === 1 ? stageW : -width;
    x.setValue(from + (to - from) * walk.progress);
    stride.setValue(0);
    if (still) return undefined;

    const cross = Animated.timing(x, {
      toValue: to,
      duration: crossSeconds(walk.speed) * 1000 * (1 - walk.progress),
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
  }, [walk, slot, still, stageW, width, x, stride, onArrive]);

  return (
    <Animated.View
      testID="walker"
      style={[
        styles.walker,
        { top, width, height, transform: [{ translateX: x }] },
      ]}
    >
      <View testID="walker-facing" style={[styles.fill, { transform: [{ scaleX: turnToWalk(walk.person, walk.dir) }] }]}>
        <Animated.View testID="walker-body" style={[styles.body, !still && { transform: pose }]}>
          <Image testID="walker-picture" source={walk.person.picture} style={{ width, height }} resizeMode="contain" />
        </Animated.View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  walker: { position: "absolute", left: 0 },
  fill: { flex: 1 },
  body: { flex: 1, transformOrigin: "bottom" },
});
