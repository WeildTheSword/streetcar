import { useEffect, useId, useRef, useState } from "react";
import { CUBE, createDirector, eyePair, restingFace, springStep } from "@/lib/dawnEyes";

/* her colours: a dawn-lit body and dark eyes */
const BODY = "#efa25e";
const EYES = "#1e1b18";

/* the eyes facing forward, lids open: how she is drawn before the first frame, and for good under reduced motion */
const FORWARD = eyePair(0, 0, 1);

const stillness = () =>
  typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

const placement = (eye) => `translate(${eye.cx} ${eye.cy}) rotate(${eye.tilt})`;

/** Writes one eye to its group and rect without a render. */
function draw(group, rect, eye) {
  if (!group || !rect) return;
  group.setAttribute("transform", placement(eye));
  group.setAttribute("opacity", String(eye.opacity));
  rect.setAttribute("x", String(-eye.w / 2));
  rect.setAttribute("y", String(-eye.h / 2));
  rect.setAttribute("width", String(eye.w));
  rect.setAttribute("height", String(eye.h));
  rect.setAttribute("rx", String(eye.r));
}

/**
 * Dawn, the guide (SCRUM-162): Michael's Watcher with the Cube body and Slant
 * eyes. Her eyes never follow the cursor or a tap: they run the director's
 * script (lib/dawnEyes.js), idle glances and blinks, a settle each time `cue`
 * changes, and a glance `toward` the thing she is talking about. The frame
 * loop writes straight to the SVG, never through React state, and runs only
 * while she is on screen and the tab is visible. Under reduced motion it
 * never starts: she faces forward and does not blink.
 */
export function Dawn({ size = 100, follow = 60, bounce = 30, cue = 0, toward = null, className, style }) {
  const clip = `dawn-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const root = useRef(null);
  const leftGroup = useRef(null);
  const rightGroup = useRef(null);
  const leftRect = useRef(null);
  const rightRect = useRef(null);
  const [director] = useState(() => createDirector({ follow }));
  const [still] = useState(stillness);

  /* a new line: settle, then glance at what it is about */
  const gx = toward?.x ?? 0;
  const gy = toward?.y ?? 0;
  useEffect(() => {
    director.say(performance.now(), { x: gx, y: gy });
  }, [director, cue, gx, gy]);

  useEffect(() => {
    if (still || typeof window.requestAnimationFrame !== "function") return undefined;
    const face = restingFace();
    let frame = 0;
    let last = null;
    let onScreen = true;
    let running = false;

    const tick = (time) => {
      const dt = last === null ? 1 : (time - last) / (1000 / 60);
      last = time;
      const { tx, ty, lid } = director.frame(time);
      face.tx = tx;
      face.ty = ty;
      springStep(face, dt, bounce);
      const [a, b] = eyePair(face.x, face.y, lid);
      draw(leftGroup.current, leftRect.current, a);
      draw(rightGroup.current, rightRect.current, b);
      frame = window.requestAnimationFrame(tick);
    };
    const update = () => {
      const go = onScreen && !document.hidden;
      if (go && !running) {
        running = true;
        last = null;
        frame = window.requestAnimationFrame(tick);
      } else if (!go && running) {
        running = false;
        window.cancelAnimationFrame(frame);
      }
    };

    const watcher =
      typeof IntersectionObserver === "function"
        ? new IntersectionObserver(([entry]) => {
            onScreen = entry.isIntersecting;
            update();
          })
        : null;
    if (watcher && root.current) watcher.observe(root.current);
    document.addEventListener("visibilitychange", update);
    update();
    return () => {
      window.cancelAnimationFrame(frame);
      watcher?.disconnect();
      document.removeEventListener("visibilitychange", update);
    };
  }, [still, director, bounce]);

  const px = Math.min(180, Math.max(16, size));
  return (
    <svg
      ref={root}
      role="img"
      aria-label="Dawn, your guide"
      data-testid="dawn"
      viewBox="0 0 100 100"
      width={px}
      height={px}
      className={className}
      style={{ pointerEvents: "none", ...style }}
    >
      <defs>
        <clipPath id={clip}>
          <path d={CUBE} />
        </clipPath>
      </defs>
      <path data-testid="dawn-body" d={CUBE} fill={BODY} />
      <g clipPath={`url(#${clip})`}>
        {FORWARD.map((eye, i) => (
          <g key={i} ref={i === 0 ? leftGroup : rightGroup} transform={placement(eye)} opacity={eye.opacity}>
            <rect
              ref={i === 0 ? leftRect : rightRect}
              data-testid={i === 0 ? "dawn-eye-left" : "dawn-eye-right"}
              x={-eye.w / 2}
              y={-eye.h / 2}
              width={eye.w}
              height={eye.h}
              rx={eye.r}
              fill={EYES}
            />
          </g>
        ))}
      </g>
    </svg>
  );
}
