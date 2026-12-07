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
    // Measured here and on resize, not inside the frame, so a frame never forces a layout.
    let width = layerRef.current?.clientWidth || window.innerWidth - SIDEBAR;
    let span = window.innerHeight + 400;

    function measure() {
      width = layerRef.current?.clientWidth || window.innerWidth - SIDEBAR;
      span = window.innerHeight + 400;
    }

    function draw() {
      queued = false;
      const scrolled = window.scrollY || 0;
      const seconds = (performance.now() - started) / 1000;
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

    // A hidden tab draws nothing: the loop stops and starts again when it is shown.
    function onVisibility() {
      cancelAnimationFrame(loopFrame);
      if (!document.hidden) loop();
    }

    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", measure, { passive: true });
    document.addEventListener("visibilitychange", onVisibility);
    loop();
    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", measure);
      document.removeEventListener("visibilitychange", onVisibility);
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
    >
      {/* the soft shadow is part of each petal's own drawing, so it is painted once with the petal
          and moves with it, instead of a filter on the whole layer that every frame repaints */}
      <svg width="0" height="0" className="absolute">
        <defs>
          <filter id="magnolia-petal-shadow" x="-30%" y="-30%" width="160%" height="190%">
            <feDropShadow dx="0" dy="3" stdDeviation="2" floodColor="#1f3d31" floodOpacity="0.18" />
          </filter>
        </defs>
      </svg>
      {petals.map((petal, index) => (
        <span
          key={index}
          ref={(node) => {
            refs.current[index] = node;
          }}
          className="absolute top-0 left-0 will-change-transform"
          style={{ opacity: petal.opacity }}
        >
          <svg viewBox="0 0 40 24" width={petal.width} height={petal.height} overflow="visible" filter="url(#magnolia-petal-shadow)">
            <path d="M2 12 C 10 0, 30 0, 38 12 C 30 24, 10 24, 2 12 Z" fill="#ffffff" stroke="#b9cfc1" strokeWidth="1.6" />
            <path d="M6 12 Q 20 9 34 12" stroke="#e7d9b0" strokeWidth="1" fill="none" />
          </svg>
        </span>
      ))}
    </div>
  );
}
