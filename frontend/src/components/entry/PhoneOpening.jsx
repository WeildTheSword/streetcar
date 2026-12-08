import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import logo from "@/assets/entry/streetcar-logo.png";
import wordcar from "@/assets/entry/streetcar-wordcar.png";
import {
  CAR_H,
  CAR_W,
  CROWD_H,
  DROP,
  ECHO_COUNT,
  END_MS,
  OPENING_GONE_AT,
  PERSON_H,
  PERSON_W,
  REVEAL_AT,
  WORD_H,
  WORDS,
  castFor,
  frameAt,
  markOpeningPlayed,
  openingPlayed,
  sizesFor,
} from "./openingTimeline";

/* ══ PhoneOpening ══════════════════════════════════════════
   The welcome on a phone-width screen (SCRUM-234): the Streetcar phone app's
   opening, played as the phone plays it (openingTimeline.js has the timeline),
   ending on the phone's own last frame, and then its two ways on, which lead
   to the website's own sign-in and create-account forms. The moving parts
   are painted straight onto the page a frame at a time, off React's renders.
   Under reduced motion, or coming back to it in the same visit, it opens on
   its last frame. */

const byId = (pictures) =>
  Object.fromEntries(
    Object.entries(pictures).map(([path, src]) => [Number(path.match(/(\d+)\.png$/)[1]), src]),
  );
/* the people as drawn, and the masks their skin is coloured through */
const PLAIN = byId(import.meta.glob("../../assets/peeps/peep-*.png", { eager: true, import: "default" }));
const SKIN = byId(import.meta.glob("../../assets/peeps/tint/skin-*.png", { eager: true, import: "default" }));

const reducedMotion = () => Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
const now = () => performance.now();
const windowSize = () => ({ width: window.innerWidth || 390, height: window.innerHeight || 844 });

/* when, ms from the start, each part of the page comes into play */
const STAGES = [OPENING_GONE_AT, REVEAL_AT, END_MS];
const GONE = 1;
const REVEALED = 2;

/** The phone's opening, then Get started and I already have an account. */
export function PhoneOpening() {
  const navigate = useNavigate();
  const [reduced] = useState(reducedMotion);
  /* straight to the last frame: under reduced motion, or seen already this visit */
  const [still] = useState(() => reduced || openingPlayed());
  /* how far it has got: 0 the opening line, then GONE, REVEALED and over */
  const [stage, setStage] = useState(still ? STAGES.length : 0);
  const [screen, setScreen] = useState(windowSize);
  /* the panel the two ways on sit in, the crowd standing right on top of it:
     the phone's designed height until it is measured */
  const [panelH, setPanelH] = useState(174);
  const cast = useMemo(() => castFor(screen.width), [screen.width]);
  const { size, big, head } = sizesFor(screen.width);

  /* every moving part, by name, and the time last painted */
  const parts = useRef({});
  const part = (name) => (element) => {
    parts.current[name] = element;
  };
  const shownAt = useRef(still ? END_MS : 0);
  const start = useRef(null);

  const paint = useCallback(
    (T) => {
      const f = frameAt(T, { ...screen, cast });
      const set = (name, { opacity, transform }) => {
        const element = parts.current[name];
        if (!element) return;
        element.style.opacity = opacity;
        element.style.transform = transform;
      };
      f.words.forEach((s, i) => set(`word${i}`, s));
      f.echoes.forEach((s, i) => set(`echo${i}`, s));
      f.puffs.forEach((s, i) => set(`puff${i}`, s));
      f.people.forEach((s, i) => set(`person${i}`, s));
      for (const name of ["today", "opening", "word", "car", "fall", "line1", "line2", "panel"]) set(name, f[name]);
      set("name", f.brand);
      set("crowd", f.brand);
      if (parts.current.row) parts.current.row.style.transform = f.along;
      cast.forEach((_, i) => {
        if (parts.current[`tint${i}`]) parts.current[`tint${i}`].style.opacity = f.colour;
      });
    },
    [screen, cast],
  );
  const painter = useRef(paint);

  /* the frame it is at, painted again whenever the page is laid out anew */
  useLayoutEffect(() => {
    painter.current = paint;
    paint(shownAt.current);
  }, [paint, stage, panelH]);

  useEffect(() => {
    markOpeningPlayed();
    const resize = () => setScreen(windowSize());
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, []);

  /* the play itself: a frame at a time until the end, and the stages on their timers */
  useEffect(() => {
    if (still) return undefined;
    start.current ??= now();
    let frame = 0;
    const tick = () => {
      const T = Math.min(END_MS, now() - start.current);
      shownAt.current = T;
      painter.current(T);
      if (T < END_MS) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    const timers = STAGES.map((at, i) =>
      setTimeout(() => setStage((was) => Math.max(was, i + 1)), Math.max(0, at - (now() - start.current))),
    );
    return () => {
      cancelAnimationFrame(frame);
      timers.forEach(clearTimeout);
    };
  }, [still]);

  /* the panel's height, as laid out */
  const panel = useRef(null);
  useLayoutEffect(() => {
    const element = panel.current;
    if (!element) return undefined;
    const measure = () => element.offsetHeight > 0 && setPanelH(element.offsetHeight);
    measure();
    if (typeof ResizeObserver === "undefined") return undefined;
    const watch = new ResizeObserver(measure);
    watch.observe(element);
    return () => watch.disconnect();
  }, []);

  /* STREETCAR as large as fits between the screen's sides, 46px at most */
  useLayoutEffect(() => {
    const word = parts.current.word;
    if (!word) return;
    word.style.fontSize = "46px";
    const natural = word.offsetWidth;
    const room = screen.width - 40;
    word.style.fontSize = `${natural > room ? (46 * room) / natural : 46}px`;
  }, [screen.width]);

  const revealed = stage >= REVEALED;
  const word = (i) => (
    <span key={WORDS[i]} ref={part(`word${i}`)} data-testid="headline-word" className="inline-block" style={{ opacity: 0 }}>
      {WORDS[i]}
    </span>
  );

  return (
    <main
      data-testid="phone-opening"
      data-stage={stage}
      className="relative h-dvh overflow-hidden bg-canvas text-ink"
      style={{ paddingTop: "env(safe-area-inset-top)", paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      <div className="relative h-full">
        {/* the headline */}
        <div aria-hidden={!revealed} inert={!revealed} className="pointer-events-none absolute inset-0 px-6 pt-[83px]">
          <h1
            className="mt-[74px] font-extrabold tracking-[-1px] whitespace-nowrap"
            style={{ fontSize: head, lineHeight: `${head + 2}px` }}
          >
            <span className="sr-only">Find your path to the right job</span>
            <span aria-hidden ref={part("line1")} className="block" style={{ opacity: 0 }}>
              FIND YOUR PATH
            </span>
            <span aria-hidden ref={part("line2")} className="block" style={{ opacity: 0 }}>
              TO THE <span className="underline">RIGHT</span> JOB.
            </span>
          </h1>
        </div>

        {/* the name over the crowd's heads: first the word, squashed flat by the streetcar landing on it */}
        <div
          aria-hidden
          ref={part("name")}
          className="pointer-events-none absolute inset-x-0 flex flex-col items-center px-5"
          style={{ bottom: panelH + CROWD_H - 24, opacity: 0 }}
        >
          <span
            ref={part("word")}
            data-testid="streetcar-word"
            className="block font-extrabold whitespace-nowrap"
            style={{ height: WORD_H, lineHeight: `${WORD_H}px`, letterSpacing: 9, paddingLeft: 9 }}
          >
            STREETCAR
          </span>
          {[-1, 1].map((side) =>
            [0, 1].map((k) => (
              <span
                key={`${side}${k}`}
                ref={part(`puff${(side + 1) + k}`)}
                className="absolute h-[3px] w-5 rounded-[2px] bg-ink"
                style={{ [side < 0 ? "left" : "right"]: 14 + k * 10, top: WORD_H - 8 - k * 14, opacity: 0 }}
              />
            )),
          )}
        </div>

        {/* the streetcar with its name down the side, springing up from the word */}
        <img
          src={wordcar}
          alt="Streetcar"
          ref={part("car")}
          className="pointer-events-none absolute max-w-none"
          style={{ bottom: panelH + CROWD_H - 71, left: (screen.width - 390) / 2 + 10, width: CAR_W, height: CAR_H, opacity: 0 }}
        />

        {/* the streetcar falling onto the word */}
        <img
          src={logo}
          alt=""
          ref={part("fall")}
          className="pointer-events-none absolute max-w-none object-contain"
          style={{ bottom: panelH + CROWD_H - 24 + WORD_H - 6, left: "calc(50% - 75px)", width: 150, height: 51, opacity: 0 }}
        />

        {/* the crowd, walking by above the two ways on, the six stopping as the streetcar lands */}
        <div
          aria-hidden
          ref={part("crowd")}
          className="pointer-events-none absolute inset-x-0 overflow-hidden"
          style={{ bottom: panelH, height: CROWD_H, opacity: 0 }}
        >
          <div ref={part("row")} className="absolute inset-0">
            {cast.map((who, i) => (
              <div
                key={who.id}
                ref={part(`person${i}`)}
                data-testid={who.stops ? "stopping-person" : "passing-person"}
                className="absolute"
                style={{ left: who.left, top: DROP, width: PERSON_W, height: PERSON_H }}
              >
                <img src={PLAIN[who.id]} alt="" className="absolute inset-0 size-full max-w-none" />
                {who.skin && (
                  <div
                    ref={part(`tint${i}`)}
                    data-testid="skin"
                    className="absolute inset-0"
                    style={{
                      backgroundColor: who.skin,
                      maskImage: `url(${SKIN[who.id]})`,
                      WebkitMaskImage: `url(${SKIN[who.id]})`,
                      maskSize: "100% 100%",
                      WebkitMaskSize: "100% 100%",
                      opacity: 0,
                    }}
                  />
                )}
              </div>
            ))}
          </div>
        </div>

        {/* the two ways on, surging up as the streetcar lands */}
        <div
          ref={(element) => {
            panel.current = element;
            parts.current.panel = element;
          }}
          data-testid="ways-on"
          aria-hidden={!revealed}
          inert={!revealed}
          className="absolute inset-x-0 bottom-0 flex flex-col gap-3 bg-canvas px-6 pt-4 pb-7"
          style={{ opacity: 0 }}
        >
          <div className="relative overflow-hidden rounded-[14px]">
            <button
              type="button"
              onClick={() => navigate("/create-account")}
              className="flex min-h-[46px] w-full items-center justify-center rounded-[14px] bg-ink py-[17px] text-[15px] leading-[18px] font-semibold text-white outline-none transition-transform focus-visible:ring-3 focus-visible:ring-ring/40 active:scale-[0.96]"
            >
              Get started
            </button>
            {!reduced && <Shine />}
          </div>
          <button
            type="button"
            onClick={() => navigate("/sign-in")}
            className="flex min-h-[46px] w-full items-center justify-center rounded-[14px] border-[1.5px] border-[#e2e1dc] bg-surface py-[17px] text-[15px] leading-[18px] font-semibold text-ink outline-none transition-transform focus-visible:ring-3 focus-visible:ring-ring/40 active:scale-[0.96]"
          >
            I already have an account
          </button>
          <p className="max-w-[300px] text-[16px] leading-[23px] text-muted-ink">
            Courses, skills and advisors for Tulane students, in one place.
          </p>
        </div>

        {/* over everything until the welcome is in: the opening line */}
        {stage < GONE && (
          <div
            ref={part("opening")}
            data-testid="opening-line"
            role="heading"
            aria-level={1}
            aria-label="Your career starts today"
            className="pointer-events-none absolute inset-0 font-extrabold"
          >
            <div aria-hidden className="absolute inset-0 flex flex-col items-center justify-center px-6">
              <div className="flex items-center" style={{ fontSize: size, lineHeight: `${size * 1.05}px` }}>
                {word(0)}
                <span style={{ width: size * 0.3 }} />
                {word(1)}
              </div>
              <div className="flex items-center" style={{ fontSize: size, lineHeight: `${size * 1.05}px` }}>
                {word(2)}
              </div>
            </div>
            <div aria-hidden className="absolute inset-0 flex flex-col items-center justify-center px-6">
              <div className="relative text-center whitespace-nowrap" style={{ fontSize: big, lineHeight: `${big * 1.05}px` }}>
                {Array.from({ length: ECHO_COUNT }, (_, i) => (
                  <span key={i} ref={part(`echo${i}`)} className="absolute inset-x-0 top-0" style={{ opacity: 0 }}>
                    TODAY.
                  </span>
                ))}
                <span ref={part("today")} className="relative block" style={{ opacity: 0 }}>
                  TODAY.
                </span>
              </div>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}

/* the band of light's stripes, how bright each is of 0.3 */
const STRIPES = [0.25, 0.6, 1, 0.6, 0.25];
const SWEEP_MS = 1200;
const SHINE_PAUSE_MS = 500;

/**
 * A skewed band of light sweeping over Get started every so often, as the
 * phone's Shine (after animate-ui's): 1.2 s across, then half a second's rest.
 * It is decorative, so reduced motion leaves it out.
 */
function Shine() {
  const band = useRef(null);
  useEffect(() => {
    const element = band.current;
    const width = element?.parentElement?.offsetWidth ?? 0;
    if (!element?.animate || width === 0) return undefined;
    const w = Math.max(40, width * 0.35);
    element.style.width = `${w}px`;
    const from = `translateX(${-w * 1.5}px) skewX(-15deg)`;
    const to = `translateX(${width + w * 0.5}px) skewX(-15deg)`;
    const sweep = element.animate(
      [
        { transform: from, offset: 0, easing: "cubic-bezier(0.4, 0, 0.2, 1)" },
        { transform: to, offset: SWEEP_MS / (SWEEP_MS + SHINE_PAUSE_MS) },
        { transform: to, offset: 1 },
      ],
      { duration: SWEEP_MS + SHINE_PAUSE_MS, iterations: Infinity },
    );
    return () => sweep.cancel();
  }, []);
  return (
    <span
      ref={band}
      aria-hidden
      data-testid="shine"
      className="pointer-events-none absolute -top-2.5 -bottom-2.5 left-0 flex"
      style={{ transform: "translateX(-200%)" }}
    >
      {STRIPES.map((k, i) => (
        <span key={i} className="h-full flex-1 bg-white" style={{ opacity: 0.3 * k }} />
      ))}
    </span>
  );
}
