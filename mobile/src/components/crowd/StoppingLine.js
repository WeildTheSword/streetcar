import { Animated, Image, StyleSheet, View } from "react-native";
import { PEOPLE, PICTURE_H, PICTURE_W } from "./people";
import { TINTS } from "./tints";
import { BOB, poseAt, strideSeconds } from "./walkCycle";

/* ══ StoppingLine ════════════════════════════════════════
   The welcome's crowd: a line of people walking right, the last seven of
   them chosen, who stop dead in one exact frame at `stopAt` (the
   streetcar landing), each in their own place, and take on their colours
   as they do. Others walk ahead of them and are off the right of the
   screen by then. Everything is read off the screen's `clock` (ms), so
   it runs on the native thread and lands on the same frame as the car.
   Before `walkFrom` and after `stopAt` they stand still. */

/* the seven who stop, from left to right, as cast in the line picker:
   the colour of their skin and of their clothes, or null for white */
export const LINE = [
  { id: 48, skin: "#FAD2B4", clothes: null },
  { id: 23, skin: "#C9CFF5", clothes: null },
  { id: 42, skin: "#CFE3C8", clothes: null },
  { id: 45, skin: "#926349", clothes: null },
  { id: 68, skin: "#F1CDB3", clothes: null },
  { id: 98, skin: null, clothes: null },
  { id: 44, skin: null, clothes: null },
];
/* who walks ahead of them, nearest first; nobody with a face from the line */
export const AHEAD = [13, 91, 2, 37, 69, 102];
/* pt between one person and the next, and where the first one stops,
   on a 390 pt wide screen */
const STEP = 66;
const FIRST = -30;
/* how far down the strip their pictures start */
const DROP = 20;
/* a quick pace, as a multiple of the walk cycle's own */
const SPEED = 1.6;
/* pt a second at that pace, the stride kept in step with it */
const PACE = 103;
/* ms between the samples of the stride, and for the settle once stopped */
const SAMPLE_MS = 30;
const SETTLE_MS = 160;
/* ms for the colours to come up once the car has landed */
const COLOUR_MS = 140;

/** The line, `height` pt tall each, walking from `walkFrom` and frozen from `stopAt` on `clock`. */
export function StoppingLine({ clock, walkFrom, stopAt, height, screenWidth, style }) {
  const scale = height / PICTURE_H;
  const width = PICTURE_W * scale;
  const travel = ((stopAt - walkFrom) / 1000) * PACE;
  const along = clock.interpolate({ inputRange: [walkFrom, stopAt], outputRange: [-travel, 0], extrapolate: "clamp" });
  const colour = clock.interpolate({ inputRange: [stopAt, stopAt + COLOUR_MS], outputRange: [0, 1], extrapolate: "clamp" });
  const offset = (screenWidth - 390) / 2;
  /* those ahead stand past the right edge once the line has stopped */
  const aheadFrom = Math.max(offset + FIRST + LINE.length * STEP, screenWidth + 4);
  const row = [
    ...LINE.map((who, i) => ({ ...who, testID: "stopping-walker", left: offset + FIRST + i * STEP })),
    ...AHEAD.map((id, k) => ({ id, testID: "passing-walker", left: aheadFrom + k * STEP })),
  ];

  return (
    <View pointerEvents="none" style={[styles.strip, style]}>
      <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ translateX: along }] }]}>
        {row.map((who, i) => (
          <Animated.View
            key={who.id}
            testID={who.testID}
            style={[
              styles.person,
              { left: who.left, top: DROP, width, height, transform: curves(clock, walkFrom, stopAt, i * 0.37, scale) },
            ]}
          >
            <Image source={PEOPLE.find((p) => p.id === who.id).picture} style={styles.fill} accessibilityIgnoresInvertColors />
            {["skin", "clothes"].map(
              (part) =>
                who[part] && (
                  <Animated.Image
                    key={part}
                    testID={`tint-${part}`}
                    source={TINTS[who.id][part]}
                    style={[StyleSheet.absoluteFill, styles.fill, { tintColor: who[part], opacity: colour }]}
                  />
                ),
            )}
          </Animated.View>
        ))}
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
