import { useCallback, useEffect, useRef, useState } from "react";
import { PICTURE_H, PICTURE_W, crossSeconds, firstCast, recast, stepSeconds } from "./crowd";

/* ══ WalkingCrowd ══════════════════════════════════════════
   People walking by along the bottom of a panel, behind everything, as the
   phone's Crowd (mobile/src/components/crowd/Crowd.js) walks them: one walk
   per slot, each slot with its own depth, drawn back to front so nearer
   people pass in front of farther ones, and a new person dealt into a slot
   when its walker has crossed. The crossing and the steps are CSS
   animations (index.css, .entry-walker), so they run off the main thread;
   under prefers-reduced-motion they are paused, everyone standing where
   their walk had got to. */

const byId = (pictures) =>
  Object.entries(pictures).map(([path, src]) => ({ id: Number(path.match(/(\d+)\.png$/)[1]), src }));
/* everyone the phone lets walk by, in colour (scripts/bake_entry_art.py) */
const WALKERS = byId(import.meta.glob("../../assets/entry/walkers/peep-*.png", { eager: true, import: "default" }));

/** `count` people `height` px tall walking by along the bottom of whatever holds it. */
export function WalkingCrowd({ count = 12, height = 190, className = "", style }) {
  const stage = useRef(null);
  const [stageW, setStageW] = useState(720);
  const [walks, setWalks] = useState(() => firstCast(WALKERS, count));
  /* each slot's depth and where in its step its walker starts, dealt once */
  const [draws] = useState(() => walks.map(() => Math.random()));
  const [phases] = useState(() => walks.map(() => Math.random()));

  useEffect(() => {
    const el = stage.current;
    if (!el || typeof ResizeObserver === "undefined") return undefined;
    const watch = new ResizeObserver(([entry]) => setStageW(entry.contentRect.width || 720));
    watch.observe(el);
    return () => watch.disconnect();
  }, []);

  const arrive = useCallback((slot) => setWalks((now) => recast(now, slot, WALKERS)), []);

  const width = (PICTURE_W * height) / PICTURE_H;
  /* depth: most of them low, a few further back and higher, nearest last */
  const order = draws
    .map((r, slot) => ({ slot, sink: (0.42 - 0.26 * r * r) * height }))
    .sort((a, b) => a.sink - b.sink);

  return (
    <div
      ref={stage}
      aria-hidden
      data-testid="walking-crowd"
      className={`pointer-events-none overflow-hidden ${className}`}
      style={style}
    >
      {order.map(({ slot, sink }) => {
        const walk = walks[slot];
        const cross = crossSeconds(stageW, height, walk.speed);
        return (
          <div
            key={slot}
            className="absolute inset-x-0"
            style={{ bottom: -sink, height, transform: walk.dir < 0 ? "scaleX(-1)" : undefined }}
          >
            <div
              key={walk.key}
              data-testid="walker"
              className="entry-walker absolute inset-0"
              style={{
                "--w": `${width}px`,
                animationDuration: `${cross}s`,
                animationDelay: `${-walk.progress * cross}s`,
              }}
              onAnimationEnd={(event) => event.target === event.currentTarget && arrive(slot)}
            >
              <div
                className="entry-step absolute top-0 right-full h-full"
                style={{
                  width,
                  animationDuration: `${stepSeconds(walk.speed)}s`,
                  animationDelay: `${-phases[slot] * stepSeconds(walk.speed)}s`,
                }}
              >
                <img src={walk.person.src} alt="" className="size-full" />
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
