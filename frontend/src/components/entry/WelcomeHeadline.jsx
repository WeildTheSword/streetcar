import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import { useHeadlineIn } from "./welcomeClock";

/**
 * FIND YOUR PATH / TO THE RIGHT JOB., each line slamming in from its own
 * side as the streetcar lands on the welcome's `clock`. `as` is h1 where it
 * is the page's heading; `size` is its largest size in px.
 */
export function WelcomeHeadline({ clock, as: Tag = "h1", size = 64, className, style }) {
  const head = useHeadlineIn(clock);
  return (
    <Tag
      className={cn("leading-[1.04] font-extrabold tracking-[-0.03em] whitespace-nowrap", className)}
      style={{ fontSize: `min(9vw, ${size}px)`, ...style }}
    >
      <span className="sr-only">Find your path to the right job</span>
      <motion.span aria-hidden className="block" style={{ opacity: head.opacity, x: head.fromLeft }}>
        FIND YOUR PATH
      </motion.span>
      <motion.span aria-hidden className="block" style={{ opacity: head.opacity, x: head.fromRight }}>
        TO THE <span className="underline decoration-[0.07em] underline-offset-[0.12em]">RIGHT</span> JOB.
      </motion.span>
    </Tag>
  );
}
