import { useEffect, useState } from "react";
import { animate, cubicBezier, useMotionValue, useReducedMotion, useTransform } from "framer-motion";

/* The welcome's clock (SCRUM-170), in ms, as the phone's (mobile/src/app/start.js)
   runs from the end of its opening line; WelcomeScene.jsx reads its beats. */

/* the beats, ms on the clock (the phone's) */
export const BRAND_IN = [350, 1050];
export const FALL = [490, 1050];
export const HEAD_IN = [FALL[1] - 260, FALL[1]];
export const SMUSH = [1050, 1270];
export const PUFF = [1070, 1520];
export const SPRING_AT = [1170, 1440, 1640, 1820, 2070];
/* the line walks from long before the clock starts */
export const WALKING_SINCE = -2000;
export const ENTER_MS = SPRING_AT[SPRING_AT.length - 1];

/* the brand's ease-out, falling, and the headline's quick slide */
export const EASE_OUT = cubicBezier(0.16, 1, 0.3, 1);
export const GRAVITY = cubicBezier(0.55, 0, 1, 0.45);
const QUAD_OUT = cubicBezier(0.25, 0.46, 0.45, 0.94);

let played = false;

/** The welcome's clock: runs once a page load, or stands at the end under reduced motion. */
export function useWelcomeClock() {
  const still = useReducedMotion();
  const [startAt] = useState(() => (played ? ENTER_MS : 0));
  const clock = useMotionValue(startAt);

  useEffect(() => {
    played = true;
    if (still || clock.get() >= ENTER_MS) {
      clock.set(ENTER_MS);
      return undefined;
    }
    const run = animate(clock, ENTER_MS, { duration: ENTER_MS / 1000, ease: "linear" });
    return () => run.stop();
  }, [clock, still]);

  return clock;
}

/** The headline's two lines, each slamming in from its own side as the car lands. */
export function useHeadlineIn(clock) {
  const opacity = useTransform(clock, HEAD_IN, [0, 1]);
  const fromLeft = useTransform(clock, HEAD_IN, ["-60vw", "0vw"], { ease: QUAD_OUT });
  const fromRight = useTransform(clock, HEAD_IN, ["60vw", "0vw"], { ease: QUAD_OUT });
  return { opacity, fromLeft, fromRight };
}

