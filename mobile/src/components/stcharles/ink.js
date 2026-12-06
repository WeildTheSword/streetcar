/* ══ Ink kit ══════════════════════════════════════════════
   The shared language of the St. Charles opening: a picture is a list of
   plain shapes, drawn twice, once in ink (black lines on white, like the
   people on sign-in) and once in colour, and the welcome cross-fades
   from the first to the second when the streetcar reaches its stop.

   This file is plain JavaScript with no React Native in it, so the
   drawings can also be previewed from Node as SVG (`toSVG`).

   A shape is one of:
     { d, fill, w, stroke }   an SVG path: `fill` is a palette key (or
                              omitted for none), `w` an outline width
                              (0 or omitted for none), `stroke` a palette
                              key for the outline (default "ink")
     { text, x, y, size, font, fill, align }
                              text with its baseline at y; font is
                              "serif" or "sans"; align "left" or "center"
     { group, transform }     a list of shapes under a transform:
                              [{ translateX }, { translateY }, { scale },
                               { scaleX }, { scaleY }], applied in order
                              as in React Native and Skia

   The stage is 400 units wide; its height, SH, depends on the phone. */

export const W = 400;

/* ── perspective ──────────────────────────────────────────
   One camera for the whole picture, looking down the avenue. The
   vanishing point VP sits on the horizon. A point on the ground at
   lateral position X (in stage units, measured where the ground meets
   the bottom edge of the stage) and depth factor g (1 at the bottom edge,
   smaller further away, 0 at the horizon), lifted h units, lands at
   `at(X, h, g)`. Sizes at depth g are scaled by g. */
export const VP_X = 70;
export const HORIZON = 0.735;
/* the depth of the bottom edge, in the same units, for side faces */
export const Z1 = 346;

export function camera(SH) {
  const vp = [VP_X, SH * HORIZON];
  const at = (X, h, g) => [vp[0] + (X - vp[0]) * g, vp[1] + (SH - vp[1]) * g - h * g];
  /* a point `t` units further down the avenue than one at depth g,
     same X and h: factor relative to VP */
  const further = (g, t) => {
    const z = Z1 / g;
    return z / (z + t);
  };
  return { vp, at, further, SH };
}

/* where things stand across the avenue, in X at the bottom edge */
export const AVENUE = {
  /* the two tracks in the neutral ground; the streetcar runs on the right one */
  rightTrack: { rails: [225, 355], ties: [205, 375], wire: 290 },
  leftTrack: { rails: [-75, 55], ties: [-95, 75], wire: -5 },
  /* the poles stand between the tracks, their arms reach both wires */
  poles: 145,
  /* the edges of the grassy neutral ground, and the oaks along them */
  kerbs: [-150, 500],
  oaks: [-150, 500],
  /* the height of the trolley wire, in world units */
  wireHeight: 450,
};

/* the streetcar comes to rest with its front at this share of the stage
   height (on the ground line) */
export const STOP_AT = 0.97;
export function stopDepth(SH) {
  const vpY = SH * HORIZON;
  return (SH * STOP_AT - vpY) / (SH - vpY);
}

/* ── path helpers ─────────────────────────────────────── */
const r1 = (n) => Math.round(n * 10) / 10;
export const pt = (p) => `${r1(p[0])} ${r1(p[1])}`;
export const poly = (...pts) => pts.map((p, i) => `${i ? "L" : "M"}${pt(p)}`).join(" ") + " Z";
export const line = (...pts) => pts.map((p, i) => `${i ? "L" : "M"}${pt(p)}`).join(" ");
export const rect = (x0, y0, x1, y1) => poly([x0, y0], [x1, y0], [x1, y1], [x0, y1]);
export function circle([x, y], r) {
  const a = `A${r1(r)} ${r1(r)} 0 1 0`;
  return `M${r1(x - r)} ${r1(y)} ${a} ${r1(x + r)} ${r1(y)} ${a} ${r1(x - r)} ${r1(y)} Z`;
}
/* a lumpy cloud, for oak crowns: `n` bumps around an ellipse */
export function cloud(cx, cy, rx, ry, n = 9, seed = 1) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const k = 1 + 0.09 * Math.sin(i * 2.3 + seed);
    pts.push([cx + rx * k * Math.cos(a), cy + ry * k * Math.sin(a)]);
  }
  let d = `M${pt(pts[0])}`;
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) / n) * Math.PI * 2;
    const c = [cx + rx * 1.32 * Math.cos(a), cy + ry * 1.32 * Math.sin(a)];
    d += ` Q${pt(c)} ${pt(pts[(i + 1) % n])}`;
  }
  return d + " Z";
}
/* points every `step` along a sagging string from a to b */
export function sag(a, b, drop, step) {
  const c = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + drop * 2];
  const out = [];
  const n = Math.max(2, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1] + drop) / step));
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const u = 1 - t;
    out.push([u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]]);
  }
  return out;
}

/* ── palettes ─────────────────────────────────────────── */
const INK = "#111111";
const PAPER = "#ffffff";

export const COLOR = {
  ink: INK,
  paper: PAPER,
  /* the streetcar: olive body, silver-green roof, red window frames */
  olive: "#5b6b3a",
  oliveDark: "#47552d",
  roof: "#a3a892",
  frame: "#a8382a",
  door: "#7d3a2a",
  interior: "#c79c6a",
  interiorDark: "#9b7650",
  signWhite: "#f4f1e6",
  rta: "#e0762b",
  numeral: "#efe3c0",
  cream: "#efe3c0",
  lamp: "#fff3c4",
  lampRim: "#c9c2a8",
  brass: "#c9a548",
  glow: "rgba(255, 226, 140, 0.45)",
  /* the avenue */
  sky: "#eef1e4",
  road: "#a9a79f",
  grass: "#8fb35c",
  grassDark: "#7a9d4c",
  bed: "#cdbd9c",
  leaf: "#5f8f45",
  leafLight: "#77a557",
  bark: "#4b3c2f",
  pole: "#3f5a43",
  house: "#efe6d2",
  houseTrim: "#ffffff",
  houseRoof: "#7d8a8f",
  shutter: "#3f6b4f",
  sign: "#f2c230",
  beadPurple: "#7b3fa0",
  beadGreen: "#2f9e5b",
  beadGold: "#e0b12a",
};

/* the ink picture: every fill is paper, except what the people's style
   fills solid black (bark, beads, bumpers), and the glow is not there */
const SOLID = new Set(["ink", "bark", "beadPurple", "beadGreen", "beadGold"]);
export const INKED = Object.fromEntries(
  Object.keys(COLOR).map((k) => [k, SOLID.has(k) ? INK : k === "glow" ? "rgba(0,0,0,0)" : PAPER]),
);
/* in ink, every outline and all lettering is black */
INKED.numeral = INK;
INKED.cream = INK;

export const paletteFor = (colour) => (colour ? COLOR : INKED);
/* outlines: ink in both, unless a shape names another key */
export const strokeColor = (shape, palette) =>
  shape.stroke ? (palette === COLOR ? COLOR[shape.stroke] : INK) : INK;

/* ── preview ──────────────────────────────────────────── */
/** The shapes as an SVG document, for checking a drawing from Node:
    `node -e` it, then `rsvg-convert -w 800 x.svg > x.png`. Text is
    approximate (SVG text, not Skia's). */
export function toSVG(shapes, w, h, colour = false) {
  const palette = paletteFor(colour);
  const tf = (transform = []) =>
    transform
      .map((t) => {
        const [k, v] = Object.entries(t)[0];
        if (k === "translateX") return `translate(${v} 0)`;
        if (k === "translateY") return `translate(0 ${v})`;
        if (k === "scale") return `scale(${v})`;
        if (k === "scaleX") return `scale(${v} 1)`;
        if (k === "scaleY") return `scale(1 ${v})`;
        return "";
      })
      .join(" ");
  const draw = (list) =>
    list
      .map((s) => {
        if (s.group) return `<g transform="${tf(s.transform)}">${draw(s.group)}</g>`;
        if (s.text !== undefined) {
          const family = s.font === "serif" ? "Georgia, serif" : "Helvetica, Arial, sans-serif";
          const anchor = s.align === "center" ? "middle" : "start";
          return `<text x="${s.x}" y="${s.y}" font-size="${s.size}" font-family="${family}" font-weight="bold" text-anchor="${anchor}" fill="${palette[s.fill ?? "ink"]}">${s.text}</text>`;
        }
        const fill = s.fill ? palette[s.fill] : "none";
        const stroke = s.w ? strokeColor(s, palette) : "none";
        return `<path d="${s.d}" fill="${fill}" stroke="${stroke}" stroke-width="${s.w ?? 0}" stroke-linecap="round" stroke-linejoin="round"/>`;
      })
      .join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><rect width="100%" height="100%" fill="#ffffff"/>${draw(shapes)}</svg>`;
}
