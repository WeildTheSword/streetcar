import { useMemo } from "react";
import { motion, useTransform } from "framer-motion";
import logo from "@/assets/entry/streetcar-logo.png";
import wordcar from "@/assets/entry/streetcar-wordcar.png";
import { BOB, PICTURE_H, poseAt, stepSeconds } from "./crowd";
import { AHEAD, CARD_AT, LINE, LINE_SPAN, PERSON_H, PERSON_W, STEP } from "./lineGeometry";
import { BRAND_IN, EASE_OUT, FALL, GRAVITY, PUFF, SMUSH, SPRING_AT, WALKING_SINCE } from "./welcomeClock";

/* ══ The welcome's animation, ported from the phone ═══════
   mobile/src/app/start.js, after its opening line: everything is read off
   one clock, in ms.
     - STREETCAR fades in over a line of people already walking by, rising
       into place;
     - as they reach it, the streetcar drops onto the word, which is squashed
       flat, dust kicking out either side, and springs back up as the
       streetcar itself, its name down the side;
     - the six people at the back of the line stop dead in front of it as it
       lands and take on their colours; those ahead of them walk on, off the
       side of the panel;
     - the headline slams in with the landing (see welcomeClock.js).
   Under prefers-reduced-motion it is the last frame from the start. It plays
   once a page load: going between the welcome, log in and create account
   shows it landed. */

/* The streetcar's scene in the phone's points: the welcome's frame (the
   bake's 200 pt tall one, the crowd's strip from 40 down), widened to 522 and
   centred on the phone's middle. --u is one point, so the scene scales with
   the width it is given. The line is drawn apart from it (WelcomeLine), in
   its own box on the card, so it can be held inside the card's sides. */
const FRAME_H = 200;
const X0 = -66;
const u = (pt) => `calc(var(--u) * ${pt})`;
/* the line's own unit: its box's width over the line's span */
const l = (pt) => `calc(var(--l) * ${pt})`;

/* pt a second the line walks, its steps kept in step with it */
const PACE = 103;
const LINE_SPEED = 1.6;
const SAMPLE_MS = 30;
const SETTLE_MS = 160;
const COLOUR_MS = 140;

const byId = (pictures) =>
  Object.fromEntries(
    Object.entries(pictures).map(([path, src]) => [Number(path.match(/(\d+)\.png$/)[1]), src]),
  );
const PLAIN = byId(import.meta.glob("../../assets/peeps/peep-*.png", { eager: true, import: "default" }));
const COLOURED = byId(import.meta.glob("../../assets/entry/line/peep-*.png", { eager: true, import: "default" }));

/** One of the line: walking until the landing, then stopped, coloured in. */
function LinePerson({ clock, id, left, phase, coloured }) {
  const travel = ((FALL[1] - WALKING_SINCE) / 1000) * PACE;
  const curves = useMemo(() => {
    const input = [];
    const lift = [];
    const tilt = [];
    for (let ms = WALKING_SINCE; ms < FALL[1]; ms += SAMPLE_MS) {
      const pose = poseAt((ms - WALKING_SINCE) / 1000 / (2 * stepSeconds(LINE_SPEED)) + phase);
      input.push(ms);
      /* the bob as a share of the picture's own height */
      lift.push(`${((-BOB * pose.lift) / PICTURE_H) * 100}%`);
      tilt.push(pose.tilt);
    }
    input.push(FALL[1] + SETTLE_MS);
    lift.push("0%");
    tilt.push(0);
    return { input, lift, tilt };
  }, [phase]);
  const x = useTransform(clock, [WALKING_SINCE, FALL[1]], [-travel / PERSON_W, 0].map((v) => `${v * 100}%`));
  const y = useTransform(clock, curves.input, curves.lift);
  const rotate = useTransform(clock, curves.input, curves.tilt);
  const colour = useTransform(clock, [FALL[1], FALL[1] + COLOUR_MS], [0, 1]);
  /* those ahead of the line are gone once it has stopped: nobody stands parked beside it */
  const gone = useTransform(clock, [FALL[1], FALL[1] + 200], [1, 0]);

  return (
    <motion.div
      data-testid={coloured ? "stopping-walker" : "passing-walker"}
      className="absolute"
      style={{
        left: l(left),
        top: 0,
        width: l(PERSON_W),
        height: l(PERSON_H),
        x,
        opacity: coloured ? 1 : gone,
      }}
    >
      <motion.div className="size-full origin-bottom" style={{ y, rotate }}>
        <img src={PLAIN[id]} alt="" className="absolute inset-0 size-full" />
        {coloured && (
          <motion.img src={COLOURED[id]} alt="" className="absolute inset-0 size-full" style={{ opacity: colour }} />
        )}
      </motion.div>
    </motion.div>
  );
}

/**
 * The streetcar landing on its name: the word coming in, the drop, the
 * squash and the spring up. Scales to the width it is given.
 */
export function WelcomeScene({ clock, className }) {
  /* the name comes in with the line, rising */
  const brandShow = useTransform(clock, BRAND_IN, [0, 1], { ease: EASE_OUT });
  const brandRise = useTransform(clock, BRAND_IN, ["20%", "0%"], { ease: EASE_OUT });
  /* the drop */
  const fall = useTransform(clock, FALL, ["-120vh", "0vh"], { ease: GRAVITY });
  const fallShow = useTransform(clock, [FALL[0], FALL[1] - 1, FALL[1] + 40], [1, 1, 0]);
  /* the word squashed from its foot */
  const smushAt = [SMUSH[0], SMUSH[0] + 120, SMUSH[1]];
  const wordSX = useTransform(clock, smushAt, [1, 1.16, 1.2]);
  const wordSY = useTransform(clock, smushAt, [1, 0.22, 0.16]);
  const wordShow = useTransform(clock, smushAt, [1, 1, 0]);
  const puffShow = useTransform(clock, [PUFF[0] - 1, PUFF[0], PUFF[1]], [0, 1, 0]);
  const puffOut = useTransform(clock, PUFF, ["0%", "130%"], { ease: EASE_OUT });
  const puffIn = useTransform(puffOut, (v) => `-${v}`);
  /* the spring up as the streetcar, from near its foot */
  const carSX = useTransform(clock, SPRING_AT, [1.18, 0.93, 1.04, 0.99, 1]);
  const carSY = useTransform(clock, SPRING_AT, [0.2, 1.12, 0.95, 1.02, 1]);
  const carShow = useTransform(clock, [SPRING_AT[0] - 1, SPRING_AT[0]], [0, 1]);

  return (
    /* cut at the sides, so whoever walks past the frame is not seen; open
       above, for the streetcar falling in, and below */
    <div className={className} style={{ containerType: "inline-size", clipPath: "inset(-200vh 0 -100vh 0)" }}>
      <div
        className="relative w-full [--u:calc(100cqw/522)]"
        style={{ height: u(FRAME_H) }}
      >
        {/* the streetcar with its name, behind the line */}
        <motion.img
          src={wordcar}
          alt="Streetcar"
          className="absolute max-w-none"
          style={{
            left: u(10 - X0),
            top: u(4),
            width: u(425),
            height: u(107),
            opacity: carShow,
            scaleX: carSX,
            scaleY: carSY,
            transformOrigin: "50% 92%",
          }}
        />
        <motion.div aria-hidden className="absolute inset-0" style={{ opacity: brandShow, y: brandRise }}>
          {/* the name, over the people's heads */}
          <motion.div
            className="absolute inset-x-0 text-center leading-none font-extrabold text-ink"
            style={{
              top: u(14),
              height: u(50),
              fontSize: u(46),
              lineHeight: u(50),
              letterSpacing: u(9),
              paddingLeft: u(9),
              opacity: wordShow,
              scaleX: wordSX,
              scaleY: wordSY,
              transformOrigin: "50% 100%",
            }}
          >
            STREETCAR
          </motion.div>
          {/* the dust kicked out either side */}
          {[-1, 1].map((side) =>
            [0, 1].map((k) => (
              <motion.span
                key={`${side}${k}`}
                className="absolute rounded-full bg-ink"
                style={{
                  /* the phone's row of the name, 14 pt in from each side of its screen */
                  [side < 0 ? "left" : "right"]: u(-X0 + 14 + k * 10),
                  top: u(56 - k * 14),
                  width: u(20),
                  height: u(3),
                  opacity: puffShow,
                  x: side < 0 ? puffIn : puffOut,
                  rotate: side * (k ? 8 : -25),
                }}
              />
            )),
          )}
        </motion.div>
        {/* the streetcar falling onto its name */}
        <motion.img
          src={logo}
          alt=""
          aria-hidden
          className="pointer-events-none absolute max-w-none"
          style={{ left: u(195 - X0 - 75), top: u(-31), width: u(150), height: u(51), y: fall, opacity: fallShow }}
        />
      </div>
    </div>
  );
}

/**
 * The six walking in and stopping as the streetcar lands, then coloured in,
 * with those ahead of them walking on and gone. It fills the width it is
 * given, which the card sets to its own less its corner radius each side; it
 * stands on whatever is below it, coming down CARD_AT of the way into it.
 */
export function WelcomeLine({ clock, className }) {
  const brandShow = useTransform(clock, BRAND_IN, [0, 1], { ease: EASE_OUT });
  const brandRise = useTransform(clock, BRAND_IN, ["20%", "0%"], { ease: EASE_OUT });

  return (
    <div aria-hidden data-testid="welcome-line" className={className} style={{ containerType: "inline-size" }}>
      <div
        className="relative w-full"
        style={{
          "--l": `calc(100cqw / ${LINE_SPAN})`,
          height: l(PERSON_H),
          transform: `translateY(${(1 - CARD_AT) * 100}%)`,
        }}
      >
        <motion.div className="absolute inset-0" style={{ opacity: brandShow, y: brandRise }}>
          {LINE.map((id, i) => (
            <LinePerson key={id} clock={clock} id={id} left={i * STEP} phase={i * 0.37} coloured />
          ))}
          {AHEAD.map((id, k) => (
            <LinePerson
              key={id}
              clock={clock}
              id={id}
              left={LINE_SPAN + 8 + k * STEP}
              phase={(LINE.length + k) * 0.37}
            />
          ))}
        </motion.div>
      </div>
    </div>
  );
}
