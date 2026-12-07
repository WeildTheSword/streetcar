import { motion, useReducedMotion } from "framer-motion";

/* Path data in the icons that use this is from Lucide, ISC licence. The motions
   are this app's own framer-motion code, written to match the phone's tab icons
   (mobile/src/components/icons); no animate-ui source is copied. */

/**
 * The shell every animated nav icon shares: a 24-unit Lucide-style svg that
 * plays its parts' "play" variant once each time `play` turns true, and rests
 * otherwise. Under prefers-reduced-motion it never plays. `data-playing` is
 * "true" while it runs, for tests and styling.
 */
export function AnimatedIcon({ play = false, className, strokeWidth = 2, children }) {
  const reduce = useReducedMotion();
  const on = Boolean(play) && !reduce;
  return (
    <motion.svg
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      data-animated-icon=""
      data-playing={on ? "true" : "false"}
      initial={false}
      animate={on ? "play" : "rest"}
    >
      {children}
    </motion.svg>
  );
}
