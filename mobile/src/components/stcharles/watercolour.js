import { Platform } from "react-native";
import {
  BlendMode,
  ColorChannel,
  PaintStyle,
  Skia,
  StrokeCap,
  StrokeJoin,
  TileMode,
  createPicture,
  matchFont,
} from "@shopify/react-native-skia";
import { COLOR, strokeColor } from "./ink.js";

/* ══ Watercolour ══════════════════════════════════════════
   The St. Charles opening as a sketchbook page: before the car stops,
   a thin, slightly wobbly pencil drawing on cream paper; at the stop,
   watercolour washes bleed in over it, soft and uneven, a little past
   the lines, with the pencil still showing through.

   Each layer of the picture (back, car, mid, front) is recorded twice:
   `recordPencil` is the drawing alone, `recordWash` the same drawing
   with the washes over it. The wash picture is fully opaque wherever
   the pencil one is, so fading it in on top replaces the drawing.

   The hand-made look comes from three filters, each applied once to a
   whole layer rather than to every shape: a fine displacement that
   wobbles the pencil, a broad displacement plus a blur that lets the
   washes drift off the lines, and a fractal-noise paper grain. Noise
   and filter sizes are in stage units (the canvas is scaled by `u`
   first), so the look is the same on every phone. */

/* ── the look ─────────────────────────────────────────── */
const PAPER = "#fbf6ec";
const LEAD = "#5a483a"; // the pencil line
const SOFT_DARK = "#4a4038"; // what the ink style fills solid
const LETTERING = "#3a2e25";

/* the washes: softer, chalkier greens and earths than the flat colour,
   everything else as in COLOR */
const WASH = Object.freeze({
  ink: SOFT_DARK,
  sky: "#eaf0f2",
  road: "#dcd6cb",
  grass: "#a9c48a",
  grassDark: "#98b67a",
  leaf: "#7fa968",
  leafLight: "#a3c583",
  bark: "#8a6a52",
  bed: "#e6d6b6",
  pole: "#7c917a",
  house: "#f4ecdc",
  /* deeper than the flat colour, so the thin frames still read red */
  frame: "#9e2a1f",
});

/* the pencil: thin lines, paper fills so nearer things hide farther
   lines, solid ink as a soft dark, no glow */
const PENCIL_STYLE = {
  fill: (key) => (key === "ink" ? SOFT_DARK : key === "glow" ? null : PAPER),
  line: () => LEAD,
  width: (w) => Math.max(0.5, w * 0.38),
  text: () => LETTERING,
};

/* while the car comes, the pencil sits on plain white with no grain:
   the colour, the cream paper and its grain all arrive together at the
   stop (Michael: "it shouldn't be tinted during the animation") */
const WHITE_PENCIL_STYLE = { ...PENCIL_STYLE, fill: (key) => (key === "ink" ? SOFT_DARK : key === "glow" ? null : "#ffffff") };

/* the washes: fills only */
const WASH_STYLE = {
  fill: (key) => WASH[key] ?? COLOR[key],
  line: () => null,
  width: () => 0,
  text: () => null,
};

/* filter settings, in stage units */
const WOBBLE = { freq: 0.05, octaves: 2, seed: 9, scale: 3, blur: 0.3 };
const BLEED = { freq: 0.02, octaves: 3, seed: 2, scale: 14, blur: 1.4, alpha: 0.62 };
/* the washes thin and pool: their density varies by this much */
const MOTTLE = { freq: 0.018, octaves: 2, seed: 5, low: 0.55 };
const GRAIN = { freq: 0.8, octaves: 3, seed: 1, alpha: 0.1, rgb: [0.45, 0.4, 0.33] };

/* how far past the stage each layer is drawn, so the displacement and
   blur pull in picture rather than nothing at the edges; more than half
   the bleed's displacement plus its blur */
const MARGIN = 14;

/* ── drawing a shape list ─────────────────────────────── */

const fonts = new Map();
export function fontFor(kind, size) {
  const key = `${kind}:${size}`;
  if (!fonts.has(key)) {
    const serif = kind === "serif";
    const fontFamily = Platform.select({
      ios: serif ? "Georgia" : "Helvetica Neue",
      default: serif ? "serif" : "sans-serif",
    });
    fonts.set(key, matchFont({ fontFamily, fontSize: size, fontWeight: "bold" }));
  }
  return fonts.get(key);
}

const paths = new Map();
export function pathFor(d) {
  if (!paths.has(d)) paths.set(d, Skia.Path.MakeFromSVGString(d));
  return paths.get(d);
}

const paints = new Map();
/** A shared paint for a colour, filled, or stroked at `width`. */
export function paint(color, width) {
  const key = `${color}|${width ?? 0}`;
  if (!paints.has(key)) {
    const p = Skia.Paint();
    p.setAntiAlias(true);
    p.setColor(Skia.Color(color));
    if (width) {
      p.setStyle(PaintStyle.Stroke);
      p.setStrokeWidth(width);
      p.setStrokeCap(StrokeCap.Round);
      p.setStrokeJoin(StrokeJoin.Round);
    }
    paints.set(key, p);
  }
  return paints.get(key);
}

export function transformBy(canvas, transform = []) {
  for (const t of transform) {
    const [k, v] = Object.entries(t)[0];
    if (k === "translateX") canvas.translate(v, 0);
    else if (k === "translateY") canvas.translate(0, v);
    else if (k === "scale") canvas.scale(v, v);
    else if (k === "scaleX") canvas.scale(v, 1);
    else if (k === "scaleY") canvas.scale(1, v);
  }
}

/** A style for drawing straight from an ink.js palette (INKED or COLOR),
    as the opening drew before the watercolour. */
export const paletteStyle = (palette) => ({
  fill: (key) => palette[key],
  line: (shape) => strokeColor(shape, palette),
  width: (w) => w,
  text: (shape) => palette[shape.fill ?? "ink"],
});

/** Draws a shape list in a style: `fill(key)`, `line(shape)` and
    `text(shape)` give a colour or null for none, `width(w)` the outline
    width. Each shape is filled, then outlined, in order, so nearer
    shapes hide farther ones. */
export function drawShapes(canvas, list, style) {
  for (const s of list) {
    if (s.group) {
      canvas.save();
      transformBy(canvas, s.transform);
      drawShapes(canvas, s.group, style);
      canvas.restore();
    } else if (s.text !== undefined) {
      const color = style.text(s);
      if (!color) continue;
      const font = fontFor(s.font ?? "sans", Math.max(1, Math.round(s.size * 10) / 10));
      const width = font.getTextWidth ? font.getTextWidth(s.text) : font.measureText(s.text).width;
      const x = s.align === "center" ? s.x - width / 2 : s.x;
      canvas.drawText(s.text, x, s.y, paint(color), font);
    } else {
      const fill = s.fill ? style.fill(s.fill) : null;
      const line = s.w ? style.line(s) : null;
      if (!fill && !line) continue;
      const path = pathFor(s.d);
      if (!path) continue;
      if (fill) canvas.drawPath(path, paint(fill));
      if (line) canvas.drawPath(path, paint(line, style.width(s.w)));
    }
  }
}

/* ── the filters ──────────────────────────────────────── */

const noise = ({ freq, octaves, seed }) => Skia.Shader.MakeFractalNoise(freq, freq, octaves, seed, 0, 0);

/* a displacement by fractal noise, `scale` units at most end to end */
const displaced = (spec, input = null) =>
  Skia.ImageFilter.MakeDisplacementMap(
    ColorChannel.R,
    ColorChannel.G,
    spec.scale,
    Skia.ImageFilter.MakeShader(noise(spec)),
    input,
  );

let kit = null;
/* made on first use, not at import, so tests need no real Skia */
function filters() {
  if (kit) return kit;
  /* the blur softens the one-pixel steps the displacement leaves */
  const pencil = Skia.Paint();
  pencil.setImageFilter(Skia.ImageFilter.MakeBlur(WOBBLE.blur, WOBBLE.blur, TileMode.Decal, displaced(WOBBLE)));

  const wash = Skia.Paint();
  wash.setAlphaf(BLEED.alpha);
  wash.setBlendMode(BlendMode.Multiply);
  wash.setImageFilter(Skia.ImageFilter.MakeBlur(BLEED.blur, BLEED.blur, TileMode.Decal, displaced(BLEED)));

  /* keeps between `low` and all of each wash, by slow noise (whose red
     runs about 0.3 to 0.7) */
  const mottle = Skia.Paint();
  mottle.setShader(noise(MOTTLE));
  const k = (1 - MOTTLE.low) / 0.4;
  mottle.setColorFilter(
    Skia.ColorFilter.MakeMatrix([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, k, 0, 0, 0, MOTTLE.low - 0.3 * k]),
  );
  mottle.setBlendMode(BlendMode.DstIn);

  /* the paper's tooth, only where the layer has paint: drawn inside the
     pencil's own layer, so it never touches the layers beneath */
  const grain = Skia.Paint();
  grain.setShader(noise(GRAIN));
  const [r, g, b] = GRAIN.rgb;
  grain.setColorFilter(
    Skia.ColorFilter.MakeMatrix([0, 0, 0, 0, r, 0, 0, 0, 0, g, 0, 0, 0, 0, b, 0, 0, 0, GRAIN.alpha, 0]),
  );
  grain.setBlendMode(BlendMode.SrcATop);

  kit = { pencil, wash, mottle, grain };
  return kit;
}

/* ── recording a layer ────────────────────────────────── */

function recordLayer(list, u, w, h, washed) {
  const m = MARGIN * u;
  return createPicture(
    (canvas) => {
      canvas.scale(u, u);
      const f = filters();
      const bounds = Skia.XYWHRect(-MARGIN, -MARGIN, w / u + 2 * MARGIN, h / u + 2 * MARGIN);

      canvas.saveLayer(f.pencil, bounds);
      drawShapes(canvas, list, washed ? PENCIL_STYLE : WHITE_PENCIL_STYLE);
      if (washed) canvas.drawRect(bounds, f.grain);
      canvas.restore();

      if (washed) {
        canvas.saveLayer(f.wash, bounds);
        drawShapes(canvas, list, WASH_STYLE);
        canvas.drawRect(bounds, f.mottle);
        canvas.restore();
      }
    },
    Skia.XYWHRect(-m, -m, w + 2 * m, h + 2 * m),
  );
}

/** One layer of the opening as a pencil drawing on plain white.
    `u` is stage units to pixels, `w` and `h` the size in pixels.
    Transparent wherever the layer draws nothing. */
export function recordPencil(list, u, w, h) {
  return recordLayer(list, u, w, h, false);
}

/** The same layer with its watercolour washes, to fade in over
    `recordPencil`'s picture. */
export function recordWash(list, u, w, h) {
  return recordLayer(list, u, w, h, true);
}
