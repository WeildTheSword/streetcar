import { useCallback, useEffect, useMemo, useState } from "react";
import { AccessibilityInfo, StyleSheet, View } from "react-native";
import { firstCast, recast } from "./cast";
import { FIGURE_H } from "./legs";
import { PICTURE_H, WALKERS } from "./people";
import { Walker } from "./Walker";

/* ══ Crowd ════════════════════════════════════════════════
   People walking by along the bottom of the screen, behind the form.
   Ported to React Native from Skiper UI's "Canvas crowd" (skiper39, by
   gxuri), which draws the walkers on a <canvas> with GSAP. There is no
   canvas here, so each walker is an Image moved by Animated on the
   native thread, on legs drawn with views. The parts live beside this
   file:

   - people.js: everyone who can be drawn, and who of them may walk;
   - cast.js: who walks next, which way and how fast, with nobody on
     the screen twice and everyone facing the way they walk;
   - legs.js: the legs under each picture, what they wear, and how a
     leg moves through a stride;
   - walkCycle.js: the stride, read off one value: the legs, and the
     bob, lean, rock and squash of the body above them;
   - WalkingLegs.js: the legs, as views;
   - Walker.js: one person crossing, put together from those.

   The crowd keeps one walk per slot. When a walker reaches the far side
   its slot is recast with someone who is not on the screen. Each slot
   has a depth, dealt once, most of them low and a few higher, from the
   power2.in curve the original uses, and the slots are drawn back to
   front by it, so nearer people pass in front of farther ones. The
   nearest walk along the bottom of the stage, feet on its edge. */

/* how far up the farthest people walk, in picture pixels */
const DEPTH = 160;

/** A crowd of `count` people walking by, their pictures `height` points tall each, legs below. */
export function Crowd({ count = 16, height = 130, style }) {
  /* the stage before it is measured: a phone's width, the crowd's height */
  const [stage, setStage] = useState(() => ({ w: 390, h: ((FIGURE_H + DEPTH) * height) / PICTURE_H }));
  /* null until the system says whether to hold still */
  const [still, setStill] = useState(null);
  /* the walks on the screen, one per slot, by different people; the
     first ones start somewhere along their way, so the screen opens on
     a crowd already passing rather than on an empty street */
  const [walks, setWalks] = useState(() => firstCast(WALKERS, count));
  /* each slot's depth, and where in its stride its walker starts */
  const [draws] = useState(() => walks.map(() => Math.random()));
  const [phases] = useState(() => walks.map(() => Math.random()));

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

  /* across and gone: the slot goes to someone not on the screen, decided
     against the crowd as it is then, so two arriving together cannot
     both pick the same person */
  const arrive = useCallback((slot) => setWalks((now) => recast(now, slot, WALKERS)), []);

  /* each slot's depth scaled to these walkers, whose feet stand on the
     bottom of their box, then the slots in order from the farthest to
     the nearest */
  const order = useMemo(() => {
    const s = height / PICTURE_H;
    return draws
      .map((r, slot) => ({ slot, top: stage.h - (FIGURE_H + DEPTH * r * r) * s }))
      .sort((a, b) => a.top - b.top);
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
        order.map(({ slot, top }) => (
          <Walker
            key={slot}
            slot={slot}
            walk={walks[slot]}
            phase={phases[slot]}
            stageW={stage.w}
            top={top}
            height={height}
            still={still}
            onArrive={arrive}
          />
        ))}
    </View>
  );
}

const styles = StyleSheet.create({
  crowd: { overflow: "hidden" },
});
