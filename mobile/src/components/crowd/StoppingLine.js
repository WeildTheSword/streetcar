import { Animated, Image, StyleSheet, View } from "react-native";
import { PEOPLE, PICTURE_H, PICTURE_W } from "./people";
import { BOB, poseAt, strideSeconds } from "./walkCycle";

/* ══ StoppingLine ════════════════════════════════════════
   The welcome's crowd: seven chosen people walking right in a line, who
   stop dead in one exact frame at `stopAt` (the streetcar landing), each
   in their own place. Everything is read off the screen's `clock` (ms),
   so it runs on the native thread and lands on the same frame as the
   car. Before `walkFrom` and after `stopAt` they stand still. */

/* who walks, from left to right, as laid out in the drop-and-smush mock-up */
const LINE = [1, 2, 4, 11, 13, 20, 22];
/* pt between one person and the next, and where the first one stops,
   on a 390 pt wide screen */
const STEP = 66;
const FIRST = -30;
/* how far down the strip their pictures start */
const DROP = 20;
/* a brisk pace, as a multiple of the walk cycle's own */
const SPEED = 0.9;
/* pt a second at that pace */
const PACE = 58;
/* ms between the samples of the stride, and for the settle once stopped */
const SAMPLE_MS = 30;
const SETTLE_MS = 160;

/** The line, `height` pt tall each, walking from `walkFrom` and frozen from `stopAt` on `clock`. */
export function StoppingLine({ clock, walkFrom, stopAt, height, screenWidth, style }) {
  const scale = height / PICTURE_H;
  const width = PICTURE_W * scale;
  const travel = ((stopAt - walkFrom) / 1000) * PACE;
  const along = clock.interpolate({ inputRange: [walkFrom, stopAt], outputRange: [-travel, 0], extrapolate: "clamp" });
  const offset = (screenWidth - 390) / 2;

  return (
    <View pointerEvents="none" style={[styles.strip, style]}>
      <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ translateX: along }] }]}>
        {LINE.map((id, i) => {
          const person = PEOPLE.find((p) => p.id === id);
          const pose = curves(clock, walkFrom, stopAt, i * 0.37, scale);
          return (
            <Animated.View
              key={id}
              testID="stopping-walker"
              style={[
                styles.person,
                { left: offset + FIRST + i * STEP, top: DROP, width, height, transform: pose },
              ]}
            >
              <Image source={person.picture} style={styles.fill} accessibilityIgnoresInvertColors />
            </Animated.View>
          );
        })}
      </Animated.View>
    </View>
  );
}

/* the walk read off the clock: the stride sampled every SAMPLE_MS from
   `walkFrom` to `stopAt`, `phase` of a stride ahead, then easing to
   standing level */
function curves(clock, walkFrom, stopAt, phase, scale) {
  const input = [];
  const lift = [];
  const tilt = [];
  for (let ms = walkFrom; ms < stopAt; ms += SAMPLE_MS) {
    const p = poseAt((ms - walkFrom) / 1000 / strideSeconds(SPEED) + phase);
    input.push(ms);
    lift.push(-BOB * scale * p.lift);
    tilt.push(`${p.tilt.toFixed(3)}deg`);
  }
  input.push(stopAt + SETTLE_MS);
  lift.push(0);
  tilt.push("0deg");
  const read = (outputRange) => clock.interpolate({ inputRange: input, outputRange, extrapolate: "clamp" });
  return [{ translateY: read(lift) }, { rotate: read(tilt) }];
}

const styles = StyleSheet.create({
  strip: { overflow: "hidden" },
  person: { position: "absolute" },
  fill: { width: "100%", height: "100%" },
});
