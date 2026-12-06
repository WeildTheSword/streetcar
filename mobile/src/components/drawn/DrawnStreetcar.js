import { useEffect, useRef, useState } from "react";
import { Animated, Easing, StyleSheet, View } from "react-native";
import { Canvas, Circle, Group, Path } from "@shopify/react-native-skia";

/* ══ Drawn streetcar ══════════════════════════════════════
   The welcome's second look: the streetcar inked like the people on
   sign-in (Open Peeps), bold black lines on white with a few flat black
   fills, seen from the side. It races in along its rail under the
   wire, sparks at the trolley pole, brakes with a dip of the nose and
   stops at a stop; the camera eases in on the rear door, which folds
   open for the passenger.

   Everything is drawn once, in units of a stage 400 wide and 240 tall,
   and moved with native-driver transforms, so nothing redraws while it
   plays. `drawnDoor` gives the welcome where the open door ends up on
   the screen, so the passenger can step out of it. */

const STAGE_W = 400;
const STAGE_H = 240;
/* the stage's centre, a little above the middle of the page, and its
   width against the page's: a little wider, so its ends are cut off */
const STAGE_AT = 0.44;
const STAGE_SPAN = 1.15;

/* the timeline, in ms from the start */
const ARRIVE_MS = 3800;
const SETTLE_MS = 900;
const DOOR_AT_MS = ARRIVE_MS + 350;
const DOOR_MS = 450;
export const DRAWN = {
  titleAt: 1900,
  stepOffAt: ARRIVE_MS + 800,
  fadeAt: ARRIVE_MS + 1300,
  onwardAt: ARRIVE_MS + 2700,
};

/* where the car is, along the stage: its rear, from far off to the left
   to stopped with its rear door beside the stop */
const CAR_FROM = -800;
const CAR_AT = 110;
const WHEEL_R = 10;
/* the camera: from a little wide, to on the door */
const ZOOM_FROM = 0.82;
const ZOOM_IN = 1.3;
const PAN_IN = 35;
/* the camera runs with the car as it comes in: this share of the car's
   trip, given back as it brakes */
const FOLLOW = 0.35;
const PAN_FROM = FOLLOW * (CAR_AT - CAR_FROM);

/* the rear door, in the car's own units */
const DOOR = { x0: 24, x1: 56, y0: 84, y1: 174 };
/* the passenger in the doorway: waist line and height, in stage units */
const IN_DOOR = { x: CAR_AT + (DOOR.x0 + DOOR.x1) / 2, y: 140, h: 64 };

const INK = "#000000";
const PAPER = "#ffffff";

/** The stage's place on a page of size `box`, in pixels. */
function stageOn(box) {
  const w = box.w * STAGE_SPAN;
  const u = w / STAGE_W;
  const h = STAGE_H * u;
  return { u, left: (box.w - w) / 2, top: box.h * STAGE_AT - h / 2, w, h };
}

/** Where the open door is once the camera has settled: the passenger's
    waist point and height on screen, in pixels. */
export function drawnDoor(box) {
  const s = stageOn(box);
  const zoom = ZOOM_IN;
  const cx = STAGE_W / 2;
  const cy = STAGE_H / 2;
  return {
    x: s.left + (cx + PAN_IN + zoom * (IN_DOOR.x - cx)) * s.u,
    y: s.top + (cy + zoom * (IN_DOOR.y - cy)) * s.u,
    h: IN_DOOR.h * zoom * s.u,
  };
}

/* ── the drawing ───────────────────────────────────────── */

/** A shape filled and then outlined, as the people are drawn. */
function Ink({ d, fill = PAPER, w = 3 }) {
  return (
    <>
      {fill && <Path path={d} color={fill} />}
      {w > 0 && (
        <Path path={d} color={INK} style="stroke" strokeWidth={w} strokeCap="round" strokeJoin="round" />
      )}
    </>
  );
}

function Line({ d, w = 2, color = INK }) {
  return <Path path={d} color={color} style="stroke" strokeWidth={w} strokeCap="round" strokeJoin="round" />;
}

const range = (from, to, step) => {
  const out = [];
  for (let v = from; v <= to; v += step) out.push(v);
  return out;
};

/* the street, behind the car: wire and poles, a shotgun house, an oak,
   the rail and its ties, the stop and its platform in front */
const BACK_FROM = -520;
const BACK_W = 1040;
/* room above the wire for the sky */
const SKY = 90;
const TIES = range(BACK_FROM, BACK_FROM + BACK_W, 16)
  .map((x) => `M${x} 200 L${x + 8} 200`)
  .join(" ");
const PLATFORM_DASHES = range(58, 240, 14)
  .map((x) => `M${x} 210 L${x + 6} 210`)
  .join(" ");
const TUFTS = [-470, -330, -200, -90, -20, 270, 300, 410, 470]
  .map((x) => `M${x} 226 L${x + 3} 220 M${x + 4} 226 L${x + 6} 219 M${x + 8} 226 L${x + 9} 221`)
  .join(" ");
const POLES = [-290, -40, 210, 460];
const CLOUDS = [
  [-380, -46],
  [-120, -62],
  [70, -40],
  [300, -58],
];
const BIRDS = [
  [-200, -30],
  [-186, -40],
  [150, -66],
  [166, -58],
];

function House({ x }) {
  return (
    <Group transform={[{ translateX: x }]}>
      <Ink d="M-90 186 L-90 122 L30 122 L30 186 Z" w={1.6} />
      <Ink d="M-100 124 L-30 86 L40 124 Z" w={1.6} />
      <Line d="M-46 186 L-46 148 L-26 148 L-26 186 M-78 136 L-62 136 L-62 166 L-78 166 Z M-6 136 L10 136 L10 166 L-6 166 Z M-70 136 L-70 166 M2 136 L2 166" w={1.4} />
    </Group>
  );
}

function Oak({ x }) {
  return (
    <Group transform={[{ translateX: x }]}>
      <Line d="M372 186 Q366 150 378 116 M374 150 Q390 136 404 132" w={2} />
      <Ink
        d="M336 118 Q328 92 352 86 Q356 64 382 70 Q402 56 418 76 Q442 78 438 102 Q450 122 428 130 Q412 144 392 132 Q372 142 356 132 Q334 134 336 118 Z"
        w={1.6}
      />
      <Line d="M360 108 Q366 102 372 106 M398 98 Q404 92 412 98 M384 120 Q390 114 396 118" w={1.3} />
    </Group>
  );
}

function Street() {
  return (
    <Group>
      {/* the wire and its poles */}
      <Line d={`M${BACK_FROM} 26 L${BACK_FROM + BACK_W} 26`} w={1.6} />
      {POLES.map((x) => (
        <Line key={x} d={`M${x} 12 L${x} 186 M${x} 40 L${x + 14} 26`} w={2} />
      ))}
      {/* the sky: a few clouds and birds */}
      {CLOUDS.map(([x, y]) => (
        <Ink
          key={x}
          d={`M${x} ${y} Q${x - 2} ${y - 14} ${x + 14} ${y - 14} Q${x + 20} ${y - 26} ${x + 36} ${y - 20} Q${x + 52} ${y - 26} ${x + 58} ${y - 10} Q${x + 70} ${y - 6} ${x + 64} ${y} Z`}
          w={1.6}
        />
      ))}
      <Line d={BIRDS.map(([x, y]) => `M${x} ${y} Q${x + 4} ${y - 5} ${x + 8} ${y} Q${x + 12} ${y - 5} ${x + 16} ${y}`).join(" ")} w={1.6} />
      {/* shotgun houses and oaks along the far side */}
      <House x={0} />
      <House x={-330} />
      <Oak x={0} />
      <Oak x={-640} />
      {/* the back pavement */}
      <Line d={`M${BACK_FROM} 186 L${BACK_FROM + BACK_W} 186`} w={1.4} />
      {/* the rail and its ties */}
      <Line d={TIES} w={3} />
      <Line d={`M${BACK_FROM} 196 L${BACK_FROM + BACK_W} 196`} w={3.2} />
      {/* the stop: a platform in front, and its sign */}
      <Ink d="M50 206 L250 206 L250 218 L50 218 Z" w={2.4} />
      <Line d={PLATFORM_DASHES} w={2.4} />
      <Line d="M82 206 L82 122" w={2.6} />
      <Ink d="M69 110 A13 13 0 1 0 95 110 A13 13 0 1 0 69 110 Z" w={2.4} />
      <Ink d="M74 104 L90 104 L90 114 L74 114 Z" w={1.6} />
      <Line d="M82 104 L78 98 M75.5 117 L76.5 117 M87.5 117 L88.5 117" w={2} />
      {/* the front kerb and a few tufts */}
      <Line d={`M${BACK_FROM} 226 L${BACK_FROM + BACK_W} 226`} w={1.6} />
      <Line d={TUFTS} w={1.4} />
    </Group>
  );
}

/* the car, facing right, in its own units: rear at 0, front at 300 */
const BODY = "M8 88 Q8 74 22 72 L282 72 Q298 74 300 92 L300 158 Q300 178 284 178 L20 178 Q8 178 8 162 Z";
const WINDOW_XS = range(78, 78 + 7 * 24, 24);
const WINDOWS = WINDOW_XS.map(
  (x) => `M${x} 124 L${x} 90 Q${x} 84 ${x + 6} 84 L${x + 13} 84 Q${x + 19} 84 ${x + 19} 90 L${x + 19} 124 Z`,
).join(" ");
const GLINTS = WINDOW_XS.filter((_, i) => i % 3 === 0)
  .map((x) => `M${x + 5} 106 L${x + 12} 96`)
  .join(" ");
const VENTS = range(64, 240, 16)
  .map((x) => `M${x} 46 L${x} 50`)
  .join(" ");
const TRUCKS = [74, 230];
export const WHEELS = TRUCKS.flatMap((x) => [x - 16, x + 16]);

function Car() {
  const clip = BODY;
  return (
    <Group>
      {/* the trolley pole, trailing back to the wire */}
      <Line d="M90 40 L34 27" w={2.6} />
      <Ink d="M29 26.5 A3 3 0 1 0 35 26.5 A3 3 0 1 0 29 26.5 Z" w={1.8} />
      <Ink d="M82 42 L98 42 L98 37 L82 37 Z" fill={INK} w={1.6} />
      {/* roof, clerestory and its vents */}
      <Ink d="M46 54 L50 42 L256 42 L260 54 Z" w={2.6} />
      <Line d={VENTS} w={1.6} />
      <Ink d="M14 72 Q18 56 44 54 L262 54 Q292 56 296 72 Z" w={3} />
      {/* the body, its black rocker band and belt line */}
      <Ink d={BODY} w={0} />
      <Group clip={clip}>
        <Path path="M0 162 L310 162 L310 190 L0 190 Z" color={INK} />
      </Group>
      <Ink d={BODY} fill={null} w={3.6} />
      <Line d="M8 132 L300 132 M8 140 L300 140" w={1.8} />
      {/* windows, the front one and the destination sign */}
      <Ink d={WINDOWS} w={2.6} />
      <Line d={GLINTS} w={1.5} />
      <Ink d="M274 124 L274 88 Q274 84 279 84 L290 84 Q296 86 297 96 L297 124 Z" w={2.2} />
      <Ink d="M262 58 L292 58 L292 68 L262 68 Z" fill={INK} w={1.6} />
      <Line d="M267 63 L287 63" w={1.4} color={PAPER} />
      {/* the headlight */}
      <Circle cx={290} cy={150} r={5} color={PAPER} />
      <Circle cx={290} cy={150} r={5} color={INK} style="stroke" strokeWidth={2} />
      <Circle cx={290} cy={150} r={1.6} color={INK} />
      {/* the rear doorway, dark inside, a grab rail and the step */}
      <Path path={`M${DOOR.x0} ${DOOR.y0} L${DOOR.x1} ${DOOR.y0} L${DOOR.x1} ${DOOR.y1} L${DOOR.x0} ${DOOR.y1} Z`} color={INK} />
      <Line d="M62 96 L62 150" w={2} />
      <Ink d="M20 178 L60 178 L60 185 L20 185 Z" w={2.2} />
      {/* the trucks the wheels hang in */}
      {TRUCKS.map((x) => (
        <Ink key={x} d={`M${x - 30} 178 L${x + 30} 178 L${x + 26} 190 L${x - 26} 190 Z`} fill={INK} w={2} />
      ))}
    </Group>
  );
}

function Wheel() {
  const c = WHEEL_R + 1;
  return (
    <>
      <Circle cx={c} cy={c} r={WHEEL_R} color={PAPER} />
      <Circle cx={c} cy={c} r={WHEEL_R} color={INK} style="stroke" strokeWidth={2.6} />
      <Line d={`M${c} ${c - 7} L${c} ${c + 7} M${c - 6} ${c - 3.5} L${c + 6} ${c + 3.5} M${c - 6} ${c + 3.5} L${c + 6} ${c - 3.5}`} w={1.6} />
      <Circle cx={c} cy={c} r={2.4} color={INK} />
    </>
  );
}

function Leaf() {
  return (
    <>
      <Ink d="M1 1 L15 1 L15 89 L1 89 Z" w={2} />
      <Ink d="M4 6 L12 6 L12 36 L4 36 Z" w={1.6} />
      <Line d="M1 56 L15 56" w={1.6} />
    </>
  );
}

/* ── the scene ─────────────────────────────────────────── */

/* the car's whole run, braking all the way, as a share of the clock */
const ROLL = Easing.out(Easing.cubic);
/* the car's frame: its own units from -70 (for the speed lines) to 310 */
const CAR_LEFT = -70;
const CAR_W = 380;
const CAR_H = 200;

export function DrawnStreetcar({ box, still, paused, onStart, label }) {
  /* run: the car's trip, 0 to 1; settle: the camera's last move in and
     the car rocking back; door: shut to open */
  const [run] = useState(() => new Animated.Value(0));
  const [settle] = useState(() => new Animated.Value(0));
  const [door] = useState(() => new Animated.Value(0));
  const started = useRef(false);

  useEffect(() => {
    if (!box || still !== false || paused || started.current) return undefined;
    started.current = true;
    const story = Animated.parallel([
      Animated.timing(run, { toValue: 1, duration: ARRIVE_MS, easing: Easing.linear, useNativeDriver: true }),
      Animated.sequence([
        Animated.delay(ARRIVE_MS),
        Animated.timing(settle, {
          toValue: 1,
          duration: SETTLE_MS,
          easing: Easing.bezier(0.16, 1, 0.3, 1),
          useNativeDriver: true,
        }),
      ]),
      Animated.sequence([
        Animated.delay(DOOR_AT_MS),
        Animated.timing(door, { toValue: 1, duration: DOOR_MS, easing: Easing.inOut(Easing.cubic), useNativeDriver: true }),
      ]),
    ]);
    story.start();
    onStart?.();
    return () => story.stop();
  }, [box, still, paused, run, settle, door, onStart]);

  /* under Reduce Motion: the car already at its stop, the door shut */
  useEffect(() => {
    if (still) run.setValue(1);
  }, [still, run]);

  if (!box) {
    return <View style={StyleSheet.absoluteFill} accessible accessibilityRole="image" accessibilityLabel={label} />;
  }

  const s = stageOn(box);
  const u = s.u;
  const at = (from, to, easing) => run.interpolate({ inputRange: [0, 1], outputRange: [from, to], easing });
  const later = (from, to) => settle.interpolate({ inputRange: [0, 1], outputRange: [from, to] });
  /* a small rattle while it runs fast, dying away as it brakes */
  const rattle = run.interpolate({
    inputRange: range(0, 12, 1).map((i) => (i / 12) * 0.7).concat([1]),
    outputRange: range(0, 12, 1).map((i) => (i % 2 ? -1.2 * u : 0)).concat([0]),
  });
  const fast = run.interpolate({ inputRange: [0, 0.45, 0.75], outputRange: [1, 1, 0], extrapolate: "clamp" });
  const flicker = run.interpolate({
    inputRange: [0, 0.08, 0.16, 0.24, 0.32, 0.4, 0.5],
    outputRange: [1, 0.2, 1, 0.1, 0.9, 0.3, 0],
    extrapolate: "clamp",
  });
  const carLeft = (x) => (x - CAR_LEFT) * u;

  return (
    <View style={StyleSheet.absoluteFill} accessible accessibilityRole="image" accessibilityLabel={label}>
      <Animated.View
        style={[
          styles.stage,
          {
            top: s.top,
            width: s.w,
            height: s.h,
            left: s.left,
            transform: [
              { translateX: at(PAN_FROM * u, 0, ROLL) },
              { translateX: later(0, PAN_IN * u) },
              { scale: at(ZOOM_FROM, 1, Easing.inOut(Easing.quad)) },
              { scale: later(1, ZOOM_IN) },
            ],
          },
        ]}
      >
        <Canvas
          style={{ position: "absolute", left: BACK_FROM * u, top: -SKY * u, width: BACK_W * u, height: s.h + SKY * u }}
        >
          <Group transform={[{ scale: u }, { translateX: -BACK_FROM }, { translateY: SKY }]}>
            <Street />
          </Group>
        </Canvas>

        {/* the car, its wheels, doors, speed lines and the spark at the wire */}
        <Animated.View
          style={{
            position: "absolute",
            left: CAR_LEFT * u,
            top: 0,
            width: CAR_W * u,
            height: CAR_H * u,
            transform: [
              { translateX: at(CAR_FROM * u, CAR_AT * u, ROLL) },
              { translateY: rattle },
              /* the nose dips as it brakes, and rocks back once stopped */
              {
                rotate: run.interpolate({
                  inputRange: [0, 0.6, 0.97, 1],
                  outputRange: ["0deg", "0deg", "1.4deg", "1.4deg"],
                }),
              },
              { rotate: settle.interpolate({ inputRange: [0, 0.3, 1], outputRange: ["0deg", "-1.9deg", "-1.4deg"] }) },
            ],
          }}
        >
          <Animated.View style={[StyleSheet.absoluteFill, { opacity: fast }]}>
            <Canvas style={StyleSheet.absoluteFill}>
              <Group transform={[{ scale: u }, { translateX: -CAR_LEFT }]}>
                <Line d="M-64 100 L-22 100 M-56 118 L-8 118 M-60 136 L-16 136 M-48 154 L-12 154" w={2.4} />
              </Group>
            </Canvas>
          </Animated.View>
          <Canvas style={StyleSheet.absoluteFill}>
            <Group transform={[{ scale: u }, { translateX: -CAR_LEFT }]}>
              <Car />
            </Group>
          </Canvas>
          <Animated.View style={[StyleSheet.absoluteFill, { opacity: flicker }]}>
            <Canvas style={StyleSheet.absoluteFill}>
              <Group transform={[{ scale: u }, { translateX: -CAR_LEFT }]}>
                <Line d="M32 22 L28 12 M36 22 L42 13 M28 25 L18 22 M37 26 L46 24 M30 28 L22 34" w={1.8} />
              </Group>
            </Canvas>
          </Animated.View>
          {WHEELS.map((x) => (
            <Animated.View
              key={x}
              style={{
                position: "absolute",
                left: carLeft(x - WHEEL_R - 1),
                top: (186 - WHEEL_R - 1) * u,
                width: (2 * WHEEL_R + 2) * u,
                height: (2 * WHEEL_R + 2) * u,
                transform: [
                  {
                    rotate: at(
                      "0deg",
                      `${Math.round((((CAR_AT - CAR_FROM) / WHEEL_R) * 180) / Math.PI)}deg`,
                      ROLL,
                    ),
                  },
                ],
              }}
            >
              <Canvas style={StyleSheet.absoluteFill}>
                <Group transform={[{ scale: u }]}>
                  <Wheel />
                </Group>
              </Canvas>
            </Animated.View>
          ))}
          {[
            { x: DOOR.x0, origin: "left" },
            { x: (DOOR.x0 + DOOR.x1) / 2, origin: "right" },
          ].map(({ x, origin }) => (
            <Animated.View
              key={origin}
              style={{
                position: "absolute",
                left: carLeft(x),
                top: DOOR.y0 * u,
                width: 16 * u,
                height: (DOOR.y1 - DOOR.y0) * u,
                transformOrigin: origin,
                transform: [{ scaleX: door.interpolate({ inputRange: [0, 1], outputRange: [1, 0.18] }) }],
              }}
            >
              <Canvas style={StyleSheet.absoluteFill}>
                <Group transform={[{ scale: u }]}>
                  <Leaf />
                </Group>
              </Canvas>
            </Animated.View>
          ))}
        </Animated.View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  stage: { position: "absolute", overflow: "visible" },
});
