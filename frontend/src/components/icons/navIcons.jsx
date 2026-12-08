import { motion } from "framer-motion";
import { AnimatedIcon } from "./AnimatedIcon";
import { bob, drawIn, parts, pulse } from "./iconMotion";

/* The sidebar's icons, named as Lucide names them so a nav file only changes its
   import path. Path data is from Lucide (ISC licence). Each motion is this app's
   own framer-motion code, written to match the phone's tab icons in
   mobile/src/components/icons/ (which re-implement animate-ui's lucide motions
   for React Native); none of animate-ui's source is copied. Where the phone has
   no icon, a small motion in the same spirit is used and said so below.

   Every icon takes `play` (true plays its motion once), `className` and
   `strokeWidth`, like a Lucide icon. */

/** House: the house bobs up a unit while the door squashes to a quarter width and back (phone: house, 0.6 s). */
export function Home(props) {
  return (
    <AnimatedIcon {...props}>
      <motion.g variants={bob([-1, 0], 0.6, 0, [0, 0.5, 1])}>
        <path d="M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
        <motion.path
          d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"
          style={{ originX: 0 }}
          variants={parts({ scaleX: 1 }, { scaleX: [1, 0.25, 1] }, { duration: 0.6, ease: "easeInOut" })}
        />
      </motion.g>
    </AnimatedIcon>
  );
}

/** Calendar with day dots: the six dots vanish and fade back in one after another (phone: calendar-days, 1 s). */
const DAYS = [
  ["M8 13h.01", 0.1, 0.18],
  ["M12 13h.01", 0.22, 0.3],
  ["M16 13h.01", 0.34, 0.42],
  ["M8 17h.01", 0.46, 0.54],
  ["M12 17h.01", 0.58, 0.66],
  ["M16 17h.01", 0.7, 0.78],
];
export function CalendarDays(props) {
  return (
    <AnimatedIcon {...props}>
      <path d="M8 2v3" />
      <path d="M16 2v3" />
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <path d="M3 9h18" />
      {DAYS.map(([d, s, e]) => (
        <motion.path
          key={d}
          d={d}
          variants={parts({ opacity: 1 }, { opacity: [1, 0, 0, 1, 1] }, { duration: 1, ease: "linear", times: [0, 0.001, s, e, 1] })}
        />
      ))}
    </AnimatedIcon>
  );
}

/** Document: its text lines are written in one after another (phone: file-text, 0.8 s). */
export function FileText(props) {
  return (
    <AnimatedIcon {...props}>
      <path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z" />
      <path d="M14 2v5a1 1 0 0 0 1 1h5" />
      <motion.path d="M10 9H8" variants={drawIn(0.06, 0.5, 0.8)} />
      <motion.path d="M16 13H8" variants={drawIn(0.31, 0.75, 0.8)} />
      <motion.path d="M16 17H8" variants={drawIn(0.56, 1, 0.8)} />
    </AnimatedIcon>
  );
}

/** Scroll: the two text lines are written in one after another (no phone icon; same motion as file-text). */
export function ScrollText(props) {
  return (
    <AnimatedIcon {...props}>
      <motion.path d="M15 12h-5" variants={drawIn(0.35, 0.85, 0.8)} />
      <motion.path d="M15 8h-5" variants={drawIn(0.06, 0.56, 0.8)} />
      <path d="M19 17V5a2 2 0 0 0-2-2H4" />
      <path d="M8 21h12a2 2 0 0 0 2-2v-1a1 1 0 0 0-1-1H11a1 1 0 0 0-1 1v1a2 2 0 1 1-4 0V5a2 2 0 1 0-4 0v2a1 1 0 0 0 1 1h3" />
    </AnimatedIcon>
  );
}

/** Person: shoulders dip 2, rise 2 and settle while the head nods against them (phone: user, 0.6 s). */
export function UserRound(props) {
  const t = [0, 1 / 3, 2 / 3, 1];
  return (
    <AnimatedIcon {...props}>
      <motion.circle cx="12" cy="8" r="5" variants={bob([4, -2, 0], 0.6, 0, t)} />
      <motion.path d="M20 21a8 8 0 0 0-16 0" variants={bob([2, -2, 0], 0.6, 0, t)} />
    </AnimatedIcon>
  );
}

/** Two people: the front one dips and settles, the one behind rises and settles (phone: users, 0.6 s). */
export function Users(props) {
  const t = [0, 1 / 3, 2 / 3, 1];
  return (
    <AnimatedIcon {...props}>
      <motion.path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" variants={bob([2, -2, 0], 0.6, 0, t)} />
      <motion.circle cx="9" cy="7" r="4" variants={bob([3, -1, 0], 0.6, 0, t)} />
      <motion.g variants={bob([-1, 1, 0], 0.6, 0, t)}>
        <path d="M16 3.128a4 4 0 0 1 0 7.744" />
        <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
      </motion.g>
    </AnimatedIcon>
  );
}

/** Speech bubble: tilts one way, then the other, and settles (phone: message-circle, 0.6 s; the square bubble here). */
export function MessageSquare(props) {
  return (
    <AnimatedIcon {...props}>
      <motion.path
        d="M22 17a2 2 0 0 1-2 2H6.828a2 2 0 0 0-1.414.586l-2.202 2.202A.71.71 0 0 1 2 21.286V5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2z"
        variants={parts({ rotate: 0 }, { rotate: [0, -8, 6, 0] }, { duration: 0.6, ease: "easeInOut", times: [0, 0.3, 0.65, 1] })}
      />
    </AnimatedIcon>
  );
}

/** Dashboard grid: the four tiles pulse one after another around the grid (phone: layout-dashboard trades tile heights; here the grid glyph keeps its look). */
export function LayoutGrid(props) {
  return (
    <AnimatedIcon {...props}>
      <motion.rect width="7" height="7" x="3" y="3" rx="1" variants={pulse(0.7, 0.4, 0)} />
      <motion.rect width="7" height="7" x="14" y="3" rx="1" variants={pulse(0.7, 0.4, 0.1)} />
      <motion.rect width="7" height="7" x="14" y="14" rx="1" variants={pulse(0.7, 0.4, 0.2)} />
      <motion.rect width="7" height="7" x="3" y="14" rx="1" variants={pulse(0.7, 0.4, 0.3)} />
    </AnimatedIcon>
  );
}

/** Ordered list: the three rules are written in one after another (no phone icon; file-text's motion). */
export function ListOrdered(props) {
  return (
    <AnimatedIcon {...props}>
      <motion.path d="M11 5h10" variants={drawIn(0.06, 0.5, 0.8)} />
      <motion.path d="M11 12h10" variants={drawIn(0.31, 0.75, 0.8)} />
      <motion.path d="M11 19h10" variants={drawIn(0.56, 1, 0.8)} />
      <path d="M4 4h1v5" />
      <path d="M4 9h2" />
      <path d="M6.5 20H3.4c0-1 2.6-1.925 2.6-3.5a1.5 1.5 0 0 0-2.6-1.02" />
    </AnimatedIcon>
  );
}

/** Date range: the two range bars are drawn in one after another (no phone icon; calendar-days' spirit). */
export function CalendarRange(props) {
  return (
    <AnimatedIcon {...props}>
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <path d="M16 2v3" />
      <path d="M3 9h18" />
      <path d="M8 2v3" />
      <motion.path d="M17 13h-6" variants={drawIn(0.1, 0.5, 0.8)} />
      <motion.path d="M13 17H7" variants={drawIn(0.4, 0.8, 0.8)} />
      <path d="M7 13h.01" />
      <path d="M17 17h.01" />
    </AnimatedIcon>
  );
}

/** Fingerprint: its ridges are traced in one after another (no phone icon; a stroke draw). */
const RIDGES = [
  "M12 10a2 2 0 0 0-2 2c0 1.02-.1 2.51-.26 4",
  "M14 13.12c0 2.38 0 6.38-1 8.88",
  "M17.29 21.02c.12-.6.43-2.3.5-3.02",
  "M2 12a10 10 0 0 1 18-6",
  "M2 16h.01",
  "M21.8 16c.2-2 .131-5.354 0-6",
  "M5 19.5C5.5 18 6 15 6 12a6 6 0 0 1 .34-2",
  "M8.65 22c.21-.66.45-1.32.57-2",
  "M9 6.8a6 6 0 0 1 9 5.2v2",
];
export function Fingerprint(props) {
  return (
    <AnimatedIcon {...props}>
      {RIDGES.map((d, i) => (
        <motion.path key={d} d={d} variants={drawIn(0.04 + i * 0.07, 0.3 + i * 0.07, 1)} />
      ))}
    </AnimatedIcon>
  );
}

/** Database: the lid and the middle band lift a unit and settle, one after the other (no phone icon; a bob). */
export function Database(props) {
  return (
    <AnimatedIcon {...props}>
      <motion.ellipse cx="12" cy="5" rx="9" ry="3" variants={bob([-1.5, 0], 0.5, 0, [0, 0.5, 1])} />
      <path d="M3 5V19A9 3 0 0 0 21 19V5" />
      <motion.path d="M3 12A9 3 0 0 0 21 12" variants={bob([-1, 0], 0.5, 0.1, [0, 0.5, 1])} />
    </AnimatedIcon>
  );
}

/** Rising line: the trend is drawn from its left end and the arrowhead lands last (no phone icon; a stroke draw). */
export function TrendingUp(props) {
  return (
    <AnimatedIcon {...props}>
      <motion.path d="M16 7h6v6" variants={drawIn(0.6, 0.95, 0.9)} />
      <motion.path
        d="m22 7-8.5 8.5-5-5L2 17"
        variants={parts({ pathLength: 1 }, { pathLength: [1, 0, 1] }, { duration: 0.9, ease: "easeOut", times: [0, 0.001, 0.8] })}
      />
    </AnimatedIcon>
  );
}

/** Bar chart: the three bars drop and regrow from the baseline, one after another (no phone icon; a bob). */
export function BarChart3(props) {
  const grow = (delay) =>
    parts({ scaleY: 1 }, { scaleY: [1, 0.3, 1] }, { duration: 0.5, delay, ease: "easeInOut" });
  const bar = { originY: 1 };
  return (
    <AnimatedIcon {...props}>
      <path d="M3 3v16a2 2 0 0 0 2 2h16" />
      <motion.path d="M18 17V9" style={bar} variants={grow(0)} />
      <motion.path d="M13 17V5" style={bar} variants={grow(0.1)} />
      <motion.path d="M8 17v-3" style={bar} variants={grow(0.2)} />
    </AnimatedIcon>
  );
}

/** Target: the rings pulse inward one after another, the centre last (no phone icon; a pulse). */
export function Target(props) {
  return (
    <AnimatedIcon {...props}>
      <motion.circle cx="12" cy="12" r="10" variants={pulse(0.88, 0.5, 0)} />
      <motion.circle cx="12" cy="12" r="6" variants={pulse(0.8, 0.5, 0.08)} />
      <motion.circle cx="12" cy="12" r="2" variants={pulse(0.5, 0.5, 0.16)} />
    </AnimatedIcon>
  );
}

/** Open book: the pages close in toward the spine and open again (no phone icon; a page turn). */
export function BookOpen(props) {
  return (
    <AnimatedIcon {...props}>
      <path d="M12 5v16" />
      <motion.path
        d="M20.001 19A2 2 0 0022 17V5a2 2 0 00-1.999-2L16 3.002A5 5 0 0012 5a5 5 0 00-4-2H4a2 2 0 00-2 2v12a2 2 0 001.999 2H8a5 5 0 014 2 5 5 0 014-2z"
        variants={parts({ scaleX: 1 }, { scaleX: [1, 0.8, 1] }, { duration: 0.6, ease: "easeInOut" })}
      />
    </AnimatedIcon>
  );
}

/** Briefcase: the handle lifts a unit and settles, as if picked up (no phone icon; a bob). */
export function Briefcase(props) {
  return (
    <AnimatedIcon {...props}>
      <motion.path d="M16 20V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" variants={bob([-1.5, 0], 0.5, 0, [0, 0.5, 1])} />
      <rect width="20" height="14" x="2" y="6" rx="2" />
    </AnimatedIcon>
  );
}

/** Graduation cap: the cap is tossed up two units and lands, the tassel drawn in after (no phone icon; a bob). */
export function GraduationCap(props) {
  return (
    <AnimatedIcon {...props}>
      <motion.path
        d="M21.42 10.922a1 1 0 0 0-.019-1.838L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.832l8.57 3.908a2 2 0 0 0 1.66 0z"
        variants={bob([-2, 0], 0.6, 0, [0, 0.5, 1])}
      />
      <motion.path d="M22 10v6" variants={drawIn(0.5, 1, 0.7)} />
      <path d="M6 12.5V16a6 3 0 0 0 12 0v-3.5" />
    </AnimatedIcon>
  );
}

/** Person with a check: the person nods while the check is written in (no phone icon; user's bob and a stroke draw). */
export function UserCheck(props) {
  const t = [0, 1 / 3, 2 / 3, 1];
  return (
    <AnimatedIcon {...props}>
      <motion.path d="m16 11 2 2 4-4" variants={drawIn(0.2, 0.8, 0.7)} />
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <motion.circle cx="9" cy="7" r="4" variants={bob([2, -1, 0], 0.6, 0, t)} />
    </AnimatedIcon>
  );
}

/** Backpack: the strap loop lifts a unit and the pocket squeezes, as if shouldered (no phone icon; a bob and a pulse). */
export function Backpack(props) {
  return (
    <AnimatedIcon {...props}>
      <path d="M4 10a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z" />
      <path d="M8 10h8" />
      <path d="M8 18h8" />
      <motion.path d="M8 22v-6a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v6" variants={pulse(0.85, 0.5, 0.1)} />
      <motion.path d="M9 6V4a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2" variants={bob([-1.5, 0], 0.5, 0, [0, 0.5, 1])} />
    </AnimatedIcon>
  );
}

/** Sun: the rays turn an eighth of a circle while the disc pulses (no phone icon; a spin and a pulse). */
const RAYS = [
  "M12 2v2",
  "M12 20v2",
  "m4.93 4.93 1.41 1.41",
  "m17.66 17.66 1.41 1.41",
  "M2 12h2",
  "M20 12h2",
  "m6.34 17.66-1.41 1.41",
  "m19.07 4.93-1.41 1.41",
];
export function Sun(props) {
  return (
    <AnimatedIcon {...props}>
      <motion.circle cx="12" cy="12" r="4" variants={pulse(0.8, 0.6, 0)} />
      <motion.g variants={parts({ rotate: 0 }, { rotate: [0, 45] }, { duration: 0.8, ease: "easeInOut" })}>
        {RAYS.map((d) => (
          <path key={d} d={d} />
        ))}
      </motion.g>
    </AnimatedIcon>
  );
}

/** Ticket: the perforation is punched in one mark after another (no phone icon; file-text's motion). */
export function Ticket(props) {
  return (
    <AnimatedIcon {...props}>
      <path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z" />
      <motion.path d="M13 5v2" variants={drawIn(0.06, 0.4, 0.8)} />
      <motion.path d="M13 11v2" variants={drawIn(0.31, 0.65, 0.8)} />
      <motion.path d="M13 17v2" variants={drawIn(0.56, 0.9, 0.8)} />
    </AnimatedIcon>
  );
}

/** Panel on the left: the divider slides in toward the edge and back, as the panel opens (no phone icon; a slide). */
export function PanelLeft(props) {
  return (
    <AnimatedIcon {...props}>
      <rect width="18" height="18" x="3" y="3" rx="2" />
      <motion.path
        d="M9 3v18"
        variants={parts({ x: 0 }, { x: [0, -3, 0] }, { duration: 0.6, ease: "easeInOut" })}
      />
    </AnimatedIcon>
  );
}
