import { useCallback, useEffect, useMemo, useState } from "react";
import { AccessibilityInfo, StyleSheet, View } from "react-native";
import { firstCast, lineCast, recast, recastLine } from "./cast";
import { PICTURE_H, WALKERS } from "./people";
import { Walker } from "./Walker";

/* ══ Crowd ════════════════════════════════════════════════
   People walking by along the bottom of the screen, behind the form.
   Ported to React Native from Skiper UI's "Canvas crowd" (skiper39, by
   gxuri), which draws the walkers on a <canvas> with GSAP. There is no
   canvas here, so each walker is an Image moved by Animated on the
   native thread. The parts live beside this file:

   - people.js: everyone who can be drawn, and who of them may walk;
   - cast.js: who walks next, which way and how fast, with nobody on
     the screen twice and everyone facing the way they walk;
   - walkCycle.js: the bob, lean, rock and squash that make a picture
     of someone from the waist up read as walking;
   - Walker.js: one person crossing, put together from those.

   The crowd keeps one walk per slot. When a walker reaches the far side
   its slot is recast with someone who is not on the screen. Each slot
   has a depth, dealt once, most of them low and a few higher, from the
   power2.in curve the original uses, and the slots are drawn back to
   front by it, so nearer people pass in front of farther ones. In a
   `line` everyone walks at one slow pace, half each way, each way
   evenly spaced (see lineCast), everyone one size on one baseline: the
   bottoms of the pictures make one straight edge, and those walking
   left pass in front of those walking right. */


/* how far a line stands below the stage's bottom edge, against its
   height: the drawings taper off in the bottom 10-14% of each picture,
   and a step's bob and lean lift it about 4% more, so the edge always
   cuts through solid bodies */
const LINE_SINK = 0.18;

/** A crowd of `count` people walking by, `height` points tall each,
 *  scattered up the stage or, with `line`, side by side. */
export function Crowd({ count = 16, height = 130, line = false, style }) {
  /* the stage before it is measured: a phone's width, the crowd's height */
  const [stage, setStage] = useState({ w: 390, h: height * 1.6 });
  /* null until the system says whether to hold still */
  const [still, setStill] = useState(null);
  /* the walks on the screen, one per slot, by different people; the
     first ones start somewhere along their way, so the screen opens on
     a crowd already passing rather than on an empty street */
  const [walks, setWalks] = useState(() => (line ? lineCast(WALKERS, count) : firstCast(WALKERS, count)));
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
  const arrive = useCallback(
    (slot) => setWalks((now) => (line ? recastLine : recast)(now, slot, WALKERS)),
    [line],
  );

  /* depth in the original's units scaled to these walkers, then the
     slots in order from the farthest to the nearest */
  const order = useMemo(() => {
    if (line) {
      /* sunk a little below the stage's clipped bottom edge, so that edge,
         not the bottom of a picture lifted by a step, is what shows */
      const top = stage.h - height + LINE_SINK * height;
      return walks
        .map((walk, slot) => ({ slot, h: height, top, front: walk.dir === -1 ? 1 : 0 }))
        .sort((a, b) => a.front - b.front || a.slot - b.slot);
    }
    const s = height / PICTURE_H;
    return draws
      .map((r, slot) => ({ slot, h: height, top: stage.h - height + (100 - 250 * r * r) * s }))
      .sort((a, b) => a.top - b.top);
  }, [draws, walks, height, line, stage.h]);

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
        order.map(({ slot, top, h }) => (
          <Walker
            key={slot}
            slot={slot}
            walk={walks[slot]}
            phase={phases[slot]}
            stageW={stage.w}
            top={top}
            height={h}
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
