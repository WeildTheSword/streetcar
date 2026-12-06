import { useEffect, useMemo, useRef, useState } from "react";
import { Animated, Easing, Platform, StyleSheet, View } from "react-native";
import {
  Canvas,
  PaintStyle,
  Picture,
  Skia,
  StrokeCap,
  StrokeJoin,
  createPicture,
  matchFont,
} from "@shopify/react-native-skia";
import { buildCar } from "./car";
import { COLOR, INKED, W, camera, stopDepth, strokeColor } from "./ink";
import { buildStreet } from "./street";

/* ══ St. Charles streetcar ════════════════════════════════
   The opening: a Perley Thomas car comes up St. Charles Avenue toward
   you, down the neutral ground under the live oaks, drawn in ink like
   the people on sign-in. It slows and stops at its car stop, and the
   drawing fills with colour: the car first, then the avenue.

   The picture is drawn once, from the shape lists in car.js and
   street.js, twice over: in ink, and in colour on top, faded in. Only
   native-driver transforms and opacities move, so nothing redraws while
   it plays. The car is drawn where it stops and scaled about the
   vanishing point, which is how something coming straight down the
   avenue grows; the camera eases in a touch as it comes. */

/* the picture fills the top of the page; the title sits under it */
const STAGE_SHARE = 0.76;

/* the timeline, in ms from the start */
const RUN_MS = 3200;
const CAR_COLOUR_AT = RUN_MS + 100;
const CAR_COLOUR_MS = 500;
const SCENE_COLOUR_AT = RUN_MS + 250;
const SCENE_COLOUR_MS = 700;
export const ST_CHARLES = { titleAt: 500, onwardAt: RUN_MS + 1500 };

/* the clock waits this long after the pictures are recorded, so the
   first frames are on the screen before the car sets off */
const FIRST_FRAME_MS = 300;

/* how far off it starts, as a multiple of the distance it stops at */
const FAR = 5;
/* The scenery between where the car starts and where it stops is cut
   into depth bands (as shares of the car's depth at the stop). The car is
   drawn in front of a band once its front has come nearer than the
   band's near edge, so it passes behind the poles and oaks it has not
   reached and in front of the ones it has. */
const BAND_EDGES = [0.3, 0.38, 0.47, 0.57, 0.68, 0.8, 0.9, 1];

/* the camera's push in, over the run */
const PUSH = 1.035;

/* the car's size over the run: steady at first, braking at the end;
   at distance z it shows at 1/z of its size at the stop */
const SAMPLES = 32;
const RUN_IN = Array.from({ length: SAMPLES + 1 }, (_, i) => i / SAMPLES);
const BRAKE = 1.8;
const SIZE = RUN_IN.map((t) => 1 / (1 + (FAR - 1) * Math.pow(1 - t, BRAKE)));
/* when, as a share of the run, the car reaches size `r` of its size at the stop */
const reached = (r) => 1 - Math.pow((1 / r - 1) / (FAR - 1), 1 / BRAKE);

/* ── drawing the shape lists with Skia ─────────────────
   Each layer is recorded once into a Skia picture, so the phone draws
   one object per layer rather than a component per shape (some six
   hundred of them); recording happens when the stage is first sized. */

const fonts = new Map();
function fontFor(kind, size) {
  const key = `${kind}:${size}`;
  if (!fonts.has(key)) {
    const serif = kind === "serif";
    const fontFamily = Platform.select({
      ios: serif ? "Georgia" : "Helvetica Neue",
      default: serif ? "serif" : "sans-serif",
    });
    fonts.set(key, matchFont({ fontFamily, fontSize: size, fontWeight: "bold" }));
  }
  return fonts.get(key);
}

const paths = new Map();
function pathFor(d) {
  if (!paths.has(d)) paths.set(d, Skia.Path.MakeFromSVGString(d));
  return paths.get(d);
}

function paint(color, width) {
  const p = Skia.Paint();
  p.setAntiAlias(true);
  p.setColor(Skia.Color(color));
  if (width) {
    p.setStyle(PaintStyle.Stroke);
    p.setStrokeWidth(width);
    p.setStrokeCap(StrokeCap.Round);
    p.setStrokeJoin(StrokeJoin.Round);
  }
  return p;
}

function transformBy(canvas, transform = []) {
  for (const t of transform) {
    const [k, v] = Object.entries(t)[0];
    if (k === "translateX") canvas.translate(v, 0);
    else if (k === "translateY") canvas.translate(0, v);
    else if (k === "scale") canvas.scale(v, v);
    else if (k === "scaleX") canvas.scale(v, 1);
    else if (k === "scaleY") canvas.scale(1, v);
  }
}

function drawShapes(canvas, list, palette) {
  for (const s of list) {
    if (s.group) {
      canvas.save();
      transformBy(canvas, s.transform);
      drawShapes(canvas, s.group, palette);
      canvas.restore();
    } else if (s.text !== undefined) {
      const font = fontFor(s.font ?? "sans", Math.max(1, Math.round(s.size * 10) / 10));
      const width = font.getTextWidth ? font.getTextWidth(s.text) : font.measureText(s.text).width;
      const x = s.align === "center" ? s.x - width / 2 : s.x;
      canvas.drawText(s.text, x, s.y, paint(palette[s.fill ?? "ink"]), font);
    } else {
      const path = pathFor(s.d);
      if (!path) continue;
      if (s.fill) canvas.drawPath(path, paint(palette[s.fill]));
      if (s.w) canvas.drawPath(path, paint(strokeColor(s, palette), s.w));
    }
  }
}

function record(list, palette, u, w, h) {
  return createPicture(
    (canvas) => {
      canvas.scale(u, u);
      drawShapes(canvas, list, palette);
    },
    { width: w, height: h },
  );
}

/** One picture, filling the stage. */
function Sheet({ picture }) {
  return (
    <Canvas style={StyleSheet.absoluteFill} pointerEvents="none">
      <Picture picture={picture} />
    </Canvas>
  );
}

/** One depth of the picture: in ink, with the colour version over it. */
function Layer({ pictures, colour }) {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Canvas style={StyleSheet.absoluteFill}>
        <Picture picture={pictures.ink} />
      </Canvas>
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: colour }]}>
        <Canvas style={StyleSheet.absoluteFill}>
          <Picture picture={pictures.colour} />
        </Canvas>
      </Animated.View>
    </View>
  );
}

/* ── the scene ─────────────────────────────────────────── */

export function StCharlesStreetcar({ box, still, paused, onStart, label }) {
  const [run] = useState(() => new Animated.Value(0));
  const [carColour] = useState(() => new Animated.Value(0));
  const [sceneColour] = useState(() => new Animated.Value(0));
  const started = useRef(false);
  /* how many depth bands the car has come in front of */
  const [passed, setPassed] = useState(0);
  /* true once the recorded pictures have had time to reach the screen */
  const [shown, setShown] = useState(false);

  const u = box ? box.w / W : 1;
  const SH = box ? Math.round((box.h * STAGE_SHARE) / u) : 0;
  const scene = useMemo(() => {
    if (!SH) return null;
    const { back, between, mid, front } = buildStreet(SH);
    const w = W * u;
    const h = SH * u;
    const both = (list) => ({ ink: record(list, INKED, u, w, h), colour: record(list, COLOR, u, w, h) });
    /* cut what stands between the start and the stop into depth bands;
       anything farther than the car's start is always behind it */
    const gStop = stopDepth(SH);
    const start = SIZE[0];
    const far = between.filter((it) => it.g / gStop <= start).map((it) => it.shape);
    const bands = BAND_EDGES.map((edge, k) => {
      const lo = k ? BAND_EDGES[k - 1] : start;
      const shapes = between.filter((it) => it.g / gStop > lo && it.g / gStop <= edge).map((it) => it.shape);
      return { at: Math.max(0, reached(edge)), ink: record(shapes, INKED, u, w, h) };
    });
    return {
      backInk: record([...back, ...far], INKED, u, w, h),
      bands,
      /* in colour, the car has stopped: everything is behind it */
      backColour: record([...back, ...between.map((it) => it.shape)], COLOR, u, w, h),
      car: both(buildCar(SH)),
      mid: both(mid),
      front: both(front),
      vp: camera(SH).vp,
    };
  }, [SH, u]);

  useEffect(() => {
    if (!scene) return undefined;
    const id = setTimeout(() => setShown(true), FIRST_FRAME_MS);
    return () => clearTimeout(id);
  }, [scene]);

  useEffect(() => {
    if (!shown || still !== false || paused || started.current) return undefined;
    started.current = true;
    const fill = (value, at, ms) =>
      Animated.sequence([
        Animated.delay(at),
        Animated.timing(value, { toValue: 1, duration: ms, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ]);
    const story = Animated.parallel([
      Animated.timing(run, { toValue: 1, duration: RUN_MS, easing: Easing.linear, useNativeDriver: true }),
      fill(carColour, CAR_COLOUR_AT, CAR_COLOUR_MS),
      fill(sceneColour, SCENE_COLOUR_AT, SCENE_COLOUR_MS),
    ]);
    story.start();
    onStart?.();
    const timers = scene.bands.map((band, k) => setTimeout(() => setPassed(k + 1), band.at * RUN_MS));
    return () => {
      story.stop();
      timers.forEach(clearTimeout);
    };
  }, [shown, still, paused, run, carColour, sceneColour, onStart, scene]);

  /* under Reduce Motion: stopped, and in colour */
  useEffect(() => {
    if (!still) return;
    run.setValue(1);
    carColour.setValue(1);
    sceneColour.setValue(1);
  }, [still, run, carColour, sceneColour]);

  if (!scene) {
    return <View style={StyleSheet.absoluteFill} accessible accessibilityRole="image" accessibilityLabel={label} />;
  }

  const origin = [scene.vp[0] * u, scene.vp[1] * u, 0];
  /* under Reduce Motion the car is at its stop, in front of everything */
  const behind = still ? scene.bands.length : passed;
  const band = (b, k) => <Sheet key={`band${k}`} picture={b.ink} />;
  const size = run.interpolate({ inputRange: RUN_IN, outputRange: SIZE });
  /* a little rattle over the rail joints, growing as it nears and
     settling as it brakes */
  const rattle = run.interpolate({
    inputRange: RUN_IN,
    outputRange: RUN_IN.map((t, i) => (i % 2 && t < 0.85 ? -1.4 * u * SIZE[i] : 0)),
  });

  return (
    <View style={StyleSheet.absoluteFill} accessible accessibilityRole="image" accessibilityLabel={label}>
      <View style={[styles.frame, { height: SH * u }]}>
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            {
              transformOrigin: origin,
              transform: [{ scale: run.interpolate({ inputRange: [0, 1], outputRange: [1, PUSH] }) }],
            },
          ]}
        >
          <Sheet picture={scene.backInk} />
          {scene.bands.slice(0, behind).map(band)}
          <Animated.View style={[StyleSheet.absoluteFill, { opacity: sceneColour }]} pointerEvents="none">
            <Sheet picture={scene.backColour} />
          </Animated.View>
          <Animated.View
            style={[StyleSheet.absoluteFill, { transformOrigin: origin, transform: [{ translateY: rattle }, { scale: size }] }]}
          >
            <Layer pictures={scene.car} colour={carColour} />
          </Animated.View>
          {scene.bands.slice(behind).map((b, i) => band(b, behind + i))}
          {/* the nearer poles' uprights, over the car's side and wheels */}
          <Layer pictures={scene.mid} colour={sceneColour} />
          <Layer pictures={scene.front} colour={sceneColour} />
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { position: "absolute", left: 0, right: 0, top: 0, overflow: "hidden" },
});
