import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import { useHeadlineIn } from "./welcomeClock";

/* the headline's four lines, set as the product owner picked (SCRUM-170) */
const LINES = [
  ["FIND YOUR"],
  ["PATH TO"],
  ["THE ", <span key="right" className="underline decoration-[0.07em] underline-offset-[0.12em]">RIGHT</span>],
  ["JOB."],
];

/**
 * FIND YOUR PATH TO THE RIGHT JOB., in four lines, each slamming in from
 * alternate sides as the streetcar lands on the welcome's `clock`. Sized and
 * aligned by `className`.
 */
export function WelcomeHeadline({ clock, className }) {
  const head = useHeadlineIn(clock);
  return (
    /* the line height is set apart from the classes: a size in `className`
       would otherwise take the place of a leading class */
    <h1
      className={cn("font-extrabold tracking-[-0.035em] whitespace-nowrap", className)}
      style={{ lineHeight: 1 }}
    >
      <span className="sr-only">Find your path to the right job</span>
      {LINES.map((line, i) => (
        <motion.span
          key={i}
          aria-hidden
          className="block"
          style={{ opacity: head.opacity, x: i % 2 ? head.fromRight : head.fromLeft }}
        >
          {line}
        </motion.span>
      ))}
    </h1>
  );
}
