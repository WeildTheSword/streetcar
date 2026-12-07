import { HITCH, backAt, curlAt, curlX, easeInOut, sagAt } from "./pageTurn";
import { GROMMET_IN, makeThread } from "./thread";

/* ══ Turning the signed-out page over ══════════════════════
   On signing in (SCRUM-172) the streetcar drives off to the left, pulling a
   thread tied to a grommet near the page's right edge, and the page curls
   over after it like a sheet of paper (pageTurn.js has the geometry). The
   next page is really there underneath: a copy of this page is laid over the
   window, the account is opened under it, and the copy is what turns.

   The copy is drawn in three parts: the flat part left of the bend; the
   rising side of the roll, in thin vertical strips each squeezed as the
   paper turns away and shaded as it faces sideways; and the back of the
   paper, plain, from the top of the roll over to the page's edge. */

export const TURN_MS = 2800;
/* under reduced motion the page only fades */
export const FADE_MS = 300;
/* how far the thread hangs at its middle while the page is still, px */
export const REST_SAG = 5;
/* the share of the turn over which the thread pulls taut */
const TAUT_BY = 0.08;
/* the width of paper in each strip of the roll, px */
const STRIP = 7;
/* the roll's radius against the page's width */
const radiusFor = (W) => Math.min(Math.max(W * 0.075, 46), 115);

/** Where the thread is tied to `car` (the streetcar picture), relative to `origin`'s top-left. */
export function hitchOf(car, origin = { left: 0, top: 0 }) {
  const c = car.getBoundingClientRect();
  return [c.left - origin.left + HITCH[0] * c.width, c.top - origin.top + HITCH[1] * c.height];
}

/**
 * The part of `page` that shows in the window, in the window's coordinates:
 * the page that turns, the grommet near its right edge.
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
   could be found in place of the real page, set so that x = `offset` of the
   shown part sits at the left of whatever holds it */
function copyOf(page, box, offset = 0) {
  const copy = page.cloneNode(true);
  const typed = page.querySelectorAll("input");
  copy.querySelectorAll("input").forEach((input, i) => {
    input.value = typed[i]?.value ?? "";
  });
  for (const el of [copy, ...copy.querySelectorAll("[id], [data-testid]")]) {
    el.removeAttribute("id");
    el.removeAttribute("data-testid");
  }
  /* the streetcar and its thread are drawn above the copy, so they can leave it */
  for (const el of copy.querySelectorAll("[data-turn]")) el.style.visibility = "hidden";
  Object.assign(copy.style, {
    position: "absolute",
    left: `${box.rect.left - box.left - offset}px`,
    top: `${box.rect.top - box.top}px`,
    width: `${page.clientWidth}px`,
    height: `${page.clientHeight}px`,
    minHeight: "0",
    margin: "0",
  });
  return copy;
}

function frameOf(doc, box, css = "") {
  const frame = doc.createElement("div");
  frame.style.cssText = `position:absolute;left:${box.left}px;top:${box.top}px;width:${box.width}px;height:${box.height}px;overflow:hidden;${css}`;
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

  /* the flat part of the page, left of the bend */
  const flat = frameOf(doc, box);
  flat.append(copyOf(page, box));
  layer.append(flat);

  if (still) {
    doc.body.append(layer);
    go();
    flat.style.transition = `opacity ${FADE_MS}ms ease-out`;
    raf(() => {
      flat.style.opacity = "0";
    });
    return new Promise((resolve) =>
      setTimeout(() => {
        layer.remove();
        resolve();
      }, FADE_MS),
    );
  }

  const R = radiusFor(W);
  /* the shadow the lifted paper casts on the next page, just past the roll */
  const shadow = frameOf(doc, box, "overflow:visible");
  const shadowBand = doc.createElement("div");
  shadowBand.style.cssText = "position:absolute;top:0;bottom:0;width:90px;opacity:0;background:linear-gradient(to right, rgba(0,0,0,0.26), rgba(0,0,0,0))";
  shadow.append(shadowBand);
  layer.insertBefore(shadow, flat);

  /* the rising side of the roll, in strips, each its own copy of the page */
  const rising = frameOf(doc, box, "overflow:visible");
  const strips = [];
  for (let k = 0; k < Math.ceil((Math.PI * R) / 2 / STRIP); k++) {
    const strip = doc.createElement("div");
    strip.style.cssText = `position:absolute;top:0;left:0;width:${STRIP + 0.8}px;height:${H}px;overflow:hidden;transform-origin:left center;display:none`;
    const inner = copyOf(page, box);
    const shade = doc.createElement("div");
    shade.style.cssText = "position:absolute;inset:0;background:#000;opacity:0";
    strip.append(inner, shade);
    rising.append(strip);
    strips.push({ strip, inner, shade, start: k * STRIP });
  }
  layer.append(rising);

  /* the back of the paper, from the top of the roll over to the page's edge */
  const backFrame = frameOf(doc, box, "overflow:visible;filter:drop-shadow(-8px 0 12px rgba(0,0,0,0.20))");
  const back = doc.createElement("div");
  back.style.cssText = `position:absolute;top:0;height:${H}px;left:0;width:0`;
  backFrame.append(back);
  layer.append(backFrame);

  /* the streetcar, which drives off to the left with the thread */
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
  const svg = doc.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("width", "100%");
  svg.setAttribute("height", "100%");
  svg.style.cssText = "position:absolute;inset:0;overflow:visible";
  const thread = makeThread(doc);
  svg.append(thread.node);
  layer.append(svg);

  doc.body.append(layer);
  go();

  /* the thread keeps its length: the streetcar is that far left of the grommet */
  const grommetOn = W - GROMMET_IN;
  const length = hitch ? box.left + grommetOn - hitch[0] : 0;
  /* the bend sweeps from the right edge until the whole roll has passed the left one */
  const travel = W + R + 4;

  const draw = (t) => {
    const xb = W - travel * easeInOut(t);
    const curl = curlAt(W, R, xb);
    flat.style.clipPath = `inset(0 ${Math.max(0, W - xb).toFixed(1)}px 0 0)`;

    for (const { strip, inner, shade, start } of strips) {
      if (start >= curl.facing) {
        strip.style.display = "none";
        continue;
      }
      const width = Math.min(STRIP, curl.facing - start);
      const phi = (start + width / 2) / R;
      strip.style.display = "block";
      strip.style.width = `${width + 0.8}px`;
      strip.style.transform = `translateX(${curlX(xb, R, start).toFixed(2)}px) scaleX(${Math.max(Math.cos(phi), 0.02).toFixed(3)})`;
      inner.style.left = `${(box.rect.left - box.left - xb - start).toFixed(2)}px`;
      shade.style.opacity = (0.5 * (1 - Math.cos(phi))).toFixed(3);
    }

    const paper = backAt(W, R, xb);
    if (paper) {
      back.style.display = "block";
      back.style.left = `${paper.from.toFixed(1)}px`;
      back.style.width = `${(paper.to - paper.from).toFixed(1)}px`;
      back.style.background = paper.gradient;
      back.style.backgroundPosition = `${(-paper.from).toFixed(1)}px 0`;
      back.style.backgroundSize = `${W}px 100%`;
    } else back.style.display = "none";

    const lifted = Math.min(1, curl.past / 40);
    shadowBand.style.left = `${(xb + R * Math.sin(Math.min(curl.facing / R, Math.PI / 2))).toFixed(1)}px`;
    shadowBand.style.opacity = (lifted * (curl.past > 0 ? 1 : 0)).toFixed(3);

    const grommet = curlX(xb, R, grommetOn - xb);
    const dx = Math.min(0, box.left + grommet - length - (hitch ? hitch[0] : 0));
    if (carCopy) carCopy.style.transform = `translateX(${dx.toFixed(1)}px)`;
    if (hitch) thread.draw([hitch[0] + dx, hitch[1]], [box.left + grommet, hitch[1]], sagAt(t, REST_SAG, TAUT_BY));
  };

  return new Promise((resolve) => {
    const start = performance.now();
    const frame = (now) => {
      const t = Math.min(1, (now - start) / TURN_MS);
      draw(t);
      if (t < 1) raf(frame);
      else {
        layer.remove();
        resolve();
      }
    };
    draw(0);
    raf(frame);
  });
}
