import { useEffect, useId, useRef, useState } from "react";
import { AccessibilityInfo, AppState, View } from "react-native";
import Svg, { ClipPath, Defs, G, Path, Rect } from "react-native-svg";
import { CUBE, createDirector, eyePair, restingFace, springStep } from "./eyes";

/* her colours: a dawn-lit body and dark eyes */
const BODY = "#efa25e";
const EYES = "#1e1b18";

/* the eyes facing forward, lids open: how she is drawn before the first frame, and for good under Reduce Motion */
const FORWARD = eyePair(0, 0, 1);

/* translate(cx cy) rotate(tilt), as the column-major matrix react-native-svg takes */
const placement = (eye) => {
  const a = (eye.tilt * Math.PI) / 180;
  return [Math.cos(a), Math.sin(a), -Math.sin(a), Math.cos(a), eye.cx, eye.cy];
};

/** Writes one eye to its group and rect without a render. */
function draw(group, rect, eye) {
  try {
    group?.setNativeProps({ matrix: placement(eye), opacity: eye.opacity });
    rect?.setNativeProps({ x: -eye.w / 2, y: -eye.h / 2, width: eye.w, height: eye.h, rx: eye.r, ry: eye.r });
  } catch {
    /* a renderer without native props (tests) keeps the first drawing */
  }
}

/**
 * Dawn, the guide (SCRUM-162): Michael's Watcher with the Cube body and Slant
 * eyes. Her eyes never follow a finger: they run the director's script
 * (eyes.js), idle glances and blinks, a settle each time `cue` changes, and a
 * glance `toward` the thing she is talking about. The frame loop writes
 * straight to the SVG through refs, never through React state, and runs only
 * while she is `active` on screen and the app is in the foreground. Under
 * Reduce Motion it never starts: she faces forward and does not blink.
 */
export function Dawn({ size = 100, follow = 60, bounce = 30, cue = 0, toward = null, active = true }) {
  const clip = `dawn-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const groups = [useRef(null), useRef(null)];
  const rects = [useRef(null), useRef(null)];
  const [director] = useState(() => createDirector({ follow }));
  const [still, setStill] = useState(null);
  const [foreground, setForeground] = useState(AppState.currentState !== "background");

  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((on) => alive && setStill(on))
      .catch(() => alive && setStill(false));
    const sub = AppState.addEventListener("change", (state) => setForeground(state === "active"));
    return () => {
      alive = false;
      sub.remove();
    };
  }, []);

  /* a new line: settle, then glance at what it is about (read as numbers, so
     a fresh object with the same direction is not a new line) */
  const gx = toward?.x ?? 0;
  const gy = toward?.y ?? 0;
  useEffect(() => {
    director.say(Date.now(), { x: gx, y: gy });
  }, [director, cue, gx, gy]);

  const [left, right] = groups;
  const [leftRect, rightRect] = rects;
  useEffect(() => {
    if (still !== false || !active || !foreground) return undefined;
    const face = restingFace();
    const nodes = [left.current, leftRect.current, right.current, rightRect.current];
    let last = null;
    let frame = 0;
    const tick = (time) => {
      const dt = last === null ? 1 : (time - last) / (1000 / 60);
      last = time;
      const { tx, ty, lid } = director.frame(Date.now());
      face.tx = tx;
      face.ty = ty;
      springStep(face, dt, bounce);
      const [a, b] = eyePair(face.x, face.y, lid);
      draw(nodes[0], nodes[1], a);
      draw(nodes[2], nodes[3], b);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      /* stopped: back to facing forward, so she never freezes mid-blink */
      draw(nodes[0], nodes[1], FORWARD[0]);
      draw(nodes[2], nodes[3], FORWARD[1]);
    };
  }, [still, active, foreground, director, bounce, left, right, leftRect, rightRect]);

  const px = Math.min(180, Math.max(16, size));
  return (
    <View testID="dawn" pointerEvents="none" accessible accessibilityRole="image" accessibilityLabel="Dawn, your guide" style={{ width: px, height: px }}>
      <Svg width={px} height={px} viewBox="0 0 100 100">
        <Defs>
          <ClipPath id={clip}>
            <Path d={CUBE} />
          </ClipPath>
        </Defs>
        <Path testID="dawn-body" d={CUBE} fill={BODY} />
        <G clipPath={`url(#${clip})`}>
          {FORWARD.map((eye, i) => (
            <G key={i} ref={groups[i]} transform={placement(eye)} opacity={eye.opacity}>
              <Rect
                ref={rects[i]}
                testID={i === 0 ? "dawn-eye-left" : "dawn-eye-right"}
                x={-eye.w / 2}
                y={-eye.h / 2}
                width={eye.w}
                height={eye.h}
                rx={eye.r}
                ry={eye.r}
                fill={EYES}
              />
            </G>
          ))}
        </G>
      </Svg>
    </View>
  );
}
