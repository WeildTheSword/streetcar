import { stringPath } from "./pageTurn";

/* ══ The thread and its grommet ═══════════════════════════
   A thin twisted thread from the back of the streetcar to a metal grommet
   punched through the page in its bottom right corner, knotted there with its two
   ends hanging (SCRUM-172, the product owner's pick). Drawn into an SVG by
   hand so the still page (PullString) and the page turn (turnOver) share it. */

const SVG = "http://www.w3.org/2000/svg";
/* the grommet's outer radius, and how far in from the page's right and bottom edges its middle sits, px */
export const GROMMET_R = 10;
export const GROMMET_IN = GROMMET_R + 18;

function el(doc, name, attrs) {
  const node = doc.createElementNS(SVG, name);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, String(value));
  return node;
}

/**
 * The thread and grommet as an SVG group, with `draw(from, to, sag)` to put
 * the thread from `from` to the grommet at `to`, hanging `sag` px.
 */
export function makeThread(doc) {
  const group = el(doc, "g", { "data-testid": "thread" });
  /* the thread: a dark strand with a lighter twist along it */
  const strand = el(doc, "path", { fill: "none", stroke: "#1a1a1a", "stroke-width": 1.7, "stroke-linecap": "round" });
  const twist = el(doc, "path", {
    fill: "none",
    stroke: "#8c8c8c",
    "stroke-width": 0.7,
    "stroke-dasharray": "2.2 2.2",
    "stroke-linecap": "round",
  });
  /* the grommet: a metal ring with the hole through the paper */
  const ring = el(doc, "circle", { r: GROMMET_R - 1.8, fill: "none", stroke: "#b9bdc2", "stroke-width": 3.6 });
  const shine = el(doc, "path", { fill: "none", stroke: "#ffffff", "stroke-width": 1.4, "stroke-linecap": "round", opacity: 0.85 });
  const outer = el(doc, "circle", { r: GROMMET_R, fill: "none", stroke: "#111", "stroke-width": 1.4 });
  const inner = el(doc, "circle", { r: GROMMET_R - 3.8, fill: "#e8eaee", stroke: "#111", "stroke-width": 1.2 });
  /* the knot through the hole and its two loose ends */
  const knot = el(doc, "path", { fill: "none", stroke: "#1a1a1a", "stroke-width": 1.6, "stroke-linecap": "round" });
  const tails = el(doc, "path", { fill: "none", stroke: "#1a1a1a", "stroke-width": 1.3, "stroke-linecap": "round" });
  group.append(strand, twist, ring, shine, outer, inner, knot, tails);

  return {
    node: group,
    draw(from, [x, y], sag = 0) {
      const d = stringPath(from, [x - 2, y], sag);
      strand.setAttribute("d", d);
      twist.setAttribute("d", d);
      for (const circle of [ring, outer, inner]) {
        circle.setAttribute("cx", x.toFixed(1));
        circle.setAttribute("cy", y.toFixed(1));
      }
      const r = GROMMET_R - 1.8;
      shine.setAttribute("d", `M ${(x - r * 0.9).toFixed(1)} ${(y - r * 0.35).toFixed(1)} A ${r} ${r} 0 0 1 ${(x - r * 0.2).toFixed(1)} ${(y - r * 0.95).toFixed(1)}`);
      knot.setAttribute("d", `M ${(x - 2).toFixed(1)} ${y.toFixed(1)} q 3 -4 5 -1 q 2 3 -1 4`);
      tails.setAttribute(
        "d",
        `M ${(x + 1).toFixed(1)} ${(y + 3).toFixed(1)} q 3 6 -1 12 M ${(x + 1).toFixed(1)} ${(y + 3).toFixed(1)} q 7 3 7 10`,
      );
    },
  };
}
