import { useEffect, useMemo, useRef, useState } from "react";
import { Animated, Easing, PixelRatio, StyleSheet, View } from "react-native";
import { Canvas, Image as SkImage, Picture, Skia } from "@shopify/react-native-skia";
import { buildCar } from "./car";
import { W, camera, stopDepth } from "./ink";
import { buildStreet } from "./street";
import { recordPencil, recordWash } from "./watercolour";

/* ══ St. Charles streetcar ════════════════════════════════
   The opening: a Perley Thomas car comes up St. Charles Avenue toward
   you, down the neutral ground under the live oaks, sketched in pencil
   on cream paper. It slows and stops at its car stop, and watercolour
   washes bleed into the drawing: the car first, then the avenue.

   The picture is drawn from the shape lists in car.js and street.js,
   recorded once per layer by watercolour.js: as a pencil drawing, and
   with its washes, faded in on top. Only native-driver transforms and
   opacities move, so nothing redraws while it plays. The car is drawn
   where it stops and scaled about the vanishing point, which is how
   something coming straight down the avenue grows; the camera eases in a
   touch as it comes. */

/* the picture is the whole screen */
const STAGE_SHARE = 1;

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

/* ── drawing ─────────────────────────────────────────────
   Each layer is recorded once into a Skia picture (watercolour.js): a
   pencil drawing on paper, and the same drawing with its watercolour
   washes, which fades in over it when the car stops. One picture per
   layer, rather than a component per shape. */

/* The watercolour's filters (the pencil's wobble, the washes' bleed and
   blur) are costly to draw, so each recorded picture is painted once
   into an image when the stage is sized, and the animation only moves
   and fades finished images. At most two pixels per point, to keep the
   images' memory in hand. */
const DENSITY = Math.min(2, PixelRatio.get());

function bake(picture, w, h) {
  /* a plain raster surface: an image from a GPU (offscreen) surface drew
     blank on the screen's canvas */
  const surface = Skia.Surface?.Make?.(Math.ceil(w * DENSITY), Math.ceil(h * DENSITY));
  if (!surface) return { picture };
  const canvas = surface.getCanvas();
  canvas.scale(DENSITY, DENSITY);
  canvas.drawPicture(picture);
  surface.flush();
  const shot = surface.makeImageSnapshot();
  /* a copy in ordinary memory, so it can be drawn on the screen's thread */
  return { image: shot.makeNonTextureImage?.() ?? shot };
}

/** One baked picture, filling the stage. */
function Sheet({ art, w, h, z = 0 }) {
  return (
    <View style={[StyleSheet.absoluteFill, { zIndex: z }]} pointerEvents="none">
      <Canvas style={StyleSheet.absoluteFill}>
        {art.image ? (
          <SkImage image={art.image} x={0} y={0} width={w} height={h} fit="fill" />
        ) : (
          <Picture picture={art.picture} />
        )}
      </Canvas>
    </View>
  );
}

/** One depth of the picture: pencil, with the washed version over it. */
function Layer({ art, colour, w, h, z = 0 }) {
  return (
    <View style={[StyleSheet.absoluteFill, { zIndex: z }]} pointerEvents="none">
      <Sheet art={art.ink} w={w} h={h} />
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: colour }]}>
        <Sheet art={art.colour} w={w} h={h} />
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
    const pencil = (list) => bake(recordPencil(list, u, w, h), w, h);
    const wash = (list) => bake(recordWash(list, u, w, h), w, h);
    const both = (list) => ({ ink: pencil(list), colour: wash(list) });
    /* cut what stands between the start and the stop into depth bands;
       anything farther than the car's start is always behind it */
    const gStop = stopDepth(SH);
    const start = SIZE[0];
    const far = between.filter((it) => it.g / gStop <= start).map((it) => it.shape);
    const bands = BAND_EDGES.map((edge, k) => {
      const lo = k ? BAND_EDGES[k - 1] : start;
      const shapes = between.filter((it) => it.g / gStop > lo && it.g / gStop <= edge).map((it) => it.shape);
      return { at: Math.max(0, reached(edge)), ink: pencil(shapes) };
    });
    return {
      w,
      h,
      backInk: pencil([...back, ...far]),
      bands,
      /* in colour, the car has stopped: everything is behind it */
      backColour: wash([...back, ...between.map((it) => it.shape)]),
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
  /* the stacking, back to front; a band's place changes as the car
     passes it, without the band being drawn again */
  const Z = { back: 0, behind: 10, washBack: 40, car: 50, ahead: 60, mid: 80, front: 90 };
  const { w, h } = scene;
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
          <Sheet art={scene.backInk} w={w} h={h} z={Z.back} />
          {scene.bands.map((b, k) => (
            <Sheet key={`band${k}`} art={b.ink} w={w} h={h} z={(k < behind ? Z.behind : Z.ahead) + k} />
          ))}
          <Animated.View style={[StyleSheet.absoluteFill, { zIndex: Z.washBack, opacity: sceneColour }]} pointerEvents="none">
            <Sheet art={scene.backColour} w={w} h={h} />
          </Animated.View>
          <Animated.View
            style={[
              StyleSheet.absoluteFill,
              { zIndex: Z.car, transformOrigin: origin, transform: [{ translateY: rattle }, { scale: size }] },
            ]}
          >
            <Layer art={scene.car} colour={carColour} w={w} h={h} />
          </Animated.View>
          {/* the nearer poles' uprights, over the car's side and wheels */}
          <Layer art={scene.mid} colour={sceneColour} w={w} h={h} z={Z.mid} />
          <Layer art={scene.front} colour={sceneColour} w={w} h={h} z={Z.front} />
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { position: "absolute", left: 0, right: 0, top: 0, overflow: "hidden" },
});
