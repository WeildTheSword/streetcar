import { useLayoutEffect, useRef } from "react";
import { GROMMET_IN, makeThread } from "./thread";
import { REST_SAG, hitchOf, shownPart } from "./turnOver";

/**
 * The thread from the back of the streetcar across to the grommet near the
 * page's right edge, hanging a little while the page is still (SCRUM-172).
 * On signing in the streetcar pulls it and the page turns over from that
 * edge (turnOver.js). It is drawn over the whole of the page it is put in,
 * which holds the streetcar; the grommet sits near the right edge of the
 * part of the page in the window.
 */
export function PullString() {
  const own = useRef(null);

  useLayoutEffect(() => {
    const svg = own.current;
    const page = svg?.parentElement;
    if (!page) return undefined;
    const thread = makeThread(svg.ownerDocument);
    svg.append(thread.node);
    const measure = () => {
      const car = page.querySelector('[data-turn="car"]');
      if (!car) return;
      const shown = shownPart(page);
      const from = hitchOf(car, shown.rect);
      thread.draw(from, [shown.left + shown.width - shown.rect.left - GROMMET_IN, from[1]], REST_SAG);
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
      thread.node.remove();
    };
  }, []);

  return (
    <svg
      ref={own}
      aria-hidden
      data-turn="string"
      data-testid="pull-string"
      className="pointer-events-none absolute inset-0 z-[15] size-full overflow-visible"
    />
  );
}
