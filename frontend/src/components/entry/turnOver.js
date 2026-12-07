import { HITCH, cornerFold, easeInOut, mirror, sagAt } from "./pageTurn";
import { GROMMET_IN, makeThread } from "./thread";

/* ══ Turning the signed-out page over ══════════════════════
   On signing in (SCRUM-172) the streetcar drives off to the left, pulling a
   thread tied to the pull tag in the page's bottom right corner, and the
   page peels up from that corner like a sheet of paper (SCRUM-197;
   pageTurn.js has the geometry). The next page is really there underneath:
   a copy of this page is laid over the window, the account is opened under
   it, and the copy is what turns.

   The copy is drawn in two parts: the flat part, clipped to what the fold
   has not reached, and the corner folded over onto it, showing the back of
   the paper, shaded round the fold, with a shadow cast under it and on the
   next page. */

export const TURN_MS = 2800;
/* under reduced motion the page only fades */
export const FADE_MS = 300;

/* the share of the turn over which the thread pulls taut */
const TAUT_BY = 0.08;
/* the lifted corner's shading across its width from the fold, as the paper rounds over it, px */
const ROUND = 46;
/* how far the thread hangs below its straight line when the page is still: a share of its length */
const SAG_OF = 0.04;
export const restSag = (length) => Math.min(Math.max(length * SAG_OF, 6), 30);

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

/**
 * Where the pull tag hangs: in the bottom right corner of the part of the
 * page in the window, in the page's own coordinates.
 */
export function grommetOf(shown) {
  return [
    shown.left + shown.width - shown.rect.left - GROMMET_IN,
    shown.top + shown.height - shown.rect.top - GROMMET_IN,
  ];
}

/* a copy of `page` as it looks now, typed values and all, with nothing that
   could be found in place of the real page, set to sit in the frame of the shown part */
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
  /* the streetcar and its thread are drawn above the copy, so they can leave it */
  for (const el of copy.querySelectorAll("[data-turn]")) el.style.visibility = "hidden";
  Object.assign(copy.style, {
    position: "absolute",
    left: `${box.rect.left - box.left}px`,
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

  /* the corner lifts from the bottom right, so the layer says where */
  layer.setAttribute("data-turn-from", "bottom-right");

  /* the shadow the lifted corner casts on the next page, just past the fold */
  const shadow = frameOf(doc, box);
  const shadowBand = doc.createElement("div");
  shadowBand.style.cssText = "position:absolute;left:-90px;top:0;width:90px;opacity:0;transform-origin:90px 0;background:linear-gradient(to right, rgba(0,0,0,0), rgba(0,0,0,0.30))";
  shadow.append(shadowBand);
  layer.insertBefore(shadow, flat);

  /* the corner folded over, clipped to its shape, with the shadow it casts on the flat part */
  const flapFrame = frameOf(doc, box, "filter:drop-shadow(-6px -6px 10px rgba(0,0,0,0.28))");
  const flap = doc.createElement("div");
  flap.style.cssText = "position:absolute;inset:0;display:none";
  const back = doc.createElement("div");
  back.style.cssText = "position:absolute;left:0;top:0;transform-origin:0 0";
  flap.append(back);
  flapFrame.append(flap);
  layer.append(flapFrame);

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

  /* the tag, in the window's coordinates, and in the frame's while it is folded over */
  const [gx, gy] = grommetOf(box);
  const tag = [box.rect.left + gx, box.rect.top + gy];
  const inFrame = [tag[0] - box.left, tag[1] - box.top];
  /* the thread keeps its length: the streetcar can be no further than that from the tag */
  const length = hitch ? Math.hypot(tag[0] - hitch[0], tag[1] - hitch[1]) : 0;
  const rest = restSag(length);
  const polygon = (points) => `polygon(${points.map(([x, y]) => `${x.toFixed(1)}px ${y.toFixed(1)}px`).join(",")})`;

  const draw = (t) => {
    const eased = easeInOut(t);
    const fold = cornerFold(W, H, eased);
    const { n, at } = fold;
    flat.style.clipPath = fold.flat.length >= 3 ? polygon(fold.flat) : "polygon(0 0,0 0,0 0)";

    /* the fold line's frame: its origin where the line meets the diagonal, x running back over the page */
    const angle = (Math.atan2(n[1], n[0]) * 180) / Math.PI + 180;
    const anchor = `translate(${(n[0] * at).toFixed(1)}px, ${(n[1] * at).toFixed(1)}px) rotate(${angle.toFixed(2)}deg)`;
    if (fold.flap.length >= 3) {
      flap.style.display = "block";
      flap.style.clipPath = polygon(fold.flap);
      const reach = Math.hypot(W, H);
      back.style.width = `${reach}px`;
      back.style.height = `${reach * 2}px`;
      back.style.transform = `${anchor} translateY(${-reach}px)`;
      back.style.background = `linear-gradient(to right, rgb(206,203,196) 0, rgb(250,248,243) ${ROUND * 0.35}px, rgb(246,244,239) ${ROUND}px, rgb(238,235,229) 100%)`;
    } else flap.style.display = "none";

    const lifted = Math.min(1, (1 - at / Math.hypot(W, H)) * 12);
    shadowBand.style.height = `${(Math.hypot(W, H) * 2).toFixed(0)}px`;
    shadowBand.style.transform = `${anchor} translateY(${-Math.hypot(W, H)}px)`;
    shadowBand.style.opacity = (fold.flat.length >= 3 ? lifted : 0).toFixed(3);

    /* the tag stays where it is until the fold reaches it, then is carried over with the paper */
    const onPaper = inFrame[0] * n[0] + inFrame[1] * n[1] > at ? mirror(inFrame, n, at) : inFrame;
    const end = [box.left + onPaper[0], box.top + onPaper[1]];
    if (carCopy && hitch) {
      const across = Math.sqrt(Math.max(length * length - (end[1] - hitch[1]) ** 2, 0));
      const dx = Math.min(0, end[0] - across - hitch[0]);
      carCopy.style.transform = `translateX(${dx.toFixed(1)}px)`;
      thread.draw([hitch[0] + dx, hitch[1]], end, sagAt(t, rest, TAUT_BY));
    } else thread.draw(end, end, 0);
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
