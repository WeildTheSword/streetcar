import { useEffect, useMemo, useState } from "react";
import { AccessibilityInfo, Animated, Easing, Image, StyleSheet, View } from "react-native";
import { PEEPS, PEEP_FACING } from "./peeps";

/* ══ Crowd ════════════════════════════════════════════════
   People walking by along the bottom of the screen, behind the form.
   Ported to React Native from Skiper UI's "Canvas crowd" (skiper39, by
   gxuri), which draws the walkers on a <canvas> with GSAP. There is no
   canvas here, so each walker is an Image moved by Animated on the
   native thread; the walk itself is the same:

   - a straight line across in ten seconds, at a speed dealt fresh each
     time between half and one and a half, so the crowd never marches
     in step;
   - a bob of a few points, a quarter second up and the same down, all
     the way across, which is what makes a slid picture read as walking;
   - a direction dealt each time, the picture mirrored whenever it faces
     the other way from the one it walks, so people only walk the way
     their eyes point; pictures that look straight at the viewer, or
     were left out of the crowd, never walk (see PEEP_FACING);
   - a depth dealt once per walker, most of them low and a few higher,
     from the power2.in curve the original uses, and the walkers drawn
     back to front by it, so nearer people pass in front of farther ones.

   When one reaches the far side it comes back as someone else. The
   people are Pablo Stanley's Open Peeps (CC0), cut from the sheet
   skiper39 uses into one image each (see peeps.js). */

const PEEP_W = 240;
const PEEP_H = 324;
/* seconds to cross at speed 1, and for half a bob */
const CROSS_S = 10;
const BOB_S = 0.25;

const rand = (a, b) => a + Math.random() * (b - a);

/* the pictures that may walk: those that face one way or the other */
const WALKERS = PEEP_FACING.flatMap((facing, i) => (facing === 0 ? [] : [i]));

/* a new walk: who, which way, how fast, and how far along it starts */
function deal(progress = 0) {
  return {
    peep: WALKERS[Math.floor(Math.random() * WALKERS.length)],
    dir: Math.random() > 0.5 ? 1 : -1,
    speed: rand(0.5, 1.5),
    progress,
  };
}

function Walker({ stageW, top, height, still }) {
  const scale = height / PEEP_H;
  const width = PEEP_W * scale;
  /* made once per walker and kept: Animated drives them natively */
  const [x] = useState(() => new Animated.Value(-width));
  const [bob] = useState(() => new Animated.Value(0));
  /* the first walk starts somewhere along its way, so the screen opens
     on a crowd already passing rather than on an empty street */
  const [walk, setWalk] = useState(() => deal(Math.random()));

  useEffect(() => {
    const from = walk.dir === 1 ? -width : stageW;
    const to = walk.dir === 1 ? stageW : -width;
    x.setValue(from + (to - from) * walk.progress);
    if (still) return undefined;

    const cross = Animated.timing(x, {
      toValue: to,
      duration: ((CROSS_S * 1000) / walk.speed) * (1 - walk.progress),
      easing: Easing.linear,
      useNativeDriver: true,
    });
    const half = (BOB_S * 1000) / walk.speed;
    const step = { duration: half, easing: Easing.inOut(Easing.quad), useNativeDriver: true };
    const bobbing = Animated.loop(
      Animated.sequence([
        Animated.timing(bob, { ...step, toValue: -10 * scale }),
        Animated.timing(bob, { ...step, toValue: 0 }),
      ]),
    );
    bobbing.start();
    /* across and gone: back as someone else, from the start */
    cross.start(({ finished }) => finished && setWalk(deal(0)));
    return () => {
      cross.stop();
      bobbing.stop();
    };
  }, [walk, still, stageW, width, scale, x, bob]);

  return (
    <Animated.View
      testID="walker"
      style={[
        styles.walker,
        { top, width, height, transform: [{ translateX: x }, { translateY: bob }, { scaleX: walk.dir * PEEP_FACING[walk.peep] }] },
      ]}
    >
      <Image testID="walker-picture" source={PEEPS[walk.peep]} style={{ width, height }} resizeMode="contain" />
    </Animated.View>
  );
}

/** A crowd of `count` people walking by, `height` points tall each. */
export function Crowd({ count = 16, height = 130, style }) {
  /* the stage before it is measured: a phone's width, the crowd's height */
  const [stage, setStage] = useState({ w: 390, h: height * 1.6 });
  /* null until the system says whether to hold still */
  const [still, setStill] = useState(null);

  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((on) => alive && setStill(on))
      .catch(() => alive && setStill(false));
    const sub = AccessibilityInfo.addEventListener?.("reduceMotionChanged", setStill);
    return () => {
      alive = false;
      sub?.remove?.();
    };
  }, []);

  /* each walker's depth: mostly low, a few higher up (power2.in), in
     the original's units scaled to these walkers, then sorted so the
     lowest, nearest walkers are drawn last and pass in front */
  const [draws] = useState(() => Array.from({ length: count }, () => Math.random()));
  const tops = useMemo(() => {
    const s = height / PEEP_H;
    return draws.map((r) => stage.h - height + (100 - 250 * r * r) * s).sort((a, b) => a - b);
  }, [draws, height, stage.h]);

  return (
    <View
      testID="crowd"
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      onLayout={(e) => setStage({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
      style={[styles.crowd, style]}
    >
      {still !== null &&
        tops.map((top, i) => <Walker key={i} stageW={stage.w} top={top} height={height} still={still} />)}
    </View>
  );
}

const styles = StyleSheet.create({
  crowd: { overflow: "hidden" },
  walker: { position: "absolute", left: 0 },
});
