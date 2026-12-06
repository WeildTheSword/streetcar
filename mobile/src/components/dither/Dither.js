import { useEffect, useMemo, useState } from "react";
import { AccessibilityInfo, StyleSheet, View } from "react-native";
import { Canvas, Fill, Shader, Skia } from "@shopify/react-native-skia";

/* ══ Dither ═══════════════════════════════════════════════
   An ordered-dither picture drawn on the GPU, after the look of Paper's
   Dithering shader (@paper-design/shaders-react), which cult-ui's
   hero-dithering uses: the view is cut into square dots, a scene gives
   each dot a tone from 0 to 1, and a 4x4 Bayer matrix turns that tone into
   a dot lit or not, so smooth light becomes a field of evenly spread dots.

   It runs as a Skia runtime shader (SkSL, which reads like GLSL). The
   first version used expo-gl, which drew nothing at all in the iOS
   Simulator, even for a plain circle; Skia draws through Metal there and
   on Android through its own GPU backend.

   This component is only the plumbing: the dots, the Bayer threshold, the
   capsule the picture sits in, the colours and the clock. What is drawn
   comes in as `scene`, shader code that defines

       float scene(vec2 p, float t)

   with p.y from -1 at the bottom to 1 at the top, p.x from -aspect to
   aspect (so a circle stays round), t in seconds times `speed`, and the
   tone returned. The helpers in PRELUDE are there for scenes to use. */

const PRELUDE = `

float sdBox(vec2 p, vec2 b) {
  vec2 d = abs(p) - b;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}
float sdRoundBox(vec2 p, vec2 b, float r) {
  return sdBox(p, b - vec2(r)) - r;
}
float sdCircle(vec2 p, float r) {
  return length(p) - r;
}
float sdSegment(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * h);
}
float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fill(float d, float soft) {
  return 1.0 - smoothstep(-soft, soft, d);
}
`;

/* the Bayer threshold, worked out rather than looked up: the 2x2 matrix is
   fract(x/2 + y*y*3/4), and the 4x4 is the 2x2 of the half-size cell, a
   quarter as strong, over the 2x2. Skia hands main the point being drawn,
   in points from the top left. */
const MAIN = `
uniform float2 u_res;
uniform float u_time;
uniform float u_px;
uniform float3 u_front;
uniform float3 u_back;
uniform float3 u_page;
uniform float u_capsule;
uniform float u_fit;
uniform float u_clear;

float bayer2(vec2 a) {
  a = floor(a);
  return fract(a.x / 2.0 + a.y * a.y * 0.75);
}
float bayer4(vec2 a) {
  return bayer2(0.5 * a) * 0.25 + bayer2(a);
}

half4 main(float2 pos) {
  vec2 cell = floor(pos / u_px);
  vec2 centre = (cell + 0.5) * u_px;
  vec2 p = vec2(centre.x / u_res.x * 2.0 - 1.0, 1.0 - centre.y / u_res.y * 2.0);
  float aspect = u_res.x / u_res.y;
  p.x *= aspect;
  /* a view narrower than the scene: zoom out until u_fit of it shows
     either side of the centre, and let the top and bottom run past 1 */
  float zoom = max(1.0, u_fit / aspect);
  p *= zoom;

  /* the capsule: as wide as the view, its ends half-circles */
  float inside = 1.0;
  if (u_capsule > 0.5) {
    float r = aspect * 0.98;
    vec2 q = vec2(p.x, max(abs(p.y) - (0.99 - r), 0.0));
    inside = step(length(q), r);
  }

  float tone = clamp(scene(p, u_time), 0.0, 1.0);
  /* the bottom u_clear of the view fades to blank, for words to sit on */
  if (u_clear > 0.0) {
    float down = centre.y / u_res.y;
    tone *= 1.0 - smoothstep(1.0 - u_clear - 0.08, 1.0 - u_clear, down);
  }
  /* nothing at all where the tone is nil (or not a number, which a scene
     can make far outside the area it was drawn for): on the GPU a bare
     step() lit one dot in every sixteen there */
  float lit = tone > 0.002 ? step(bayer4(cell) + 0.001, tone) : 0.0;
  vec3 colour = mix(u_back, u_front, lit);
  return half4(half3(mix(u_page, colour, inside)), 1.0);
}
`;

/* the moment Reduce Motion holds on: scenes are asked to look right here */
const STILL_T = 2.5;
/* about 30 frames a second, like the ASCII streetcar */
const FRAME_MS = 33;
/* the longest a single tick may move the clock */
const MAX_STEP_MS = 100;
/* from the canvas being mounted to its first frame showing: the shader
   is built on first draw, which takes a moment on a phone */
const FIRST_FRAME_MS = 250;

function rgb(hex) {
  const n = parseInt(hex.replace("#", "").slice(0, 6), 16);
  return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

/** A dithered `scene` filling its box, inside a capsule unless `capsule` is
 *  false. `fit`, if set, is how far either side of the centre (in scene
 *  units, where the height is 2) must stay in view on a tall, narrow box.
 *  `clear`, if set, is the share of the box's height at the bottom left
 *  blank. `onStart` is called each time the clock starts running, which is
 *  once the picture is on screen. */
export function Dither({
  scene,
  style,
  colorFront = "#000000",
  colorBack = "#ffffff",
  colorPage = "#ffffff",
  pxSize = 2,
  speed = 1,
  capsule = true,
  paused = false,
  label = "A streetcar drawn in dots",
  period = 0,
  fit = 0,
  clear = 0,
  onStart,
}) {
  /* compiled once per scene; null (and an error in the log) if it does not */
  const effect = useMemo(
    () => Skia.RuntimeEffect.Make(`${PRELUDE}\n${scene}\n${MAIN}`),
    [scene],
  );
  const [size, setSize] = useState(null);
  /* null until the system says whether to hold still */
  const [still, setStill] = useState(null);
  const [t, setT] = useState(0);
  /* the canvas is on screen: the clock waits for it, so a scene's first
     seconds are not spent while the GPU is still building the shader */
  const [shown, setShown] = useState(false);

  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((on) => alive && setStill(on))
      .catch(() => alive && setStill(false));
    const sub = AccessibilityInfo.addEventListener?.(
      "reduceMotionChanged",
      setStill,
    );
    return () => {
      alive = false;
      sub?.remove?.();
    };
  }, []);

  /* the clock only runs while playing, so pausing and resuming does not
     jump; a scene that repeats every `period` seconds is wound back by
     whole periods, which keeps the shader's float time small */
  useEffect(() => {
    if (still !== false || paused || !shown) return undefined;
    onStart?.();
    let last = Date.now();
    const id = setInterval(() => {
      const now = Date.now();
      /* a stall (the JS thread busy, the app in the background) is not
         played as a jump: no tick moves the clock more than MAX_STEP */
      const step = (Math.min(now - last, MAX_STEP_MS) / 1000) * speed;
      last = now;
      setT((was) => (period > 0 ? (was + step) % period : was + step));
    }, FRAME_MS);
    return () => clearInterval(id);
  }, [still, paused, speed, period, shown, onStart]);

  const ready = effect && size && still !== null;
  useEffect(() => {
    if (!ready) return undefined;
    const id = setTimeout(() => setShown(true), FIRST_FRAME_MS);
    return () => clearTimeout(id);
  }, [ready]);
  return (
    <View
      style={[styles.box, style]}
      onLayout={(e) =>
        setSize({
          w: e.nativeEvent.layout.width,
          h: e.nativeEvent.layout.height,
        })
      }
      accessible
      accessibilityRole="image"
      accessibilityLabel={label}
    >
      {ready && (
        <Canvas style={StyleSheet.absoluteFill}>
          <Fill>
            <Shader
              source={effect}
              uniforms={{
                u_res: [size.w, size.h],
                u_time: still ? STILL_T : t,
                u_px: pxSize,
                u_front: rgb(colorFront),
                u_back: rgb(colorBack),
                u_page: rgb(colorPage),
                u_capsule: capsule ? 1 : 0,
                u_fit: fit,
                u_clear: clear,
              }}
            />
          </Fill>
        </Canvas>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { overflow: "hidden" },
});
