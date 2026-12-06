/* ══ The streetcar ════════════════════════════════════════
   A Perley Thomas 900-series car of the St. Charles line, drawn as data
   in the ink kit's shape format (see ink.js). It stands at rest on the
   right track at the stop, seen nearly head-on: the front face full on,
   its left side receding toward the vanishing point, the rear trolley
   pole raised to the wire.

   Coordinates are world units on the car: `u` across the front from its
   centre line (left negative), `h` up from the rail, `t` back along the
   avenue from the front face. One unit at depth g = 1 is one stage unit. */

import { AVENUE, camera, circle, line, poly, stopDepth } from "./ink.js";

/* front face width, height to the crown of the roof, length over the body */
export const CAR = { width: 215, height: 304, length: 1180 };

const HALF = CAR.width / 2;
const X = AVENUE.rightTrack.wire;

/* heights on the car, from the rail up */
const SILL = 64; // bottom of the body side
const BUMPER = [50, 70]; // the black anticlimber band
const DASH_TOP = 156;
const BELT = [156, 168];
const WIN = [170, 254]; // the window openings, frame included
const SIGN = [234, 249]; // the sign band at the top of each front window
const EAVE = 266; // top of the header band, where the roof begins
const CROWN = CAR.height;
const HEAD = { h: 100, r: 14 }; // the headlight

/* the three front windows: [left, right] in u */
const FRONT_WINDOWS = [
  [-97.5, -41],
  [-33, 33],
  [41, 97.5],
];

function geometry(SH) {
  const cam = camera(SH);
  const g = stopDepth(SH);
  const { vp } = cam;
  /* a point on the front face */
  const F = (u, h) => cam.at(X + u, h, g);
  /* the same point `t` units further back */
  const S = (u, h, t) => {
    if (!t) return F(u, h);
    const p = F(u, h);
    const k = cam.further(g, t);
    return [vp[0] + (p[0] - vp[0]) * k, vp[1] + (p[1] - vp[1]) * k];
  };
  /* the scale at a depth `t` behind the front */
  const k = (t) => g * cam.further(g, t);
  return { g, F, S, k, vp };
}

/* the roof's cross-section: eave to crown and back, as [u, h] points */
function roofSection(n = 16) {
  const out = [];
  const over = HALF + 4;
  for (let i = 0; i <= n; i++) {
    const s = -1 + (2 * i) / n;
    /* a low, smooth arch: flatter at the crown, rounder at the eaves */
    const lift = Math.sqrt(1 - s * s);
    out.push([s * over, EAVE + 2 + (CROWN - EAVE - 2) * Math.pow(lift, 0.8)]);
  }
  return out;
}

/* convex hull (monotone chain), for the roof seen end on and receding */
function hull(points) {
  const p = points.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower = [];
  for (const q of p) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], q) <= 0) lower.pop();
    lower.push(q);
  }
  const upper = [];
  for (const q of p.slice().reverse()) {
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], q) <= 0) upper.pop();
    upper.push(q);
  }
  return lower.slice(0, -1).concat(upper.slice(0, -1));
}

/* a circle standing in the plane of the car's side (u fixed), seen in
   perspective: a wheel */
function sideDisc(S, u, h, t, r, n = 20) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    pts.push(S(u, h + r * Math.sin(a), t + r * Math.cos(a)));
  }
  return poly(...pts);
}

/* a quad on the side plane between depths t0 and t1, heights h0 and h1 */
const sideQuad = (S, u, h0, h1, t0, t1) => poly(S(u, h0, t0), S(u, h0, t1), S(u, h1, t1), S(u, h1, t0));
/* a rectangle on the front face */
const frontRect = (F, u0, h0, u1, h1) => poly(F(u0, h0), F(u1, h0), F(u1, h1), F(u0, h1));

/** The headlight, in stage units, for the welcome's light to sit on. */
export function headlight(SH) {
  const { g, F } = geometry(SH);
  const [x, y] = F(0, HEAD.h);
  return { x, y, r: HEAD.r * g };
}

/** The car at rest at the stop, as a list of shapes, back to front. */
export function buildCar(SH) {
  const { g, F, S, k } = geometry(SH);
  const L = CAR.length;
  const W = 3 * g; // the bold outline
  const w2 = 1.8 * g; // inner lines
  const w3 = 1.2 * g; // fine detail
  /* line widths on the side thin out with depth */
  const ws = (t, base = 2) => Math.max(0.6, base * k(t));
  const shapes = [];
  const add = (s) => shapes.push(s);

  const SIDE = -HALF; // the left side plane
  const UNDER = -HALF + 6; // the trucks sit just in from the side

  /* ── under the side: trucks and wheels, solid ink ── */
  for (const tc of [L - 210, 210]) {
    for (const ta of [tc - 66, tc + 66]) {
      add({ d: sideDisc(S, UNDER, 30, ta, 30), fill: "ink", w: ws(ta, 1.5) });
    }
    add({ d: sideQuad(S, UNDER - 2, 24, 56, tc - 104, tc + 104), fill: "ink", w: ws(tc, 1.5) });
    /* the axle boxes, a touch of paper in the black */
    for (const ta of [tc - 66, tc + 66]) add({ d: sideQuad(S, UNDER - 3, 26, 38, ta - 9, ta + 9), fill: "lampRim", w: ws(ta, 1) });
  }
  /* the underframe between the trucks */
  add({ d: sideQuad(S, UNDER + 4, 32, SILL, 20, L - 20), fill: "ink", w: ws(L / 2, 1.5) });

  /* ── the trolley poles, first, so the roof hides their feet ── */
  /* the rear pole, raised: from its base near the rear of the roof up and
     back to the wire, with the shoe riding on it */
  const poleBase = S(0, CROWN + 12, L - 250);
  const reach = Math.sqrt(330 * 330 - (AVENUE.wireHeight - CROWN - 12) ** 2);
  const tipT = L - 250 + reach;
  const tip = S(0, AVENUE.wireHeight, tipT);
  add({ d: line(S(-10, CROWN, L - 270), S(-10, CROWN + 12, L - 250), S(10, CROWN + 12, L - 250), S(10, CROWN, L - 230)), w: ws(L, 2.4) });
  add({ d: line(poleBase, S(0, AVENUE.wireHeight - 6, tipT - 14)), w: Math.max(2, 3.4 * k(L)) });
  add({ d: poly(S(0, AVENUE.wireHeight - 9, tipT - 22), S(0, AVENUE.wireHeight - 9, tipT + 10), S(0, AVENUE.wireHeight, tipT + 8), S(0, AVENUE.wireHeight, tipT - 20)), fill: "ink", w: Math.max(1, 2 * k(tipT)) });
  add({ d: circle(tip, Math.max(1.2, 3 * k(tipT))), fill: "ink" });

  /* the front pole, tied down along the roof: its base stand back on the
     roof, its head caught under the hook over the front */
  const fp = (h, t) => S(0, h, t);
  add({ d: line(fp(CROWN, 320), fp(CROWN + 22, 320)), w: 2.4 * k(320) });
  add({ d: line(fp(CROWN + 22, 320), fp(CROWN + 6, 6)), w: 3.2 * k(100) });
  add({ d: poly(fp(CROWN + 2, 0), fp(CROWN + 2, 14), fp(CROWN + 10, 14), fp(CROWN + 10, 0)), fill: "ink", w: 1.2 * g });

  /* ── the roof, end on and receding ── */
  const section = roofSection();
  const roofPts = hull(section.map(([u, h]) => F(u, h)).concat(section.map(([u, h]) => S(u, h, L))));
  add({ d: poly(...roofPts), fill: "roof", w: W });

  /* ── the left side ── */
  add({ d: sideQuad(S, SIDE, SILL, EAVE, 0, L), fill: "olive", w: W });
  /* the header band under the eave, and the drip rail */
  add({ d: sideQuad(S, SIDE, WIN[1], EAVE, 0, L), fill: "olive", w: ws(L / 3) });
  add({ d: line(S(SIDE - 3, EAVE + 1, 0), S(SIDE - 3, EAVE + 1, L)), w: ws(0, 2.4) });
  /* the belt rail */
  add({ d: sideQuad(S, SIDE, BELT[0], BELT[1], 0, L), fill: "oliveDark", w: ws(L / 3) });
  /* the skirt line along the bottom */
  add({ d: line(S(SIDE, SILL + 12, 0), S(SIDE, SILL + 12, L)), w: ws(L / 3, 1.2) });

  /* the doors, one at each end */
  for (const [t0, t1] of [
    [18, 84],
    [L - 82, L - 16],
  ]) {
    const tm = (t0 + t1) / 2;
    add({ d: sideQuad(S, SIDE, SILL - 18, WIN[1], t0, t1), fill: "door", w: ws(tm, 2.4) });
    /* the folding leaves, each with a tall light */
    add({ d: line(S(SIDE, SILL - 18, tm), S(SIDE, WIN[1], tm)), w: ws(tm, 1.4) });
    for (const [a, b] of [
      [t0 + 6, tm - 5],
      [tm + 5, t1 - 6],
    ]) {
      add({ d: sideQuad(S, SIDE, 150, WIN[1] - 10, a, b), fill: "interior", w: ws(tm, 1.4) });
    }
    /* the step */
    add({ d: sideQuad(S, SIDE + 3, SILL - 30, SILL - 22, t0 + 4, t1 - 4), fill: "ink", w: ws(tm, 1) });
  }

  /* the row of tall windows, evenly spaced in depth */
  const N = 12;
  const first = 100;
  const last = L - 100;
  const pitch = (last - first) / N;
  for (let i = 0; i < N; i++) {
    const t0 = first + i * pitch + 8;
    const t1 = t0 + pitch - 16;
    const tm = (t0 + t1) / 2;
    add({ d: sideQuad(S, SIDE, WIN[0], WIN[1], t0, t1), fill: "frame", w: ws(tm, 2) });
    add({ d: sideQuad(S, SIDE, WIN[0] + 6, WIN[1] - 6, t0 + 6, t1 - 6), fill: "interior", w: ws(tm, 1.4) });
    /* the upper sash */
    add({ d: sideQuad(S, SIDE, 220, 224, t0 + 6, t1 - 6), fill: "frame", w: ws(tm, 1.2) });
    /* a seat back through the glass */
    add({ d: line(S(SIDE, 190, t0 + 12), S(SIDE, 190, t1 - 12)), w: ws(tm, 1.6) });
  }

  /* ── the dark under the front, and the lifeguard fender ── */
  const under = (u, h) => S(u, h, 24);
  add({ d: poly(under(-82, 0), under(82, 0), under(92, BUMPER[0] + 2), under(-92, BUMPER[0] + 2)), fill: "ink", w: w2 });
  /* the fender: a slatted tray low across the front, on two arms */
  const fender = (u, h) => S(u, h, -14);
  for (const u of [-60, 60]) add({ d: line(F(u, BUMPER[0]), fender(u, 26)), w: W });
  add({ d: poly(fender(-84, 6), fender(84, 6), fender(88, 31), fender(-88, 31)), fill: "ink", w: W });
  for (const [h0, h1] of [
    [8, 13],
    [16, 21],
    [24, 29],
  ]) {
    add({ d: poly(fender(-84 - (h0 - 6) / 6, h0), fender(84 + (h0 - 6) / 6, h0), fender(84 + (h1 - 6) / 6, h1), fender(-84 - (h1 - 6) / 6, h1)), fill: "roof", w: w3 });
  }

  /* ── the front face ── */
  /* the body, sill to eave, olive */
  add({ d: frontRect(F, -HALF, BUMPER[1] - 4, HALF, EAVE), fill: "olive", w: W });
  /* the bumper and anticlimber, a black band with two small lamps */
  add({ d: frontRect(F, -HALF - 5, BUMPER[0], HALF + 5, BUMPER[1]), fill: "ink", w: W });
  add({ d: line(F(-HALF - 3, BUMPER[1] - 7), F(HALF + 3, BUMPER[1] - 7)), w: w3, stroke: "oliveDark" });
  for (const u of [-HALF + 14, HALF - 14]) {
    add({ d: circle(F(u, 60), 5.5 * g), fill: "lamp", w: 1.6 * g, stroke: "lampRim" });
  }

  /* the dash: a cream line inset, the number, the headlight, the gong */
  add({ d: frontRect(F, -HALF + 9, BUMPER[1] + 7, HALF - 9, DASH_TOP - 7), w: 1.6 * g, stroke: "cream" });
  const [nx, ny] = F(0, 128);
  add({ text: "921", x: nx, y: ny, size: 27 * g, font: "serif", fill: "numeral", align: "center" });

  const lampAt = F(0, HEAD.h);
  add({ d: circle(lampAt, HEAD.r * 1.9 * g), fill: "glow" });
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + Math.PI / 10;
    /* skip the rays that would cut the numerals */
    if (Math.sin(a) < -0.8) continue;
    const r0 = (HEAD.r + 5) * g;
    const r1 = (HEAD.r + 12) * g;
    add({
      d: line(
        [lampAt[0] + r0 * Math.cos(a), lampAt[1] + r0 * Math.sin(a)],
        [lampAt[0] + r1 * Math.cos(a), lampAt[1] + r1 * Math.sin(a)],
      ),
      w: 2 * g,
    });
  }
  add({ d: circle(lampAt, HEAD.r * g), fill: "lampRim", w: W });
  add({ d: circle(lampAt, (HEAD.r - 4) * g), fill: "lamp", w: w2 });

  /* the gong-lamp to the right of the headlight */
  add({ d: circle(F(52, HEAD.h), 6.5 * g), fill: "brass", w: w2 });
  add({ d: circle(F(52, HEAD.h), 2.5 * g), fill: "ink" });

  /* two short lines of fare lettering, lower left */
  add({ d: line(F(-88, 92), F(-58, 92)), w: 1.6 * g, stroke: "cream" });
  add({ d: line(F(-88, 84), F(-66, 84)), w: 1.6 * g, stroke: "cream" });

  /* the belt rail, and the header band under the roof */
  add({ d: frontRect(F, -HALF, BELT[0], HALF, BELT[1]), fill: "oliveDark", w: W });
  add({ d: line(F(-HALF, WIN[1]), F(HALF, WIN[1])), w: w2 });

  /* the three tall front windows: red frames, signs at the top, the warm
     inside of the car through the glass */
  const signs = [
    { text: "RTA", fill: "rta", size: 10 },
    { text: "ST. CHARLES", fill: "signWhite", size: 7.4 },
    { text: "12", fill: "signWhite", size: 10 },
  ];
  FRONT_WINDOWS.forEach(([u0, u1], i) => {
    add({ d: frontRect(F, u0, WIN[0], u1, WIN[1]), fill: "frame", w: W });
    const g0 = u0 + 5;
    const g1 = u1 - 5;
    add({ d: frontRect(F, g0, WIN[0] + 5, g1, SIGN[0] - 3), fill: "interior", w: w2 });
    const top = SIGN[0] - 3;
    if (i === 1) {
      /* down the aisle: the far end of the car, its door and a window */
      add({ d: frontRect(F, -13, WIN[0] + 12, 13, top - 14), fill: "interiorDark", w: w3 });
      add({ d: frontRect(F, -7, WIN[0] + 30, 7, top - 20), fill: "interior", w: w3 });
      /* the ceiling and floor lines running to it */
      add({ d: line(F(g0, top), F(-13, top - 14)), w: w3 });
      add({ d: line(F(g1, top), F(13, top - 14)), w: w3 });
    }
    /* seat backs, rows of them stepping away */
    for (const [h, inset] of [
      [WIN[0] + 17, 0],
      [WIN[0] + 27, 7],
    ]) {
      if (i === 1) {
        add({ d: line(F(g0 + inset, h), F(-15, h)), w: w2 });
        add({ d: line(F(15, h), F(g1 - inset, h)), w: w2 });
      } else {
        add({ d: line(F(g0 + inset + 4, h), F(g1 - inset - 4, h)), w: w2 });
      }
    }
    /* a ceiling lamp */
    add({ d: circle(F((g0 + g1) / 2, top - 8), 2.6 * g), fill: "lamp", w: w3 });
    /* the sign band */
    add({ d: frontRect(F, g0, SIGN[0], g1, SIGN[1]), fill: signs[i].fill, w: w2 });
    const [tx, ty] = F((g0 + g1) / 2, SIGN[0] + 4.5);
    add({ text: signs[i].text, x: tx, y: ty, size: signs[i].size * g, font: "sans", fill: "ink", align: "center" });
  });

  /* the roof, end on: a smooth low arch over the header */
  add({ d: poly(F(-HALF - 4, EAVE - 2), ...section.map(([u, h]) => F(u, h)), F(HALF + 4, EAVE - 2)), fill: "roof", w: W });
  /* the destination box's little marker lamps at the roof corners */
  for (const u of [-HALF + 8, HALF - 8]) add({ d: circle(F(u, EAVE + 6), 3 * g), fill: "brass", w: w3 });

  return shapes;
}
