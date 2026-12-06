import { Dither } from "./Dither";

/* ══ Chase streetcar ══════════════════════════════════════
   A streetcar racing down its line and pulling up at a stop, seen by a
   camera that finds it from a bird's eye and comes in close. The scene
   is drawn in 3D: for each dot a ray leaves the camera and finds what it
   hits first, the ground with its ties and rails, the car (a lit box with
   windows and a rear door), the platform and its sign, the poles and
   their span wires, the overhead wire, the trolley pole. Everything is
   measured in metres, in the car's own frame: the car sits still with
   its rear at z = 0 and its front at z = 13, and the ground streams back
   under it, which is what reads as speed.

   The story, in seconds of scene time (CHASE below):
   - 0 to hold: straight overhead, the car and its line running up the
     screen;
   - hold to hold + swoop: the camera dives down, in and round behind the
     car's right shoulder;
   - then it keeps swinging round toward the car's side as the car races
     on, brakes from `brake`, and stops at `stop` beside the platform;
     the camera settles at that same moment and holds;
   - the rear door then opens for a passenger to step off. The welcome
     draws that passenger as one of the app's cartoon people, placed with
     chaseProject, so the two meet at the door.

   Tones run from 0 (blank) to 1 (every dot lit): on the welcome the lit
   dots are black, so higher is darker. */

export const CHASE = {
  speed: 14,
  hold: 0.8,
  swoop: 2.2,
  brake: 4.4,
  stop: 6.6,
  /* the rear door on the car's right side: along z, and its height */
  door: { z0: 0.75, z1: 1.95, y0: 0.55, y1: 2.95 },
  /* the platform's top, beside the car on its right */
  platformY: 0.4,
};

/* how far the ground has run back under the car by time t: steady, then
   braking evenly to rest at CHASE.stop */
function runAt(t) {
  const { speed, brake, stop } = CHASE;
  const d = stop - brake;
  if (t < brake) return speed * t;
  const s = Math.min(t - brake, d);
  return speed * brake + speed * (s - (s * s) / (2 * d));
}
/* where the platform is along the ground: beside the car once it stops */
const PLATFORM_Z = runAt(CHASE.stop) - 2.5;

/* a number as an SkSL float literal */
const f = (n) => (Number.isInteger(n) ? `${n}.0` : `${n}`);

/* ---- the camera, once for the shader and once for the welcome ----
   It circles a point on the car: straight overhead at first, holding a
   moment; then a dive down, in and round behind the car's right
   shoulder, tightening as it comes; then a slow swing on round toward the
   car's side and a drift in toward the rear door, which ends exactly
   when the car stops, so the camera moves until then and is still after.
   Each entry is [start, after the dive, added by the settle]. */
const CAM = {
  pitch: [1.553, 0.42, -0.14],
  yaw: [0, 0.42, 0.46],
  dist: [44, 24, -7],
  aimY: [0, 1.2],
  aimZ: [6.5, 7.5, -3.5],
  focal: [1.0, 1.35],
};

const CAMERA_SKSL = `
void chaseCamera(float t, out vec3 cam, out vec3 f, out vec3 r, out vec3 u, out float focal) {
  float k = clamp((t - C_HOLD) / C_SWOOP, 0.0, 1.0);
  k = k * k * (3.0 - 2.0 * k);
  float k2 = k * k * (3.0 - 2.0 * k);
  float settle = smoothstep(C_HOLD + C_SWOOP, C_STOP, t);
  float pitch = mix(${f(CAM.pitch[0])}, ${f(CAM.pitch[1])}, k2) + ${f(CAM.pitch[2])} * settle;
  float yaw = mix(${f(CAM.yaw[0])}, ${f(CAM.yaw[1])}, k) + ${f(CAM.yaw[2])} * settle;
  float dist = mix(${f(CAM.dist[0])}, ${f(CAM.dist[1])}, k) + ${f(CAM.dist[2])} * settle;
  vec3 aim = vec3(0.0, mix(${f(CAM.aimY[0])}, ${f(CAM.aimY[1])}, k),
                  mix(${f(CAM.aimZ[0])}, ${f(CAM.aimZ[1])}, k) + ${f(CAM.aimZ[2])} * settle);
  cam = aim + dist * vec3(sin(yaw) * cos(pitch), sin(pitch), -cos(yaw) * cos(pitch));
  /* a little shake from the rails while racing */
  float ride = smoothstep(C_HOLD + C_SWOOP * 0.7, C_HOLD + C_SWOOP, t)
             * (1.0 - smoothstep(C_BRAKE, C_STOP, t));
  cam.y += ride * (0.03 * sin(31.0 * t) + 0.02 * sin(17.0 * t));
  focal = mix(${f(CAM.focal[0])}, ${f(CAM.focal[1])}, k);
  f = normalize(aim - cam);
  /* right and up from the angles, which stay sound looking straight down */
  r = vec3(cos(yaw), 0.0, sin(yaw));
  u = cross(f, r);
}
`;

const D = CHASE.door;

export const CHASE_SCENE = `
const float C_SPEED = ${f(CHASE.speed)};
const float C_HOLD = ${f(CHASE.hold)};
const float C_SWOOP = ${f(CHASE.swoop)};
const float C_BRAKE = ${f(CHASE.brake)};
const float C_STOP = ${f(CHASE.stop)};
const float C_PLAT_Z = ${f(PLATFORM_Z)};
const float C_PLAT_Y = ${f(CHASE.platformY)};
const float C_TIE_GAP = 1.4;
const float C_POLE_GAP = 16.0;
const float C_POLE_X = 3.4;
const float C_WIRE_Y = 5.6;
const float C_RAIL_X = 0.72;
const float C_FAR = 1.0e9;

/* the box between lo and hi: distance along the ray to where it enters,
   or -1; n is the face it enters through */
float chaseBox(vec3 ro, vec3 rd, vec3 lo, vec3 hi, out vec3 n) {
  vec3 inv = 1.0 / rd;
  vec3 t0 = (lo - ro) * inv;
  vec3 t1 = (hi - ro) * inv;
  vec3 tmin = min(t0, t1);
  vec3 tmax = max(t0, t1);
  float tn = max(max(tmin.x, tmin.y), tmin.z);
  float tf = min(min(tmax.x, tmax.y), tmax.z);
  n = vec3(0.0);
  if (tn > tf || tf < 0.0 || tn < 0.0) return -1.0;
  if (tn == tmin.x) n = vec3(-sign(rd.x), 0.0, 0.0);
  else if (tn == tmin.y) n = vec3(0.0, -sign(rd.y), 0.0);
  else n = vec3(0.0, 0.0, -sign(rd.z));
  return tn;
}

/* a capsule from a to b of radius r (after Inigo Quilez) */
float chaseCapsule(vec3 ro, vec3 rd, vec3 a, vec3 b, float r) {
  vec3 ba = b - a;
  vec3 oa = ro - a;
  float baba = dot(ba, ba);
  float bard = dot(ba, rd);
  float baoa = dot(ba, oa);
  float rdoa = dot(rd, oa);
  float oaoa = dot(oa, oa);
  float qa = baba - bard * bard;
  float qb = baba * rdoa - baoa * bard;
  float qc = baba * oaoa - baoa * baoa - r * r * baba;
  float h = qb * qb - qa * qc;
  if (h < 0.0) return -1.0;
  float t = (-qb - sqrt(h)) / qa;
  float y = baoa + t * bard;
  if (y > 0.0 && y < baba) return t;
  vec3 oc = y <= 0.0 ? oa : ro - b;
  qb = dot(rd, oc);
  qc = dot(oc, oc) - r * r;
  h = qb * qb - qc;
  return h > 0.0 ? -qb - sqrt(h) : -1.0;
}

/* how close to an edge of a face a point is, for the dark outlines */
float chaseEdge(vec2 q, vec2 lo, vec2 hi, float w) {
  vec2 d = min(q - lo, hi - q);
  return 1.0 - smoothstep(0.0, w, min(d.x, d.y));
}

float chaseRun(float t) {
  float d = C_STOP - C_BRAKE;
  if (t < C_BRAKE) return C_SPEED * t;
  float s = min(t - C_BRAKE, d);
  return C_SPEED * C_BRAKE + C_SPEED * (s - s * s / (2.0 * d));
}

${CAMERA_SKSL}

float scene(vec2 p, float t) {
  vec3 cam;
  vec3 f;
  vec3 r;
  vec3 u;
  float focal;
  chaseCamera(t, cam, f, r, u, focal);
  vec3 rd = normalize(f * focal + r * p.x + u * p.y);

  float run = chaseRun(t);
  /* 0 while racing, 1 once stopped: the shake and the sparks stop too */
  float halt = smoothstep(C_BRAKE, C_STOP, t);
  float ride = smoothstep(C_HOLD + C_SWOOP * 0.7, C_HOLD + C_SWOOP, t) * (1.0 - halt);

  float best = C_FAR;
  /* the sky: blank paper */
  float tone = 0.0;

  /* ---- the ground ---- */
  if (rd.y < 0.0) {
    float tg = -cam.y / rd.y;
    vec3 g = cam + rd * tg;
    float gz = g.z + run;
    /* detail fades with distance, where it would only shimmer */
    float near = 1.0 - smoothstep(30.0, 90.0, tg);
    float bed = 1.0 - smoothstep(1.9, 2.3, abs(g.x));
    float grit = noise(vec2(g.x * 3.0, gz * 3.0));
    /* off the bed, sparse specks of gravel and grass, so the ground
       reads as moving without printing a flat grid of dots */
    float speck = 0.3 * smoothstep(0.62, 0.9, noise(vec2(g.x * 1.7, gz * 1.7))) * near;
    float shade = mix(speck, 0.14 + 0.1 * grit * near, bed);
    /* ties, end-on across the bed, streaming back */
    float tie = step(fract(gz / C_TIE_GAP), 0.28) * (1.0 - step(1.35, abs(g.x)));
    shade = mix(shade, mix(0.3, 0.5, near), tie);
    /* the two rails, a polished line each */
    float railW = 0.045 + tg * 0.0025;
    float rail = 1.0 - smoothstep(railW * 0.5, railW, abs(abs(g.x) - C_RAIL_X));
    shade = mix(shade, 0.92, rail);
    /* the car's shadow on the bed */
    float under = (1.0 - smoothstep(1.3, 1.9, abs(g.x - 0.25)))
                * (1.0 - smoothstep(-0.6, 0.4, -g.z)) * (1.0 - smoothstep(12.8, 13.8, g.z));
    shade = mix(shade, 0.75, under * 0.8);
    /* far ground fades to the paper */
    shade = mix(shade, 0.0, smoothstep(50.0, 160.0, tg));
    best = tg;
    tone = shade;
  }

  /* ---- the stop: a platform on the right, its edge striped, and a sign ---- */
  float pz = C_PLAT_Z - run;
  vec3 pn;
  float tp = chaseBox(cam, rd, vec3(1.55, 0.0, pz - 4.0), vec3(4.6, C_PLAT_Y, pz + 9.0), pn);
  if (tp > 0.0 && tp < best) {
    best = tp;
    vec3 h = cam + rd * tp;
    if (pn.y > 0.5) {
      /* the top: pale, with the dark safety stripe along its edge */
      tone = 0.08 + 0.7 * (1.0 - step(0.25, h.x - 1.55));
    } else {
      tone = 0.6;
    }
  }
  float ts = chaseCapsule(cam, rd, vec3(4.0, C_PLAT_Y, pz + 6.0), vec3(4.0, 3.0, pz + 6.0), 0.06);
  if (ts > 0.0 && ts < best) { best = ts; tone = 0.9; }
  vec3 sn;
  ts = chaseBox(cam, rd, vec3(3.97, 2.4, pz + 5.45), vec3(4.03, 3.1, pz + 6.55), sn);
  if (ts > 0.0 && ts < best) {
    best = ts;
    vec3 h = cam + rd * ts;
    /* a dark sign with a pale band across it */
    tone = 0.92 - 0.75 * step(abs(h.y - 2.75), 0.1);
  }

  /* ---- the poles and their span wires, streaming past ---- */
  for (int i = 0; i < 8; i++) {
    float qz = (floor((cam.z + run) / C_POLE_GAP) + float(i)) * C_POLE_GAP - run;
    for (int s = 0; s < 2; s++) {
      float px = s == 0 ? C_POLE_X + 1.6 : -C_POLE_X;
      float tq = chaseCapsule(cam, rd, vec3(px, 0.0, qz), vec3(px, 6.6, qz), 0.14);
      if (tq > 0.0 && tq < best) {
        best = tq;
        vec3 h = cam + rd * tq;
        /* lit from the right, so the left side of each pole is darker */
        tone = 0.62 + 0.25 * step(h.x, px);
      }
    }
    vec3 qn;
    float tw = chaseBox(cam, rd, vec3(-C_POLE_X, 6.05, qz - 0.03), vec3(C_POLE_X + 1.6, 6.12, qz + 0.03), qn);
    if (tw > 0.0 && tw < best) {
      best = tw;
      tone = 0.8;
    }
  }

  /* ---- the car ---- */
  vec3 n;
  float tc = chaseBox(cam, rd, vec3(-1.3, 0.55, 0.0), vec3(1.3, 3.3, 13.0), n);
  if (tc > 0.0 && tc < best) {
    best = tc;
    vec3 h = cam + rd * tc;
    float c = 0.5;
    if (n.x > 0.5) {
      /* the right side, toward the camera and the light */
      vec2 q = vec2(h.z, h.y);
      c = 0.42;
      /* the belt rail under the windows, and the dark skirt */
      c = mix(c, 0.78, step(1.42, q.y) * step(q.y, 1.55));
      c = mix(c, 0.62, step(q.y, 0.95));
      /* a row of windows, each with a glint */
      float wz = fract((q.x - 2.3) / 1.18);
      float win = step(0.1, wz) * step(wz, 0.82) * step(1.7, q.y) * step(q.y, 2.75)
                * step(2.3, q.x) * step(q.x, 12.3);
      float glint = step(abs(wz - 0.35 - 0.12 * (q.y - 1.7)), 0.05);
      c = mix(c, mix(0.95, 0.35, glint), win);
      /* the rear door: framed, and open (dark inside) once the car stops */
      float door = step(${f(D.z0)}, q.x) * step(q.x, ${f(D.z1)}) * step(${f(D.y0)}, q.y) * step(q.y, ${f(D.y1)});
      float rim = min(min(q.x - ${f(D.z0)}, ${f(D.z1)} - q.x), ${f(D.y1)} - q.y);
      float frame = door * (1.0 - step(0.07, rim));
      float open = smoothstep(C_STOP + 0.1, C_STOP + 0.5, t);
      c = mix(c, mix(0.55, 1.0, open), door);
      c = mix(c, 0.95, frame);
      c = mix(c, 0.95, chaseEdge(q, vec2(0.0, 0.55), vec2(13.0, 3.3), 0.08));
    } else if (n.z < -0.5) {
      /* the rear, square to the camera */
      vec2 q = vec2(h.x, h.y);
      c = 0.58;
      float win = step(0.15, abs(q.x)) * step(abs(q.x), 1.0) * step(1.75, q.y) * step(q.y, 2.75);
      c = mix(c, 0.97, win);
      c = mix(c, 0.85, step(1.42, q.y) * step(q.y, 1.55));
      /* the tail lamp, bigger while braking */
      float lamp = 1.0 - step(0.13 + 0.06 * halt, length(q - vec2(0.0, 1.05)));
      c = mix(c, 1.0, lamp);
      c = mix(c, 0.97, chaseEdge(q, vec2(-1.3, 0.55), vec2(1.3, 3.3), 0.08));
    } else if (n.y > 0.5) {
      /* the roof, pale, with a dark ridge down the middle */
      c = 0.18 + 0.55 * (1.0 - step(0.12, abs(h.x)));
      c = mix(c, 0.85, chaseEdge(vec2(h.x, h.z), vec2(-1.3, 0.0), vec2(1.3, 13.0), 0.08));
    } else {
      c = 0.85;
    }
    tone = c;
  }
  /* the trucks under the car */
  vec3 nb;
  float tb = chaseBox(cam, rd, vec3(-1.05, 0.0, 2.4), vec3(1.05, 0.56, 4.8), nb);
  if (tb > 0.0 && tb < best) { best = tb; tone = 0.9; }
  tb = chaseBox(cam, rd, vec3(-1.05, 0.0, 9.2), vec3(1.05, 0.56, 11.8), nb);
  if (tb > 0.0 && tb < best) { best = tb; tone = 0.9; }

  /* ---- the trolley pole, up from the roof and back to the wire ---- */
  vec3 shoe = vec3(0.0, C_WIRE_Y, -3.2);
  float tt = chaseCapsule(cam, rd, vec3(0.0, 3.3, 2.4), shoe, 0.06);
  if (tt > 0.0 && tt < best) { best = tt; tone = 0.95; }

  /* ---- the contact wire, overhead along the line ---- */
  if (rd.y > 0.0) {
    float tw = (C_WIRE_Y - cam.y) / rd.y;
    if (tw > 0.0 && tw < best) {
      vec3 w = cam + rd * tw;
      float ww = 0.02 + tw * 0.0022;
      float wire = 1.0 - smoothstep(ww * 0.5, ww, abs(w.x));
      tone = mix(tone, 0.9 * (1.0 - smoothstep(80.0, 220.0, tw)), wire);
    }
  }

  /* ---- sparks where the pole meets the wire, while racing ---- */
  float bucket = floor(t * 10.0);
  float hsh = hash(vec2(bucket * 0.61, 3.3));
  float flash = step(0.6, hsh) * (1.0 - fract(t * 10.0)) * ride;
  vec3 toShoe = shoe - cam;
  float along = dot(toShoe, rd);
  if (along > 0.0 && along < best + 0.5) {
    float miss = length(toShoe - rd * along) / along;
    tone = max(tone, flash * (exp(-miss / 0.004) + 0.5 * exp(-miss / 0.012)));
  }

  return clamp(tone, 0.0, 1.0);
}
`;

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const smooth = (a, b, x) => {
  const k = clamp01((x - a) / (b - a));
  return k * k * (3 - 2 * k);
};
const mix = (a, b, k) => a + (b - a) * k;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = (a) => {
  const l = Math.hypot(a[0], a[1], a[2]);
  return [a[0] / l, a[1] / l, a[2] / l];
};
const cross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];

/** The camera at scene time t, as the shader has it (the shake left out). */
export function chaseCameraAt(t) {
  const { hold, swoop, stop } = CHASE;
  let k = clamp01((t - hold) / swoop);
  k = k * k * (3 - 2 * k);
  const k2 = k * k * (3 - 2 * k);
  const settle = smooth(hold + swoop, stop, t);
  const pitch = mix(CAM.pitch[0], CAM.pitch[1], k2) + CAM.pitch[2] * settle;
  const yaw = mix(CAM.yaw[0], CAM.yaw[1], k) + CAM.yaw[2] * settle;
  const dist = mix(CAM.dist[0], CAM.dist[1], k) + CAM.dist[2] * settle;
  const aim = [
    0,
    mix(CAM.aimY[0], CAM.aimY[1], k),
    mix(CAM.aimZ[0], CAM.aimZ[1], k) + CAM.aimZ[2] * settle,
  ];
  const cam = [
    aim[0] + dist * Math.sin(yaw) * Math.cos(pitch),
    aim[1] + dist * Math.sin(pitch),
    aim[2] - dist * Math.cos(yaw) * Math.cos(pitch),
  ];
  const fwd = norm(sub(aim, cam));
  const right = [Math.cos(yaw), 0, Math.sin(yaw)];
  const up = cross(fwd, right);
  return { cam, fwd, right, up, focal: mix(CAM.focal[0], CAM.focal[1], k) };
}

/** Where a point of the scene (metres, the car's frame) lands in a box of
 *  w by h points at scene time t: x and y in points from the top left,
 *  and `scale`, points per metre at that depth. Matches Dither with fit 0. */
export function chaseProject(point, t, w, h) {
  const { cam, fwd, right, up, focal } = chaseCameraAt(t);
  const v = sub(point, cam);
  const z = dot(v, fwd);
  const px = (dot(v, right) / z) * focal;
  const py = (dot(v, up) / z) * focal;
  /* Dither: p.y = 1 - 2y/h, and p.x = (2x/w - 1) * (w/h) */
  const aspect = w / h;
  return {
    x: ((px / aspect + 1) / 2) * w,
    y: ((1 - py) / 2) * h,
    scale: (focal / z) * (h / 2),
  };
}

/** The streetcar racing in and stopping at a stop; every prop goes through to Dither. */
export function ChaseStreetcar(props) {
  return <Dither scene={CHASE_SCENE} {...props} />;
}
