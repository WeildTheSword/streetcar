import { REACH, STEP_LENGTH, SWING, hipRise, legPose } from "./legs";

/* ══ Walk cycle ═══════════════════════════════════════════
   How a walker moves through one stride, two steps. The legs (see
   legs.js) do the walking; the body above them shows what the legs do
   to it, the way 2D animators walk a figure across a screen:

   - a bob, twice a stride, once for each step: lowest just as a foot
     lands and takes the weight (the "down"), highest as the other leg
     passes under the body (the "up"). It is how high the hip rides on a
     straight leg standing over its foot, so it is sharp at the bottom,
     round at the top, and the foot on the ground stays on the ground;
   - a slight lean the way the person walks, held all the way across;
   - a small rock on top of the lean, a little forward on the down and
     a little back on the up;
   - a tiny squash on the down, the body settling onto the landing foot,
     gone again by a third of the way through the step;
   - step rate tied to speed: a fast walker takes quicker steps of the
     same length, and crosses the screen at the pace of those steps, so
     the foot on the ground never slides along it.

   One value per walker runs from 0 to 1 over a stride, linearly and on
   the native thread, and every part of the pose, the legs included, is
   read off it through an interpolation sampled from the curves below.
   Each walker starts at its own point in the stride, so the crowd never
   bobs in unison. Lengths are in picture pixels (the pictures are 324
   tall) and get scaled to the drawn size by the walker. */

/* seconds for one step at speed 1 */
export const STEP_S = 0.55;

/* how far the body rises from the down to the up, in picture pixels: a
   straight leg's reach, upright against slanted as far as it swings */
export const BOB = REACH * (1 - Math.cos((SWING * Math.PI) / 180));
/* degrees: the held lean, and the rock either side of it */
export const LEAN = 2;
export const ROCK = 0.8;
/* how much the body settles on the down, as a share of its height */
export const SQUASH = 0.02;

/* samples per step: the interpolation is straight lines between them */
const SAMPLES = 24;

/** Seconds for a full stride, two steps, at `speed`. */
export const strideSeconds = (speed) => (2 * STEP_S) / speed;

/** Seconds to walk `distance` picture pixels at `speed`, one step length a step. */
export const crossSeconds = (speed, distance) => ((distance / STEP_LENGTH) * STEP_S) / speed;

/** The pose `t` of the way through a stride (0 to 1), the down at 0 and 0.5. */
export function poseAt(t) {
  /* where in the current step: 0 the down, 0.5 the up */
  const u = (((t * 2) % 1) + 1) % 1;
  const settle = (1 - Math.sin(Math.PI * u)) ** 4;
  return {
    lift: hipRise(u),
    tilt: LEAN + ROCK * Math.cos(2 * Math.PI * u),
    squashX: 1 + SQUASH * 0.6 * settle,
    squashY: 1 - SQUASH * settle,
  };
}

/**
 * The interpolation ranges for a walker `phase` of a stride ahead, its bob
 * `scale` points to a picture pixel. `legs` holds each leg's thigh and
 * knee as React Native rotations, which turn the foot backward for a
 * positive angle: the leg behind first, half a stride from the other, and
 * the one in front landing on the down at 0.
 */
export function strideCurves(phase = 0, scale = 1) {
  const inputRange = [];
  const translateY = [];
  const rotate = [];
  const scaleX = [];
  const scaleY = [];
  const legs = [
    { thigh: [], knee: [] },
    { thigh: [], knee: [] },
  ];
  for (let k = 0; k <= 2 * SAMPLES; k += 1) {
    const t = k / (2 * SAMPLES);
    const pose = poseAt(t + phase);
    inputRange.push(t);
    translateY.push(-BOB * scale * pose.lift);
    rotate.push(`${pose.tilt.toFixed(3)}deg`);
    scaleX.push(pose.squashX);
    scaleY.push(pose.squashY);
    [0.5, 0].forEach((offset, i) => {
      const leg = legPose(t + phase + offset);
      legs[i].thigh.push(`${(-leg.thigh).toFixed(3)}deg`);
      legs[i].knee.push(`${leg.knee.toFixed(3)}deg`);
    });
  }
  return { inputRange, translateY, rotate, scaleX, scaleY, legs };
}
