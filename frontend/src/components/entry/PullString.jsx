import { useLayoutEffect, useRef } from "react";
import { makeThread } from "./thread";
import { grommetOf, hitchOf, restSag, shownPart } from "./turnOver";

/**
 * The thread from the back of the streetcar down to the pull tag in the
 * page's bottom right corner, draping in a curve while the page is still
 * (SCRUM-172, moved to the corner in SCRUM-197). On signing in the streetcar
 * pulls it and the page peels up from that corner (turnOver.js). It is drawn
 * over the whole of the page it is put in, which holds the streetcar; the tag
 * rests in the bottom right corner of the part of the page in the window.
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
      const tag = grommetOf(shown);
      thread.draw(from, tag, restSag(Math.hypot(tag[0] - from[0], tag[1] - from[1])));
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
