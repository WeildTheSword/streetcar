import { HITCH, easeInOut, flapShade, polygon, stringPath, turnAt } from "./pageTurn";

/* ══ Turning the signed-out page over ══════════════════════
   On signing in (SCRUM-172) the streetcar drives off to the left, pulling a
   string tied to a tag on the page's right edge, and the page turns over
   after it like a page in a book. The next page is really there
   underneath: a copy of this page is laid over the window, the account is
   opened under it, and the copy is what turns. The geometry is pageTurn.js. */

export const TURN_MS = 2400;
/* under reduced motion the page only fades */
export const FADE_MS = 300;
/* the share of the turn over which the tag swings from the page's front to its back */
const SWING_BY = 0.1;
/* the pull tag's radius, the hole in it, and how far it sits in from the edge, px */
export const TAG_R = 9;
export const TAG_HOLE = 3.5;
export const TAG_IN = TAG_R + 4;
const SVG = "http://www.w3.org/2000/svg";

/** Where the string is tied to `car` (the streetcar picture), relative to `origin`'s top-left. */
export function hitchOf(car, origin = { left: 0, top: 0 }) {
  const c = car.getBoundingClientRect();
  return [c.left - origin.left + HITCH[0] * c.width, c.top - origin.top + HITCH[1] * c.height];
}

/* an SVG with the string and its tag, filling the window */
function stringSvg(doc) {
  const svg = doc.createElementNS(SVG, "svg");
  svg.setAttribute("width", "100%");
  svg.setAttribute("height", "100%");
  svg.style.cssText = "position:absolute;inset:0;overflow:visible";
  const path = doc.createElementNS(SVG, "path");
  path.setAttribute("fill", "none");
  path.setAttribute("stroke", "#111");
  path.setAttribute("stroke-width", "1.5");
  path.setAttribute("stroke-linecap", "round");
  const tag = doc.createElementNS(SVG, "circle");
  tag.setAttribute("r", String(TAG_R));
  tag.setAttribute("fill", "#111");
  const hole = doc.createElementNS(SVG, "circle");
  hole.setAttribute("r", String(TAG_HOLE));
  hole.setAttribute("fill", "#fff");
  svg.append(path, tag, hole);
  return {
    svg,
    draw(from, to) {
      path.setAttribute("d", stringPath(from, to));
      for (const circle of [tag, hole]) {
        circle.setAttribute("cx", to[0].toFixed(1));
        circle.setAttribute("cy", to[1].toFixed(1));
      }
    },
  };
}

/**
 * The part of `page` that shows in the window, in the window's coordinates:
 * the page that turns, its bottom-right corner the one with the tag.
 */
export function shownPart(page) {
  const rect = page.getBoundingClientRect();
  const view = page.ownerDocument.defaultView;
  const left = Math.max(rect.left, 0);
  const top = Math.max(rect.top, 0);
  const right = Math.min(rect.left + page.clientWidth, view.innerWidth || rect.left + page.clientWidth);
  const bottom = Math.min(rect.top + page.clientHeight, view.innerHeight || rect.top + page.clientHeight);
  return { left, top, width: Math.max(right - left, 0), height: Math.max(bottom - top, 0), rect };
}

/* a copy of `page` as it looks now, typed values and all, with nothing that
   could be found in place of the real page, in a frame the size of the part
   that shows */
function copyOf(page, box) {
  const copy = page.cloneNode(true);
  const typed = page.querySelectorAll("input");
  copy.querySelectorAll("input").forEach((input, i) => {
    input.value = typed[i]?.value ?? "";
  });
  for (const el of [copy, ...copy.querySelectorAll("[id], [data-testid]")]) {
    el.removeAttribute("id");
    el.removeAttribute("data-testid");
  }
  /* the streetcar and its string are drawn above the copy, so they can leave it */
  for (const el of copy.querySelectorAll("[data-turn]")) el.style.visibility = "hidden";
  Object.assign(copy.style, {
    position: "absolute",
    left: `${box.rect.left - box.left}px`,
    top: `${box.rect.top - box.top}px`,
    width: `${page.clientWidth}px`,
    height: `${page.clientHeight}px`,
    minHeight: "0",
  });
  const frame = page.ownerDocument.createElement("div");
  frame.style.cssText = `position:absolute;left:${box.left}px;top:${box.top}px;width:${box.width}px;height:${box.height}px;overflow:hidden`;
  frame.append(copy);
  return frame;
}

/**
 * Turns `page` over, calling `go` to open the next page under it as soon as
 * the copy is in place. Resolves when the copy has gone. `still` (reduced
 * motion) fades the copy instead.
 */
export function turnOver(page, go, { still = false } = {}) {
  if (!page) {
    go();
    return Promise.resolve();
  }
  const doc = page.ownerDocument;
  const raf = doc.defaultView.requestAnimationFrame.bind(doc.defaultView);
  const box = shownPart(page);
  const { width: W, height: H } = box;

  const layer = doc.createElement("div");
  layer.setAttribute("data-testid", "page-turn");
  layer.setAttribute("aria-hidden", "true");
  layer.style.cssText = "position:fixed;inset:0;z-index:100;pointer-events:none;overflow:hidden";
  const copy = copyOf(page, box);
  layer.append(copy);

  if (still) {
    doc.body.append(layer);
    go();
    copy.style.transition = `opacity ${FADE_MS}ms ease-out`;
    raf(() => {
      copy.style.opacity = "0";
    });
    return new Promise((resolve) =>
      setTimeout(() => {
        layer.remove();
        resolve();
      }, FADE_MS),
    );
  }

  /* the back of the page as it folds over, with its shadow on the page below */
  const shade = doc.createElement("div");
  shade.style.cssText =
    `position:absolute;left:${box.left}px;top:${box.top}px;width:${W}px;height:${H}px;` +
    "filter:drop-shadow(-12px 0 18px rgba(0,0,0,0.22))";
  const back = doc.createElement("div");
  back.style.cssText = "position:absolute;inset:0;clip-path:polygon(0 0, 0 0, 0 0)";
  shade.append(back);
  layer.append(shade);

  /* the streetcar, which drives off to the left with the string */
  const car = page.querySelector('[data-turn="car"]');
  const carBox = car?.getBoundingClientRect();
  const hitch = car ? hitchOf(car) : null;
  let carCopy = null;
  if (car) {
    carCopy = car.cloneNode(true);
    carCopy.removeAttribute("data-turn");
    carCopy.style.cssText =
      `position:absolute;left:${carBox.left}px;top:${carBox.top}px;` +
      `width:${carBox.width}px;height:${carBox.height}px;max-width:none`;
    layer.append(carCopy);
  }
  const string = stringSvg(doc);
  layer.append(string.svg);

  doc.body.append(layer);
  go();

  /* The string keeps its length: the tag is where the page's edge has been
     pulled to (on the flap's far edge once it has turned), and the streetcar
     that far to its left. The page is gone once the fold reaches its left edge. */
  const y = hitch ? hitch[1] : box.top + H / 2;
  const tagAt = (edge, t) => {
    const swing = Math.min(1, t / SWING_BY);
    return box.left + edge - TAG_IN * (1 - 2 * swing);
  };
  const length = hitch ? tagAt(W, 0) - hitch[0] : 0;
  return new Promise((resolve) => {
    const start = performance.now();
    const frame = (now) => {
      const t = Math.min(1, (now - start) / TURN_MS);
      const a = W * easeInOut(t);
      const turn = turnAt(W, H, a);
      copy.style.clipPath = polygon(turn.page);
      back.style.clipPath = polygon(turn.flap);
      back.style.background = flapShade(a);
      const tag = tagAt(turn.edge, t);
      const dx = tag - length - (hitch ? hitch[0] : 0);
      if (carCopy) carCopy.style.transform = `translateX(${Math.min(0, dx).toFixed(1)}px)`;
      if (hitch) string.draw([Math.min(hitch[0], tag - length), y], [tag, y]);
      if (t < 1) raf(frame);
      else {
        layer.remove();
        resolve();
      }
    };
    raf(frame);
  });
}
