import { useEffect, useMemo, useRef } from "react";

const COUNT = 30;
/** The width of the sidebar the petals stay out of, used until the layer has been measured. */
const SIDEBAR = 240;

/** A small repeatable sequence, so the same petals fall on every visit. */
function seeded(seed) {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

function makePetals() {
  const next = seeded(194);
  return Array.from({ length: COUNT }, () => ({
    x: next(),
    y: next(),
    depth: 0.6 + next() * 1,
    turn: next() * 360,
    width: 24 + Math.round(next() * 21),
    height: 16 + Math.round(next() * 11),
    opacity: 0.75 + next() * 0.25,
  }));
}

const wantsStillness = () =>
  typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/**
 * White magnolia petals falling over the main column only, fixed to the
 * window beside the sidebar and deaf to the pointer. Scrolling pushes them down the screen and they drift
 * on their own. Nothing is drawn for a visitor who asks for reduced motion.
 */
export function MagnoliaPetals() {
  const still = wantsStillness();
  const petals = useMemo(() => makePetals(), []);
  const refs = useRef([]);
  const layerRef = useRef(null);

  useEffect(() => {
    if (still) return undefined;
    let loopFrame = 0;
    let scrollFrame = 0;
    let queued = false;
    const started = performance.now();

    function draw() {
      queued = false;
      const scrolled = window.scrollY || 0;
      const seconds = (performance.now() - started) / 1000;
      const width = layerRef.current?.clientWidth || window.innerWidth - SIDEBAR;
      const span = window.innerHeight + 400;
      petals.forEach((petal, index) => {
        const node = refs.current[index];
        if (!node) return;
        const fall = petal.y * span + scrolled * 1.4 * petal.depth + seconds * 40 * petal.depth;
        const top = (((fall % span) + span) % span) - 200;
        const left = petal.x * width + Math.sin((scrolled + seconds * 60) / 140 * petal.depth + petal.turn) * 40;
        const angle = petal.turn + scrolled * 0.6 * petal.depth + seconds * 30;
        node.style.transform = `translate(${left}px, ${top}px) rotate(${angle}deg)`;
      });
    }

    function schedule() {
      if (queued) return;
      queued = true;
      scrollFrame = requestAnimationFrame(draw);
    }

    function loop() {
      draw();
      loopFrame = requestAnimationFrame(loop);
    }

    window.addEventListener("scroll", schedule, { passive: true });
    loop();
    return () => {
      window.removeEventListener("scroll", schedule);
      cancelAnimationFrame(loopFrame);
      cancelAnimationFrame(scrollFrame);
    };
  }, [still, petals]);

  if (still) return null;
  return (
    <div
      ref={layerRef}
      data-testid="magnolia-petals"
      aria-hidden="true"
      className="pointer-events-none fixed inset-y-0 right-0 left-[240px] z-50 overflow-hidden"
      style={{ filter: "drop-shadow(0 3px 4px rgba(31, 61, 49, 0.18))" }}
    >
      {petals.map((petal, index) => (
        <span
          key={index}
          ref={(node) => {
            refs.current[index] = node;
          }}
          className="absolute top-0 left-0"
          style={{ opacity: petal.opacity }}
        >
          <svg viewBox="0 0 40 24" width={petal.width} height={petal.height}>
            <path d="M2 12 C 10 0, 30 0, 38 12 C 30 24, 10 24, 2 12 Z" fill="#ffffff" stroke="#b9cfc1" strokeWidth="1.6" />
            <path d="M6 12 Q 20 9 34 12" stroke="#e7d9b0" strokeWidth="1" fill="none" />
          </svg>
        </span>
      ))}
    </div>
  );
}
