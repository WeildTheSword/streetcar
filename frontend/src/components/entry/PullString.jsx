import { useLayoutEffect, useRef, useState } from "react";
import { stringPath } from "./pageTurn";
import { TAG_HOLE, TAG_IN, TAG_R, hitchOf, shownPart } from "./turnOver";

/**
 * The string straight across from the back of the streetcar to the pull tag
 * on the page's right edge (SCRUM-172). On signing in the streetcar pulls it
 * and the page turns over from that edge (turnOver.js). It is drawn over the
 * whole of the page it is put in, which holds the streetcar; the tag sits on
 * the right edge of the part of the page in the window.
 */
export function PullString() {
  const own = useRef(null);
  const [geo, setGeo] = useState(null);

  useLayoutEffect(() => {
    const page = own.current?.parentElement;
    if (!page) return undefined;
    const measure = () => {
      const car = page.querySelector('[data-turn="car"]');
      if (!car) return;
      const shown = shownPart(page);
      const { rect } = shown;
      const from = hitchOf(car, rect);
      setGeo({ from, to: [shown.left + shown.width - rect.left - TAG_IN, from[1]] });
    };
    measure();
    const view = page.ownerDocument.defaultView;
    view.addEventListener("scroll", measure, { passive: true });
    view.addEventListener("resize", measure);
    const watch = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    watch?.observe(page);
    return () => {
      view.removeEventListener("scroll", measure);
      view.removeEventListener("resize", measure);
      watch?.disconnect();
    };
  }, []);

  return (
    <svg
      ref={own}
      aria-hidden
      data-turn="string"
      data-testid="pull-string"
      className="pointer-events-none absolute inset-0 z-[15] size-full overflow-visible"
    >
      {geo && (
        <>
          <path
            d={stringPath(geo.from, geo.to)}
            fill="none"
            stroke="#111"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <circle data-testid="pull-tag" cx={geo.to[0]} cy={geo.to[1]} r={TAG_R} fill="#111" />
          <circle cx={geo.to[0]} cy={geo.to[1]} r={TAG_HOLE} fill="#fff" />
        </>
      )}
    </svg>
  );
}
