/* ══ St. Charles Avenue ═══════════════════════════════════
   Everything in the opening picture except the streetcar: the sky, the
   road, the grassy neutral ground with its two tracks, the trolley wires
   and the catenary poles between them, the live oaks arching over the
   avenue with Mardi Gras beads caught in their limbs, a Garden District
   mansion or two, and, nearer than the stopped car, one more pole, the
   CAR STOP sign and a big oak framing the picture.

   `buildStreet(SH)` returns `{ back, front }`: `back` is drawn before the
   streetcar, `front` after it. Both are shape lists in the format of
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
    [-22 + j(1, 10), -70],
    [26 + j(2, 12), -125],
    [6 + j(3, 14), -195],
  ];
  /* [curve, thickness at start, at end] */
  const limbs = [
    /* the long arch over the avenue */
    [[[16, -178], [90 + j(4, 20), -300], [210 + j(5, 30), -380 + j(6, 25)], [340 + j(7, 30), -440 + j(8, 30)]], 32, 9],
    /* up and in */
    [[[2, -188], [20 + j(9, 15), -330], [95 + j(10, 25), -470], [175 + j(11, 30), -610 + j(12, 30)]], 28, 8],
    /* up and back */
    [[[-6, -182], [-40 + j(13, 15), -320], [-64 + j(14, 20), -470], [-30 + j(15, 25), -640]], 26, 8],
    /* low and outward, away from the avenue */
    [[[-10, -150], [-75, -205 + j(16, 15)], [-150 + j(17, 20), -245], [-235 + j(18, 25), -262 + j(19, 25)]], 24, 7],
  ];
  if (!far) {
    /* a second limb springing from the long arch */
    const s = bez(limbs[0][0], 0.45);
    limbs.push([[s, [s[0] + 40, s[1] - 70], [s[0] + 80 + j(20, 20), s[1] - 150], [s[0] + 95 + j(21, 25), s[1] - 240]], 14, 5]);
  }
  const d = [taper(trunk, 84, 46), ...limbs.map(([p, a, b]) => taper(p, a, b, far ? 6 : 10))].join(" ");
  const out = wood(d, w);

  const tip = (i) => limbs[i][0][3];
  const crowns = [
    [tip(3)[0] - 10, tip(3)[1] - 25, 80, 46, "leaf"],
    [tip(2)[0] - 10, tip(2)[1] - 10, 125, 70, "leaf"],
    [tip(1)[0] + 10, tip(1)[1] - 25, 120, 66, "leafLight"],
    [tip(0)[0] - 5, tip(0)[1] - 40, 105, 58, "leaf"],
  ];
  if (!far) crowns.push([tip(4)[0] + 20, tip(4)[1] - 15, 90, 52, "leafLight"]);
  crowns.forEach(([cx, cy, rx, ry, fill], i) => {
    out.push({ d: cloud(cx, cy, rx, ry, 9, seed + i), fill, w });
  });

  if (!far) {
    /* beads caught on the limbs: swags between two points, and loose
       strands dangling below one */
    const A = limbs[0][0];
    const B = limbs[1][0];
    const strings = [
      sag(bez(A, 0.3), bez(A, 0.55), 22 + j(22, 8), 9),
      sag(bez(A, 0.62), bez(A, 0.82), 18 + j(23, 6), 9),
      sag(bez(B, 0.35), [bez(B, 0.35)[0] + 12, bez(B, 0.35)[1] + 6], 28, 9),
      sag(bez(A, 0.7), [bez(A, 0.7)[0] + 10, bez(A, 0.7)[1] + 4], 34, 9),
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
  for (let k = 1; ; k++) {
    const g = gOf(Z / 1.1 + k * 330);
    if (g < 0.045) break;
    poleGs.push(g);
    items.push({ g, shape: placedPole(cam, g) });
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
    [AVENUE.oaks[0], false, Z / 0.56],
    [AVENUE.oaks[1], true, Z / 0.98 + oakStep * 0.5],
  ]) {
    for (let z = z0; ; z += oakStep) {
      const g = gOf(z);
      if (g < 0.04) break;
      items.push({ g, shape: placedOak(cam, X, g, right, seed++) });
    }
  }
  items.sort((a, b) => a.g - b.g);
  for (const it of items) (it.g > gStop ? front : back).push(it.shape);

  /* ── nearer than the stopped car ─────────────────────── */
  /* the CAR STOP sign, at the right edge of the neutral ground */
  {
    const g = Math.min(1, gStop + 0.05);
    const [x, y] = at(70 + (383 - 70) / g, 0, g);
    const s = g;
    const pw = 2.2 * s;
    const top = 300 * s;
    const ph = 104 * s;
    const pwid = 34 * s;
    front.push({ d: poly([x - 4 * s, y], [x + 4 * s, y], [x + 4 * s, y - top], [x - 4 * s, y - top]), fill: "pole", w: pw });
    const y0 = y - top - 6 * s;
    front.push({ d: poly([x - pwid / 2, y0], [x + pwid / 2, y0], [x + pwid / 2, y0 + ph], [x - pwid / 2, y0 + ph]), fill: "sign", w: pw * 1.3 });
    const fs = 11 * s;
    front.push({ text: "CAR", x, y: y0 + ph * 0.44, size: fs, font: "sans", fill: "ink", align: "center" });
    front.push({ text: "STOP", x, y: y0 + ph * 0.76, size: fs, font: "sans", fill: "ink", align: "center" });
  }

  /* no pole nearer than the car: one there would cut down the middle of
     the picture and hide the car's side */

  /* the big oak at the left edge, its limbs across the top */
  front.push({ group: foregroundOak(), transform: [{ translateX: -18 }, { translateY: 650 }, { scale: 0.74 }] });

  return { back, front };
}

/* the foreground oak, in its own units (0.74 of a stage unit) from a
   point 650 below the top of the stage; the trunk runs on down past the
   bottom of any phone, the limbs reach across the top of the picture */
function foregroundOak() {
  const trunk = [
    [-10, 160],
    [-50, -100],
    [70, -190],
    [30, -330],
  ];
  const limbs = [
    /* across the top of the picture */
    [[[34, -300], [150, -450], [330, -560], [640, -620]], 42, 12],
    /* higher, also across */
    [[[170, -462], [270, -600], [420, -740], [600, -820]], 24, 8],
    /* straight up, off the top */
    [[[20, -320], [0, -520], [50, -720], [110, -960]], 40, 18],
    /* out to the left, off the edge */
    [[[6, -260], [-40, -350], [-90, -420], [-150, -460]], 34, 14],
    /* a short one, low, toward the avenue */
    [[[40, -200], [90, -240], [130, -255], [175, -300]], 20, 7],
  ];
  const w = 3.5 / 0.74;
  const d = [taper(trunk, 118, 66, 12), ...limbs.map(([p, a, b]) => taper(p, a, b, 14))].join(" ");
  const out = wood(d, w);
  const crowns = [
    [-60, -700, 130, 85, "leaf", 1],
    [90, -900, 170, 80, "leafLight", 2],
    [330, -900, 160, 72, "leaf", 3],
    [560, -860, 150, 70, "leafLight", 4],
    [660, -650, 110, 60, "leaf", 5],
  ];
  for (const [cx, cy, rx, ry, fill, sd] of crowns) {
    out.push({ d: cloud(cx, cy, rx, ry, 10, sd), fill, w });
  }
  const A = limbs[0][0];
  const B = limbs[1][0];
  const hang = (p, dx, dy, drop) => sag(p, [p[0] + dx, p[1] + dy], drop, 13);
  const strings = [
    sag(bez(A, 0.36), bez(A, 0.58), 44, 13),
    sag(bez(A, 0.64), bez(A, 0.86), 36, 13),
    hang(bez(A, 0.5), 14, 10, 60),
    hang(bez(A, 0.74), 12, 8, 52),
    sag(bez(B, 0.25), bez(B, 0.55), 40, 13),
    hang(bez(B, 0.7), 14, 8, 48),
    hang(bez(limbs[4][0], 0.7), 12, 8, 40),
  ];
  out.push(...beads(strings, 6, 1.6));
  return out;
}
