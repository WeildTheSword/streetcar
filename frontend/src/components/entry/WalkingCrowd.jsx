import { useCallback, useEffect, useRef, useState } from "react";
import { COLOUR_MS } from "./WelcomeScene";
import { PICTURE_H, PICTURE_W, crossSeconds, crossingAt, firstCast, recast, seeded, stepSeconds } from "./crowd";

/* ══ WalkingCrowd ══════════════════════════════════════════
   People along the bottom of a panel, behind everything, as the phone's
   Crowd (mobile/src/components/crowd/Crowd.js) deals them: one walk per
   slot, each slot with its own depth, drawn back to front so nearer people
   stand in front of farther ones. Until `walking` they stand still in one
   even row across the stage (SCRUM-172); then they walk on from where they
   stand, and a new person is dealt into a slot when its walker has crossed. The crossing and the steps
   are CSS animations (index.css, .entry-walker), so they run off the main
   thread; under prefers-reduced-motion they stay paused. Until `warm` they
   are plain line art; then their colours come up over COLOUR_MS. */

const byId = (pictures) =>
  Object.fromEntries(
    Object.entries(pictures).map(([path, src]) => [Number(path.match(/(\d+)\.png$/)[1]), src]),
  );
/* everyone the phone lets walk by, in colour (scripts/bake_entry_art.py) */
const COLOURED = byId(import.meta.glob("../../assets/entry/walkers/peep-*.png", { eager: true, import: "default" }));
/* the same people before they are coloured, black lines on white */
const PLAIN = byId(import.meta.glob("../../assets/peeps/peep-*.png", { eager: true, import: "default" }));
const WALKERS = Object.keys(COLOURED).map(Number);
/* the seed of the opening line-up; a different one deals a different fixed crowd */
const LINEUP_SEED = 172;

/**
 * `count` people `height` px tall along the bottom of whatever holds it,
 * standing until `walking`, black and white until `warm`.
 */
export function WalkingCrowd({ count = 12, height = 190, walking = false, warm = false, className = "" }) {
  const stage = useRef(null);
  const [stageW, setStageW] = useState(720);
  /* the opening line-up is fixed: the same people, places, ways, depths and
     steps on every visit (SCRUM-183); only those dealt in later are random */
  const [opening] = useState(() => {
    const random = seeded(LINEUP_SEED + count);
    const cast = firstCast(WALKERS, count, random);
    return { cast, draws: cast.map(() => random()), phases: cast.map(() => random()) };
  });
  const [walks, setWalks] = useState(opening.cast);
  /* each slot's depth and where in its step its walker starts, dealt once */
  const { draws, phases } = opening;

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
    .map((r, slot) => ({ slot, sink: (0.3 - 0.2 * r * r) * height }))
    .sort((a, b) => a.sink - b.sink);

  return (
    <div
      ref={stage}
      aria-hidden
      data-testid="walking-crowd"
      className={`pointer-events-none overflow-hidden ${walking ? "" : "entry-crowd--still"} ${className}`}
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
                animationDelay: `${-crossingAt(walk, stageW, width) * cross}s`,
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
                <img src={PLAIN[walk.person]} alt="" className="absolute inset-0 size-full" />
                <img
                  src={COLOURED[walk.person]}
                  alt=""
                  data-testid="in-colour"
                  className="absolute inset-0 size-full transition-opacity ease-out"
                  style={{ opacity: warm ? 1 : 0, transitionDuration: `${COLOUR_MS}ms` }}
                />
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
