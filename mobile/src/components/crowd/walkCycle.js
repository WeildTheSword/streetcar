/* ══ Walk cycle ═══════════════════════════════════════════
   A mock walk for people drawn from the head to the waist. With no legs
   to animate, the walk is told by what the legs do to the body above
   them, the way 2D animators walk a bust or a torso across a screen:

   - a bob, twice a stride, once for each step: lowest just as a foot
     lands and takes the weight (the "down"), highest as the other leg
     passes under the body (the "up"). It is shaped like a bouncing
     ball, sharp at the bottom and round at the top, so each step lands
     rather than floats;
   - a slight lean the way the person walks, held all the way across;
   - a small rock on top of the lean, a little forward on the down and
     a little back on the up;
   - a tiny squash on the down, the body settling onto the landing foot,
     gone again by a third of the way through the step;
   - step rate tied to speed: a fast walker takes quicker steps of the
     same length, so the bob never drifts out of step with the ground.

   One value per walker runs from 0 to 1 over a stride, linearly and on
   the native thread, and every part of the pose is read off it through
   an interpolation sampled from the curves below. Each walker starts
   at its own point in the stride, so the crowd never bobs in unison.
   Lengths are in picture pixels (the pictures are 324 tall) and get
   scaled to the drawn size by the walker. */

/* seconds for one step, and to cross the screen, at speed 1 */
export const STEP_S = 0.55;
export const CROSS_S = 8;

/* how far the body rises from the down to the up, in picture pixels */
export const BOB = 7;
/* degrees: the held lean, and the rock either side of it */
export const LEAN = 2;
export const ROCK = 0.8;
/* how much the body settles on the down, as a share of its height */
export const SQUASH = 0.02;

/* samples per step: the interpolation is straight lines between them */
const SAMPLES = 24;

/** Seconds for a full stride, two steps, at `speed`. */
export const strideSeconds = (speed) => (2 * STEP_S) / speed;

/** Seconds to cross the screen at `speed`. */
export const crossSeconds = (speed) => CROSS_S / speed;

/** The pose `t` of the way through a stride (0 to 1), the down at 0 and 0.5. */
export function poseAt(t) {
  /* where in the current step: 0 the down, 0.5 the up */
  const u = (((t * 2) % 1) + 1) % 1;
  const rise = Math.sin(Math.PI * u);
  const settle = (1 - rise) ** 4;
  return {
    lift: rise,
    tilt: LEAN + ROCK * Math.cos(2 * Math.PI * u),
    squashX: 1 + SQUASH * 0.6 * settle,
    squashY: 1 - SQUASH * settle,
  };
}

/** The interpolation ranges for a walker `phase` of a stride ahead, its bob `scale` points to a picture pixel. */
export function strideCurves(phase = 0, scale = 1) {
  const inputRange = [];
  const translateY = [];
  const rotate = [];
  const scaleX = [];
  const scaleY = [];
  for (let k = 0; k <= 2 * SAMPLES; k += 1) {
    const t = k / (2 * SAMPLES);
    const pose = poseAt(t + phase);
    inputRange.push(t);
    translateY.push(-BOB * scale * pose.lift);
    rotate.push(`${pose.tilt.toFixed(3)}deg`);
    scaleX.push(pose.squashX);
    scaleY.push(pose.squashY);
  }
  return { inputRange, translateY, rotate, scaleX, scaleY };
}
