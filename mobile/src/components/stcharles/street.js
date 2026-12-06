/* ══ St. Charles Avenue ═══════════════════════════════════
   Everything in the opening picture except the streetcar: the sky, the
   road, the grassy neutral ground with its two tracks, the trolley wires
   and the catenary poles between them, the live oaks arching over the
   avenue with Mardi Gras beads caught in their limbs, a Garden District
   mansion or two, and, nearer than the stopped car, one more pole, the
   CAR STOP sign and a big oak framing the picture.

   `buildStreet(SH)` returns `{ back, between, mid, front }`: `back` (the
   ground, the houses) is always behind the streetcar and `front` always
   over it; `between` is the poles, oaks and wires as `{ g, shape }`, far
   to near, for the scene to put in front of the car or behind it by depth
   as the car comes; `mid` is the uprights of the nearer poles, drawn again
   over the car, since a pole stands between the camera and the car's
   side. Both are shape lists in the format of
   ink.js, in stage units (400 wide, SH tall). */

import { AVENUE, Z1, camera, circle, cloud, line, poly, sag, stopDepth } from "./ink.js";

/* ── small helpers ────────────────────────────────────── */

/* a repeatable pseudo-random number in [0, 1) */
const rnd = (i) => {
  const s = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

const bez = (p, t) => {
  const u = 1 - t;
  const a = u * u * u;
  const b = 3 * u * u * t;
  const c = 3 * u * t * t;
  const d = t * t * t;
  return [a * p[0][0] + b * p[1][0] + c * p[2][0] + d * p[3][0], a * p[0][1] + b * p[1][1] + c * p[2][1] + d * p[3][1]];
};
const bezD = (p, t) => {
  const u = 1 - t;
  const a = 3 * u * u;
  const b = 6 * u * t;
  const c = 3 * t * t;
  return [
    a * (p[1][0] - p[0][0]) + b * (p[2][0] - p[1][0]) + c * (p[3][0] - p[2][0]),
    a * (p[1][1] - p[0][1]) + b * (p[2][1] - p[1][1]) + c * (p[3][1] - p[2][1]),
  ];
};

/* a limb or trunk: a cubic curve through four points, `w0` thick at its
   start and `w1` at its end, as a closed outline */
function taper(p, w0, w1, n = 10) {
  const left = [];
  const right = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const b = bez(p, t);
    const d = bezD(p, t);
    const len = Math.hypot(d[0], d[1]) || 1;
    const half = (w0 + (w1 - w0) * t) / 2;
    const nx = -d[1] / len;
    const ny = d[0] / len;
    left.push([b[0] + nx * half, b[1] + ny * half]);
    right.push([b[0] - nx * half, b[1] - ny * half]);
  }
  return poly(...left, ...right.reverse());
}

/* bead strings: every point on every string becomes a bead, the colours
   cycling purple, green, gold; one path per colour */
function beads(strings, r, w) {
  const keys = ["beadPurple", "beadGreen", "beadGold"];
  const paths = ["", "", ""];
  let k = 0;
  for (const s of strings) {
    for (const p of s) {
      paths[k % 3] += circle(p, r) + " ";
      k++;
    }
  }
  return paths.map((d, i) => ({ d: d.trim(), fill: keys[i], w })).filter((s) => s.d);
}

/* the wood of a tree drawn twice, so the trunk and its limbs read as one
   black mass with a single outline: once with a doubled outline, then
   once filled over it, which hides the outlines where the limbs overlap */
const wood = (d, w) => [
  { d, fill: "bark", w: w * 2 },
  { d, fill: "bark" },
];

/* ── a live oak ───────────────────────────────────────────
   Drawn in its own units (stage units at g = 1), trunk foot at the
   origin, growing up (negative y) and reaching its long limbs toward +x,
   which is the middle of the avenue for an oak on the left. */
function oak(seed, w, far) {
  const j = (k, a) => (rnd(seed * 17 + k) - 0.5) * 2 * a;
  const trunk = [
    [0, 0],
    [-22 + j(1, 8), -70],
    [24 + j(2, 10), -125],
    [8 + j(3, 8), -200],
  ];
  /* [curve, thickness at start, at end]; every limb starts inside the
     top of the trunk, thick, so trunk and limbs make one silhouette */
  const limbs = [
    /* the arch over the avenue, high enough to clear the car */
    [[[12, -160], [60 + j(4, 15), -300], [190 + j(5, 25), -455 + j(6, 20)], [330 + j(7, 25), -560 + j(8, 25)]], 38, 9],
    /* up */
    [[[2, -165], [10 + j(9, 10), -330], [50 + j(10, 20), -500], [90 + j(11, 25), -680 + j(12, 25)]], 34, 9],
    /* low and outward, away from the avenue */
    [[[-8, -135], [-70, -195 + j(13, 12)], [-150 + j(14, 15), -238], [-235 + j(15, 20), -255 + j(16, 20)]], 28, 7],
  ];
  const d = [taper(trunk, 84, 40, far ? 6 : 10), ...limbs.map(([p, a, b]) => taper(p, a, b, far ? 6 : 12))].join(" ");
  const out = wood(d, w);

  const [A, U, O] = limbs.map((l) => l[0]);
  const mid = bez(A, 0.55);
  const crowns = [
    [O[3][0] - 5, O[3][1] - 30, 82, 46, "leaf"],
    ...(far ? [] : [[-80, -575, 105, 58, "leafLight"]]),
    [U[3][0], U[3][1] - 30, 125, 68, "leaf"],
    ...(far ? [] : [[mid[0] + 10, mid[1] - 60, 100, 52, "leafLight"]]),
    [A[3][0] - 10, A[3][1] - 30, 110, 58, "leaf"],
  ];
  crowns.forEach(([cx, cy, rx, ry, fill], i) => {
    out.push({ d: cloud(cx, cy, rx, ry, 9, seed + i), fill, w });
  });

  if (!far) {
    /* beads caught high on the arch and on the upright limb */
    const strings = [
      sag(bez(A, 0.5), bez(A, 0.7), 20 + j(22, 6), 9),
      sag(bez(A, 0.74), bez(A, 0.9), 16 + j(23, 5), 9),
      sag(bez(U, 0.45), [bez(U, 0.45)[0] + 10, bez(U, 0.45)[1] + 6], 26, 9),
    ];
    out.push(...beads(strings, 4, w * 0.35));
  }
  return out;
}

/* place an oak at depth g; on the right it is mirrored so its long limbs
   still arch toward the middle */
function placedOak(cam, X, g, right, seed) {
  const [x, y] = cam.at(X, 0, g);
  const w = Math.max(3, 0.55 / g);
  return {
    group: oak(seed, w, g < 0.13),
    transform: [{ translateX: x }, { translateY: y }, { scale: g }, ...(right ? [{ scaleX: -1 }] : [])],
  };
}

/* ── a catenary pole ──────────────────────────────────────
   In its own units, foot at the origin; the pole stands at X 145 and its
   arms reach the wires at X -5 and X 290, 450 up. */
function pole(w, far) {
  const left = AVENUE.leftTrack.wire - AVENUE.poles;
  const right = AVENUE.rightTrack.wire - AVENUE.poles;
  const top = AVENUE.wireHeight + 75;
  const arm = AVENUE.wireHeight + 18;
  const shaft = poly([-10, 0], [10, 0], [6, -top], [-6, -top]);
  const arms = poly([left - 14, -arm + 5], [right + 14, -arm + 5], [right + 14, -arm - 5], [left - 14, -arm - 5]);
  if (far) return [{ d: `${shaft} ${arms}`, fill: "pole", w }];
  const cap = poly([-9, -top], [9, -top], [0, -top - 14]);
  const braces = line([0, -arm + 95], [left * 0.55, -arm]) + " " + line([0, -arm + 95], [right * 0.55, -arm]);
  const hangers = line([left, -arm], [left, -AVENUE.wireHeight]) + " " + line([right, -arm], [right, -AVENUE.wireHeight]);
  return [
    { d: `${braces} ${hangers}`, w: w * 1.1, stroke: "pole" },
    { d: `${shaft} ${cap}`, fill: "pole", w },
    { d: arms, fill: "pole", w },
  ];
}

function placedPole(cam, g) {
  const [x, y] = cam.at(AVENUE.poles, 0, g);
  return {
    group: pole(Math.max(3, 0.5 / g), g < 0.1),
    transform: [{ translateX: x }, { translateY: y }, { scale: g }],
  };
}

/* just the upright of a pole, drawn again over the streetcar: a pole
   stands between the camera and the car's left side, so wherever the two
   overlap on the screen the pole is the nearer and hides the car's side
   and wheels; its arms, braces and wires pass above or behind the car */
function placedShaft(cam, g) {
  const [x, y] = cam.at(AVENUE.poles, 0, g);
  const top = AVENUE.wireHeight + 75;
  const shaft = poly([-10, 0], [10, 0], [6, -top], [-6, -top]);
  const cap = poly([-9, -top], [9, -top], [0, -top - 14]);
  return {
    group: [{ d: `${shaft} ${cap}`, fill: "pole", w: Math.max(3, 0.5 / g) }],
    transform: [{ translateX: x }, { translateY: y }, { scale: g }],
  };
}

/* ── a Garden District mansion ────────────────────────────
   Set back on the right, its long gallery front facing the avenue, so
   the front recedes toward the vanishing point. `X` is the front's
   distance across, `z0` and `len` where it starts and how long it runs
   down the avenue (world units), `deep` how far it goes back from the
   avenue: we see its near end square on. */
function mansion(cam, X, z0, len, deep) {
  const g0 = Z1 / z0;
  const G = (u) => cam.further(g0, u) * g0;
  /* a point on the front, u along the avenue, h up */
  const F = (u, h) => cam.at(X, h, G(u));
  /* a point on the near end, v back from the front, h up */
  const E = (v, h) => cam.at(X + v, h, g0);
  const fq = (u0, u1, h0, h1) => poly(F(u0, h0), F(u1, h0), F(u1, h1), F(u0, h1));
  const eq = (v0, v1, h0, h1) => poly(E(v0, h0), E(v1, h0), E(v1, h1), E(v0, h1));
  const w = 3 * g0;
  const floor1 = 170;
  const floor2 = 340;
  const eave = 360;
  const ridge = 470;
  const out = [];

  /* the roof: a hip, its ridge running down the avenue */
  const R = (u, v, h) => cam.at(X + v, h, G(u));
  out.push({
    d: poly(R(-15, -25, eave), R(len + 15, -25, eave), R(len - deep * 0.45, deep * 0.5, ridge), R(deep * 0.45, deep * 0.5, ridge)),
    fill: "houseRoof",
    w,
  });
  out.push({
    d: poly(R(-15, -25, eave), R(deep * 0.45, deep * 0.5, ridge), R(-15, deep + 25, eave)),
    fill: "houseRoof",
    w,
  });
  /* the walls: the front behind the gallery, and the near end */
  out.push({ d: `${fq(0, len, 0, eave)} ${eq(0, deep, 0, eave)}`, fill: "house", w });

  /* windows with shutters, both floors, on the front and the end */
  let win = "";
  let shut = "";
  const bays = 5;
  for (let i = 0; i < bays; i++) {
    const uc = ((i + 0.5) / bays) * len;
    for (const hb of [40, 210]) {
      if (i === 2 && hb === 40) continue;
      win += fq(uc - 14, uc + 14, hb, hb + 95) + " ";
      shut += fq(uc - 30, uc - 16, hb, hb + 95) + " " + fq(uc + 16, uc + 30, hb, hb + 95) + " ";
    }
  }
  for (const hb of [40, 210]) {
    win += eq(deep * 0.5 - 18, deep * 0.5 + 18, hb, hb + 95) + " ";
    shut += eq(deep * 0.5 - 38, deep * 0.5 - 20, hb, hb + 95) + " " + eq(deep * 0.5 + 20, deep * 0.5 + 38, hb, hb + 95) + " ";
  }
  const door = fq(len / 2 - 20, len / 2 + 20, 0, 130);
  out.push({ d: `${win} ${door}`.trim(), fill: "ink", w: w * 0.6 });
  out.push({ d: shut.trim(), fill: "shutter", w: w * 0.6 });

  /* the two-storey gallery out in front: a floor, columns, railings, a
     cornice */
  const out1 = -55;
  const G2 = (u, v, h) => cam.at(X + v, h, G(u));
  const slab = (h0, h1) => poly(G2(0, out1, h0), G2(len, out1, h0), G2(len, out1, h1), G2(0, out1, h1));
  let cols = "";
  const ncols = 6;
  for (let i = 0; i < ncols; i++) {
    const u = (i / (ncols - 1)) * len;
    for (const [h0, h1] of [
      [12, floor1],
      [floor1 + 12, floor2],
    ]) {
      cols += poly(G2(u - 8, out1, h0), G2(u + 8, out1, h0), G2(u + 8, out1, h1), G2(u - 8, out1, h1)) + " ";
    }
  }
  /* upper railing: a top rail and balusters */
  let rail = line(G2(0, out1, floor1 + 55), G2(len, out1, floor1 + 55));
  const nb = Math.round(len / 22);
  for (let i = 1; i < nb; i++) {
    const u = (i / nb) * len;
    rail += " " + line(G2(u, out1, floor1 + 12), G2(u, out1, floor1 + 55));
  }
  out.push({ d: rail, w: w * 0.55 });
  out.push({ d: `${slab(0, 12)} ${slab(floor1, floor1 + 12)} ${slab(floor2, eave)}`, fill: "houseTrim", w });
  out.push({ d: cols.trim(), fill: "houseTrim", w: w * 0.8 });
  return out;
}

/* ── the avenue ───────────────────────────────────────── */
export function buildStreet(SH) {
  const cam = camera(SH);
  const { vp, at, further } = cam;
  const gStop = stopDepth(SH);
  const Z = Z1;
  const gOf = (z) => Z / z;
  const back = [];
  const mid = [];
  const front = [];

  /* sky, road, the horizon */
  back.push({ d: poly([-10, -10], [410, -10], [410, vp[1]], [-10, vp[1]]), fill: "sky" });
  back.push({ d: poly([-10, vp[1]], [410, vp[1]], [410, SH + 10], [-10, SH + 10]), fill: "road" });
  /* lawns beyond the roadways, where the houses stand */
  const lawnR = at(820, 0, 3);
  const lawnL = at(-520, 0, 3);
  back.push({ d: poly(vp, [420, vp[1]], lawnR), fill: "grassDark", w: 1.5 });
  back.push({ d: poly(vp, lawnL, [-20, vp[1]]), fill: "grassDark", w: 1.5 });
  back.push({ d: line([-10, vp[1]], [410, vp[1]]), w: 1.5 });

  /* the neutral ground between the kerbs */
  const [kl, kr] = AVENUE.kerbs;
  back.push({ d: poly(vp, at(kl, 0, 3), at(kr, 0, 3)), fill: "grass", w: 2.5 });

  /* the two track beds, ties, rails */
  const tracks = [AVENUE.leftTrack, AVENUE.rightTrack];
  for (const t of tracks) {
    back.push({ d: poly(vp, at(t.ties[0] - 18, 0, 1.4), at(t.ties[1] + 18, 0, 1.4)), fill: "bed", w: 1.5 });
  }
  const tieStep = 62;
  const tieDepth = 20;
  const zNear = Z / 1.08;
  const zFar = Z / 0.07;
  const nTies = Math.floor((zFar - zNear) / tieStep);
  const band = 8;
  for (const t of tracks) {
    for (let b = 0; b * band < nTies; b++) {
      let d = "";
      let gMid = 0;
      for (let i = b * band; i < Math.min(nTies, (b + 1) * band); i++) {
        const g1 = gOf(zNear + i * tieStep);
        const g2 = g1 * further(g1, tieDepth);
        d += poly(at(t.ties[0], 0, g1), at(t.ties[1], 0, g1), at(t.ties[1], 0, g2), at(t.ties[0], 0, g2)) + " ";
        if (i === b * band) gMid = g1;
      }
      back.push({ d: d.trim(), fill: "road", w: Math.max(0.35, 2.2 * gMid) });
    }
  }
  for (const t of tracks) {
    for (const X of t.rails) {
      back.push({ d: poly(vp, at(X - 7, 0, 1.4), at(X + 7, 0, 1.4)), fill: "ink" });
    }
  }

  /* grass tufts in the neutral ground, clear of the beds */
  const bands = [[], [], [], []];
  let placed = 0;
  for (let i = 0; placed < 64 && i < 400; i++) {
    const X = kl + 20 + rnd(i * 3 + 1) * (kr - kl - 40);
    const inBed = tracks.some((t) => X > t.ties[0] - 26 && X < t.ties[1] + 26);
    if (inBed) continue;
    const g = 0.12 + Math.pow(rnd(i * 3 + 2), 0.7) * 0.95;
    const [x, y] = at(X, 0, g);
    if (x < -5 || x > 405) continue;
    const s = 9 * g;
    const d = line([x - s * 0.5, y - s * 0.8], [x - s * 0.15, y], [x, y - s], [x + s * 0.15, y], [x + s * 0.5, y - s * 0.75]);
    bands[Math.min(3, Math.floor(g * 4))].push(d);
    placed++;
  }
  bands.forEach((ds, i) => {
    if (ds.length) back.push({ d: ds.join(" "), stroke: "grassDark", w: Math.max(0.6, 1.8 * ((i + 0.5) / 4)) });
  });

  /* the mansions, set back on the right; everything on the avenue stands
     in front of them */
  back.push(...mansion(cam, 1000, 820, 520, 380));
  back.push(...mansion(cam, 860, 2300, 480, 360));

  /* poles, oaks and wire spans, sorted by depth and drawn far to near */
  const items = [];
  const poleGs = [];
  /* the nearest stands just behind the stopped car, beside its side */
  for (let k = 0; ; k++) {
    const g = gOf(Z / 0.8 + k * 330);
    if (g < 0.045) break;
    poleGs.push(g);
    items.push({ g, shape: placedPole(cam, g) });
    if (g >= 0.3) mid.push(placedShaft(cam, g));
  }
  /* the wires, broken at the poles so each span sorts with what is
     beside it */
  const cuts = [0.004, ...poleGs.slice().reverse(), 1.1, 2.6];
  for (const X of [AVENUE.leftTrack.wire, AVENUE.rightTrack.wire]) {
    for (let i = 0; i < cuts.length - 1; i++) {
      const g0 = cuts[i];
      const g1 = cuts[i + 1];
      const shape = {
        d: line(at(X, AVENUE.wireHeight, g0), at(X, AVENUE.wireHeight, g1)),
        w: Math.min(2.4, Math.max(0.5, 1.6 * Math.sqrt(g0 * g1))),
      };
      items.push({ g: Math.min(g1, gStop - 0.001) - 1e-4, shape });
    }
  }
  const oakStep = 380;
  let seed = 3;
  for (const [X, right, z0] of [
    [AVENUE.oaks[0], false, Z / 0.42],
    [AVENUE.oaks[1], true, Z / 0.98 + oakStep * 0.5],
  ]) {
    for (let z = z0; ; z += oakStep) {
      const g = gOf(z);
      if (g < 0.04) break;
      /* only oaks whose trunk is in the picture: a limb must be seen to
         grow from its tree */
      const x = at(X, 0, g)[0];
      if (x < -15 || x > 415) continue;
      items.push({ g, shape: placedOak(cam, X, g, right, seed++) });
    }
  }
  items.sort((a, b) => a.g - b.g);
  /* nearer than the stopped car: always over it. The rest are handed back
     with their depth, so the scene can draw the car in front of what it
     has passed and behind what it has not reached yet */
  const between = [];
  for (const it of items) {
    if (it.g > gStop) front.push(it.shape);
    else between.push(it);
  }

  /* ── nearer than the stopped car ─────────────────────── */
  /* the CAR STOP sign, at the right edge of the neutral ground, clear of
     the car's right side (x 365 at the stop) */
  {
    const g = Math.min(1, gStop + 0.05);
    const [x, y] = at(70 + (386 - 70) / g, 0, g);
    const s = g;
    const pw = 2.2 * s;
    const top = 300 * s;
    const ph = 100 * s;
    const pwid = 28 * s;
    front.push({ d: poly([x - 4 * s, y], [x + 4 * s, y], [x + 4 * s, y - top], [x - 4 * s, y - top]), fill: "pole", w: pw });
    const y0 = y - top - 6 * s;
    front.push({ d: poly([x - pwid / 2, y0], [x + pwid / 2, y0], [x + pwid / 2, y0 + ph], [x - pwid / 2, y0 + ph]), fill: "sign", w: pw * 1.3 });
    const fs = 9.5 * s;
    front.push({ text: "CAR", x, y: y0 + ph * 0.44, size: fs, font: "sans", fill: "ink", align: "center" });
    front.push({ text: "STOP", x, y: y0 + ph * 0.76, size: fs, font: "sans", fill: "ink", align: "center" });
  }

  /* no pole nearer than the car: one there would cut down the middle of
     the picture and hide the car's side */

  /* the big oak at the left edge, its limbs across the top */
  front.push(...foregroundOak());

  return { back, between, mid, front };
}

/* the foreground oak, in stage units measured from the top of the stage,
   so its limbs sit in the same place on every phone, well above the car;
   the trunk runs on down past the bottom of the tallest one. Nothing in
   it reaches into the wedge the car sweeps on its way from the vanishing
   point to the stop. */
function foregroundOak() {
  const w = 3.5;
  const trunk = [
    [6, 960],
    [-14, 720],
    [46, 560],
    [30, 410],
  ];
  /* the main limb, arching up and across the top of the picture */
  const A = [
    [28, 450],
    [62, 330],
    [180, 215],
    [430, 120],
  ];
  /* a branch from the main limb, up and off the top */
  const a0 = bez(A, 0.42);
  const ta = bezD(A, 0.42);
  const tl = Math.hypot(ta[0], ta[1]);
  const B = [
    a0,
    [a0[0] + (ta[0] / tl) * 60, a0[1] + (ta[1] / tl) * 60],
    [a0[0] + 120, a0[1] - 130],
    [a0[0] + 150, -30],
  ];
  /* straight up the left edge, off the top */
  const C = [
    [26, 440],
    [12, 320],
    [40, 170],
    [64, -30],
  ];
  /* out to the left, off the edge */
  const D = [
    [22, 480],
    [-6, 440],
    [-40, 410],
    [-80, 395],
  ];
  const d = [
    taper(trunk, 96, 54, 16),
    taper(A, 44, 12, 18),
    taper(B, 22, 9, 12),
    taper(C, 44, 22, 14),
    taper(D, 36, 18, 8),
  ].join(" ");
  const out = wood(d, w);
  const crowns = [
    [-30, 150, 85, 62, "leaf", 1],
    [70, -8, 125, 55, "leafLight", 2],
    [235, 2, 120, 46, "leaf", 3],
    [385, 40, 95, 52, "leafLight", 4],
  ];
  for (const [cx, cy, rx, ry, fill, sd] of crowns) {
    out.push({ d: cloud(cx, cy, rx, ry, 10, sd), fill, w });
  }
  /* beads, all high in the picture: swags along the main limb and the
     branch, and short strands near the top */
  const hang = (p, dx, dy, drop) => sag(p, [p[0] + dx, p[1] + dy], drop, 9.5);
  const strings = [
    sag(bez(A, 0.5), bez(A, 0.66), 24, 9.5),
    sag(bez(A, 0.72), bez(A, 0.9), 20, 9.5),
    hang(bez(A, 0.62), 10, 6, 30),
    sag(bez(B, 0.35), bez(B, 0.7), 18, 9.5),
    sag(bez(C, 0.45), bez(C, 0.7), 16, 9.5),
  ];
  out.push(...beads(strings, 4.5, 1.2));
  return out;
}
