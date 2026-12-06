import { Dither } from "./Dither";

/* ══ Side streetcar ═══════════════════════════════════════
   A Perley Thomas car of the St. Charles line seen broadside, for
   Dither. The scene is a tone field, not a drawing: every part below
   returns a shade from 0 to 1 and the Bayer matrix turns it into dots,
   so the car is lit and shaded rather than outlined.

   The motion is a nine-second loop that joins without a seam. The car
   runs at one steady speed the whole time; what changes is the camera.
   It holds still while the car rolls in from the left, then picks up
   speed until it keeps pace, so the car slows to a stop in the middle of
   the view while the track, ties and overhead wire stream past beneath
   and above it. Then the camera slows again and the car rolls out to the
   right. The ground scrolls exactly 24 tie gaps and 3 wire spans per
   loop, and the wheels turn exactly 111 spoke steps, so the frame at
   nine seconds is the frame at zero. At t = 2.5, the Reduce Motion still,
   the car has just come to rest in the centre. */

export const SIDE_SCENE = `
/* ---- the clock ----
   Times in seconds within one loop. The car crosses the left edge at a
   steady S_SPEED, eases to rest at the centre by S_ARRIVE, holds there
   until S_LEAVE, and eases back up to speed on the way out. S_START is
   where it starts, just off the left of the view: S_SPEED times the
   cruise before the ease plus half the ease. */
const float S_TAU = 6.2831853;
const float S_LOOP = 9.0;
const float S_SPEED = 0.8;
const float S_EASE = 1.2;
const float S_ARRIVE = 2.4;
const float S_LEAVE = 6.6;
const float S_START = 1.44;

/* ---- the layout ----
   The rail top and the contact wire, in view units. Tie gap and wire
   span both divide the 4.32 units the ground scrolls in one loop, and
   the wheel spin is 111 sixths of a turn per loop, so all of them come
   back to where they began. */
const float S_RAIL_Y = -0.42;
const float S_WIRE_Y = 0.6;
const float S_TIE_GAP = 0.18;
const float S_SPAN = 1.44;
const float S_WHEEL_R = 0.062;
const float S_SPIN = 12.915436;

/* Where the car's centre sits on screen at loop time u. Cruise, ease to
   a stop, hold, ease off, cruise: the speed is continuous throughout,
   so nothing jerks. */
float sideCarX(float u) {
  if (u < S_ARRIVE - S_EASE) return -S_START + S_SPEED * u;
  if (u < S_ARRIVE) {
    float s = S_ARRIVE - u;
    return -S_SPEED * s * s / (2.0 * S_EASE);
  }
  if (u < S_LEAVE) return 0.0;
  if (u < S_LEAVE + S_EASE) {
    float s = u - S_LEAVE;
    return S_SPEED * s * s / (2.0 * S_EASE);
  }
  return S_SPEED * S_EASE * 0.5 + S_SPEED * (u - S_LEAVE - S_EASE);
}

/* Value noise for the ballast grit whose lattice wraps every 150 cells
   along x. The ground scrolls 4.32 units a loop, which at 150 / 4.32
   cells per unit is exactly 150 cells, so the grit is the same stones
   when the loop wraps. (Plain noise would differ there: shifting it by
   whole cells still hashes different lattice points.) */
float sideGrit(vec2 g) {
  vec2 i = floor(g);
  vec2 f = fract(g);
  vec2 k = f * f * (3.0 - 2.0 * f);
  float x0 = mod(i.x, 150.0);
  float x1 = mod(i.x + 1.0, 150.0);
  return mix(mix(hash(vec2(x0, i.y)), hash(vec2(x1, i.y)), k.x),
             mix(hash(vec2(x0, i.y + 1.0)), hash(vec2(x1, i.y + 1.0)), k.x), k.y);
}

/* Light the screen-blend way, so a glow brightens whatever is under it
   without ever passing full. */
float sideGlow(float base, float light) {
  return 1.0 - (1.0 - base) * (1.0 - clamp(light, 0.0, 1.0));
}

float scene(vec2 p, float t) {
  /* the whole picture sits a little low, so the car is near the middle
     and the pole's tip stays clear of the capsule's narrowing top */
  p.y += 0.06;
  float u = mod(t, S_LOOP);
  float cx = sideCarX(u);
  /* how far the ground has scrolled: the car's distance travelled less
     the distance it has moved across the screen */
  float cam = S_SPEED * u - cx;
  /* one full turn per loop, to drive anything that drifts */
  float ang = S_TAU * u / S_LOOP;
  /* the body rocks a hair on its springs, nine times a loop */
  float bob = 0.004 * sin(S_TAU * u);

  /* ---- 1. The sky: a faint swirl ----
     Three spiral arms turning once a loop, roughened by value noise
     sampled through a twist that tightens away from the centre, after
     the swirl in the reference. Only the crests of arm plus noise show,
     and never above 0.2, a sparse scatter of dots with black between,
     so the car reads in front of it. It thins toward the bottom, where
     the ground takes over. */
  float sw = ang + 1.7 * length(p);
  vec2 sp = vec2(cos(sw) * p.x - sin(sw) * p.y, sin(sw) * p.x + cos(sw) * p.y);
  float n = 0.7 * noise(sp * 2.4 + 0.8 * vec2(cos(ang), sin(ang)))
          + 0.3 * noise(sp * 5.5 - 0.6 * vec2(sin(ang), cos(ang)));
  float arms = 0.5 + 0.5 * sin(3.0 * atan(p.y, p.x) - 5.0 * length(p) + ang);
  float col = 0.2 * smoothstep(0.62, 1.05, 0.55 * arms + 0.65 * n);
  col *= 0.35 + 0.65 * smoothstep(-0.6, 0.3, p.y);

  /* ---- 2. The track bed ----
     gx is the ground's own x, so everything on the ground moves with
     cam. Ballast is gritty noise, lighter on the left toward the light,
     fading into the dark as it falls away below the ties. */
  float gx = p.x + cam;
  float below = S_RAIL_Y - 0.03 - p.y;
  float depth = clamp(below / 0.2, 0.0, 1.0);
  float grit = sideGrit(vec2(gx, p.y) * 34.722222);
  float ballast = (0.06 + 0.2 * grit) * (0.7 + 0.3 * (1.0 - smoothstep(-0.6, 0.6, p.x)));
  col = mix(col, ballast, fill(-below, 0.01) * (1.0 - depth));

  /* The ties, seen end-on as blocks under the rail, top-lit. */
  float tx = mod(gx, S_TIE_GAP) - 0.5 * S_TIE_GAP;
  float tieY = p.y - (S_RAIL_Y - 0.034);
  float tie = fill(sdBox(vec2(tx, tieY), vec2(0.042, 0.018)), 0.004);
  col = mix(col, 0.2 + 0.32 * smoothstep(-0.018, 0.018, tieY), tie);

  /* The rail: a steel band with a polished bright head. */
  float ry = p.y - S_RAIL_Y;
  float rail = fill(abs(ry + 0.009) - 0.009, 0.003);
  col = mix(col, 0.42 + 0.55 * smoothstep(-0.012, -0.002, ry), rail);

  /* The car's shadow on the bed, thrown a little right by the key light. */
  float shade = (1.0 - smoothstep(0.34, 0.6, abs(p.x - cx - 0.05)))
              * (1.0 - smoothstep(-0.004, 0.004, ry))
              * (1.0 - smoothstep(0.0, 0.16, -ry));
  col *= 1.0 - 0.6 * shade;

  /* ---- 3. The overhead ----
     The contact wire the pole runs on, and above it a messenger wire that
     sags between supports and holds the contact wire up by droppers.
     The supports scroll with the ground, which is what shows the car
     moving while it holds the centre. */
  float wy = p.y - S_WIRE_Y;
  float hx = mod(gx, S_SPAN) - 0.5 * S_SPAN;
  float s = hx / (0.5 * S_SPAN);
  float messY = 0.15 - 0.09 * (1.0 - s * s);
  float dx = mod(gx, S_SPAN / 8.0) - S_SPAN / 16.0;
  float dropper = fill(abs(dx) - 0.0025, 0.002) * step(0.0, wy) * step(wy, messY);
  float spanWire = fill(abs(hx) - 0.003, 0.002) * step(messY - 0.01, wy);
  col = mix(col, 0.3, 0.85 * max(dropper, spanWire));
  col = mix(col, 0.42, fill(abs(wy - messY) - 0.003, 0.003));
  col = mix(col, 0.48 + 0.4 * smoothstep(-0.004, 0.004, wy), fill(abs(wy) - 0.004, 0.003));
  col = mix(col, 0.55, fill(sdBox(vec2(hx, wy - 0.012), vec2(0.014, 0.01)), 0.003));

  /* ---- 4. The car ----
     q is car space: x from -0.52 to 0.52 along the body, y as on screen
     with the rock taken out. lx runs 1 at the left end, nearest the
     light, to 0 at the right. lit is how the ends turn: the car is round
     in plan, so its right end swings away from the light and darkens,
     and its left end catches a rim of it. */
  vec2 q = p - vec2(cx, bob);
  float lx = clamp(0.5 - 0.5 * q.x / 0.52, 0.0, 1.0);
  float lit = (1.0 - 0.45 * smoothstep(0.4, 0.53, q.x))
            + 0.16 * (1.0 - smoothstep(-0.53, -0.42, q.x));
  float wall = (0.58 + 0.2 * lx) * lit;

  /* The car's outline, needed early: the sky is darkened in a soft band
     around it, an air gap that keeps the swirl's dots off its edges. */
  float dBody = sdBox(q - vec2(0.0, -0.035), vec2(0.5, 0.215)) - 0.02;
  float dRoof = sdBox(q - vec2(0.0, 0.222), vec2(0.505, 0.003)) - 0.03;
  float clerHalf = 0.36 + (0.312 - q.y) * 1.6;
  float dCler = max(abs(q.y - 0.281) - 0.031, (abs(q.x) - clerHalf) * 0.53);
  float dCar = min(dBody, min(dRoof, dCler));
  col *= 1.0 - 0.8 * fill(dCar - 0.03, 0.03);

  /* 4a. Running gear, drawn first because the body hangs in front of it.
     Each truck is a dark frame on two spoked wheels. The wheel centre is
     found by side, not folded with abs, so every wheel spins the same way
     (clockwise, rolling right). */
  float under = 0.0;
  float tc = mix(-0.29, 0.29, step(0.0, q.x));
  float ac = tc + mix(-0.075, 0.075, step(tc, q.x));
  vec2 fr = vec2(q.x - tc, p.y - (S_RAIL_Y + S_WHEEL_R + 0.018));
  float frame = fill(sdBox(fr, vec2(0.12, 0.018)) - 0.006, 0.003);
  under = mix(under, 0.16 + 0.26 * smoothstep(-0.02, 0.02, fr.y), frame);
  float spring = fill(sdBox(vec2(q.x - tc, q.y + 0.288), vec2(0.035, 0.022)), 0.003);
  under = mix(under, 0.12, spring);
  /* Under the floor between the trucks: an equipment box and the
     air tank, shaded as a cylinder lit from above. */
  under = mix(under, 0.08, fill(sdBox(q - vec2(0.0, -0.283), vec2(0.17, 0.016)), 0.003));
  float tank = fill(sdBox(q - vec2(0.02, -0.292), vec2(0.08, 0.001)) - 0.012, 0.003);
  under = mix(under, 0.18 + 0.4 * smoothstep(-0.304, -0.28, q.y), tank);
  /* The steps under each door. */
  float stepM = fill(sdBox(vec2(abs(q.x) - 0.44, q.y + 0.282), vec2(0.052, 0.008)), 0.003);
  under = mix(under, (0.3 + 0.35 * smoothstep(-0.29, -0.275, q.y)) * lit, stepM);

  /* The wheels: a rim lit from the upper left, six spokes turned by the
     loop clock, and a hub. */
  vec2 w = vec2(q.x - ac, p.y - (S_RAIL_Y + S_WHEEL_R));
  float wr = length(w);
  float disc = fill(wr - S_WHEEL_R, 0.003);
  float a = atan(w.y, w.x) + S_SPIN * u;
  float spokes = smoothstep(0.55, 0.85, cos(6.0 * a)) * smoothstep(0.012, 0.02, wr);
  float wheel = 0.08 + 0.4 * spokes;
  float rimLight = 0.42 + 0.32 * dot(w / max(wr, 0.001), vec2(-0.6, 0.8));
  wheel = mix(wheel, rimLight, smoothstep(S_WHEEL_R - 0.014, S_WHEEL_R - 0.009, wr));
  wheel = mix(wheel, 0.62, fill(wr - 0.014, 0.003));
  under = mix(under, wheel, disc);

  float gear = max(max(frame, spring), max(disc, stepM));
  gear = max(gear, fill(sdBox(q - vec2(0.0, -0.283), vec2(0.17, 0.016)), 0.003));
  gear = max(gear, tank);
  col = mix(col, under, gear);

  /* 4b. The body side, in three bands. The lower panel curves under the
     car, so it darkens toward the bottom; just below the belt rail it
     sits in the rail's shadow. Above, the window band carries the plain
     wall tone, and the letterboard at the top sits under the shadow of
     the roof's eave. */
  float lowV = clamp((q.y + 0.27) / 0.195, 0.0, 1.0);
  float lower = wall * (0.38 + 0.55 * pow(lowV, 0.55));
  lower *= 1.0 - 0.4 * smoothstep(-0.105, -0.077, q.y);
  float letter = wall * 1.06 * (1.0 - 0.35 * smoothstep(0.165, 0.19, q.y));
  float tone = mix(lower, wall, step(-0.075, q.y));
  tone = mix(tone, letter, step(0.155, q.y));

  /* The belt rail: a rounded moulding, bright on top, dark beneath. */
  float beltV = clamp((q.y + 0.075) / 0.017, 0.0, 1.0);
  tone = mix(tone, wall * (0.45 + 0.95 * smoothstep(0.2, 0.85, beltV)),
             fill(abs(q.y + 0.0665) - 0.0085, 0.002));

  /* The windows: eight in a row, found by repeating space every 0.09 and
     clamping to the eight. Each is a pale sash frame; the big lower
     opening is open, so through it is the dark car interior with a seat
     back and the far side's window as a paler square, and a lit sill
     where the key light lands on the frame's bottom edge. The small
     upper sash keeps its glass, with a diagonal glint. */
  float frameTone = 0.8 * lit * (0.85 + 0.15 * lx);
  float wi = clamp(floor(q.x / 0.09 + 4.0), 0.0, 7.0);
  float wx = q.x - (wi - 3.5) * 0.09;
  float sash = fill(sdBox(vec2(wx, q.y - 0.0475), vec2(0.036, 0.1075)), 0.002);
  float open = fill(sdBox(vec2(wx, q.y - 0.028), vec2(0.03, 0.082)), 0.002);
  float pane = fill(sdBox(vec2(wx, q.y - 0.134), vec2(0.03, 0.014)), 0.002);
  float room = 0.04 + 0.06 * clamp((q.y + 0.054) / 0.164, 0.0, 1.0);
  room = mix(room, 0.15, fill(sdBox(vec2(wx - 0.004, q.y - 0.045), vec2(0.02, 0.045)), 0.003));
  float seat = fill(sdBox(vec2(wx, q.y + 0.03), vec2(0.024, 0.016)) - 0.006, 0.003);
  room = mix(room, 0.16 + 0.22 * smoothstep(-0.05, -0.008, q.y), seat);
  room = mix(room, 0.85 * lit, fill(abs(q.y + 0.051) - 0.003, 0.002));
  float glint = fill(abs(wx + (q.y - 0.134) * 1.4 + 0.006) - 0.004, 0.002);
  tone = mix(tone, frameTone, sash);
  tone = mix(tone, room, open);
  tone = mix(tone, 0.2 + 0.45 * glint, pane);

  /* The doors at each end: a pale frame, two tall panes with a glint,
     and two inset panels below, shaded darker at the top where the
     inset is in shadow. */
  float dx2 = q.x - mix(-0.44, 0.44, step(0.0, q.x));
  float door = fill(sdBox(vec2(dx2, q.y + 0.03), vec2(0.048, 0.185)), 0.002);
  float dpx = abs(dx2) - 0.023;
  float dPane = fill(sdBox(vec2(dpx, q.y - 0.065), vec2(0.016, 0.07)), 0.002);
  float dGlint = fill(abs(dpx + (q.y - 0.065) * 0.5) - 0.004, 0.002);
  float dPanel = fill(sdBox(vec2(dpx, q.y + 0.115), vec2(0.015, 0.08)), 0.002);
  tone = mix(tone, frameTone * 0.92, door);
  tone = mix(tone, 0.14 + 0.4 * dGlint, dPane);
  tone = mix(tone, wall * (0.45 + 0.35 * smoothstep(-0.19, -0.1, q.y)), dPanel);

  /* 4c. The roof. The lower roof is an arch seen end-on to its curve,
     so it brightens as it turns up toward the key light, with a bright
     drip rail along the eave. On top sits the clerestory, the raised
     monitor with its row of small deck lights, its ends sloping down to
     the lower roof: the sloped end facing the light is bright, the far
     one dark. A thin highlight runs along its top. */
  float rv = clamp((q.y - 0.189) / 0.066, 0.0, 1.0);
  float roof = (0.26 + 0.5 * pow(rv, 0.8)) * (0.75 + 0.35 * lx) * lit;
  roof = mix(roof, 0.85 * lit, fill(abs(q.y - 0.193) - 0.003, 0.002));
  tone = mix(tone, roof, fill(dRoof, 0.003));

  float cler = wall * 0.95;
  float li = clamp(floor(q.x / 0.06 + 0.5), -5.0, 5.0);
  float deck = fill(sdBox(vec2(q.x - li * 0.06, q.y - 0.281), vec2(0.02, 0.014)), 0.002);
  cler = mix(cler, 0.16, deck);
  float slope = smoothstep(0.35, 0.37, abs(q.x));
  cler = mix(cler, 0.28 + 0.5 * (1.0 - smoothstep(-0.05, 0.05, q.x)), slope);
  cler = mix(cler, 0.9 * lit, fill(abs(q.y - 0.307) - 0.003, 0.002) * (1.0 - slope));
  tone = mix(tone, cler, fill(dCler, 0.003));

  float car = fill(dCar, 0.003);
  col = mix(col, tone, car);

  /* 4d. The lamps. The headlight sits on the leading (right) end under
     the roof hood: a dark housing, a full-bright lens, then a halo that
     falls off around it and a faint beam thrown ahead and a little down.
     The trailing end has a dim marker lamp. Both are added as light. */
  vec2 hl = vec2(0.548, 0.212);
  col = mix(col, 0.3, fill(sdCircle(q - hl, 0.02), 0.003));
  vec2 lens = q - hl - vec2(0.008, 0.0);
  col = mix(col, 1.0, fill(sdCircle(lens, 0.013), 0.003));
  float along = q.x - hl.x;
  float beam = 0.2 * smoothstep(0.0, 0.06, along) * exp(-max(along, 0.0) / 0.7)
             * exp(-abs(q.y - hl.y + 0.08 * along) / (0.015 + 0.22 * max(along, 0.0)));
  /* At the loop's start the car waits just off the left edge with its
     lamp pointing into the view; fading the light in as the car arrives
     keeps the beam from popping on when the loop wraps. */
  float lampIn = smoothstep(-1.4, -0.75, cx);
  col = sideGlow(col, lampIn * (0.9 * exp(-length(lens) / 0.07) + beam));
  vec2 mk = q - vec2(-0.545, 0.212);
  col = mix(col, 0.45, fill(sdCircle(mk, 0.011), 0.003));
  col = sideGlow(col, 0.16 * exp(-length(mk) / 0.025));

  /* ---- 5. The trolley pole ----
     From a spring base on the clerestory roof, trailing back up to the
     wire. Its length is fixed, so the contact point P is worked out from
     the base each frame and the pole flexes with the body's rock. The
     pole is shaded as a thin rod, brightest down its middle, with the
     trolley wheel a lit dot at the top. */
  vec2 base = vec2(cx - 0.12, 0.318 + bob);
  float rise = S_WIRE_Y - 0.008 - base.y;
  vec2 tip = vec2(base.x - sqrt(max(0.1444 - rise * rise, 0.0)), S_WIRE_Y - 0.008);
  vec2 pd = tip - base;
  vec2 nrm = normalize(vec2(-pd.y, pd.x));
  float across = dot(p - base, nrm) / 0.0055;
  col = mix(col, 0.4 + 0.4 * (1.0 - abs(clamp(across, -1.0, 1.0))),
            fill(sdSegment(p, base, tip) - 0.0055, 0.003));
  float baseM = fill(sdBox(p - base - vec2(0.0, -0.002), vec2(0.032, 0.008)) - 0.003, 0.003);
  col = mix(col, 0.4 + 0.4 * smoothstep(base.y - 0.01, base.y + 0.008, p.y), baseM);
  col = mix(col, 0.78, fill(sdCircle(p - tip, 0.01), 0.003));

  /* ---- 6. Sparks ----
     Eight chances a second, one per eighth-second bucket: hash picks
     roughly one in four to flash. A flash is a hot core, a glow, and six
     rays at a hashed angle, fading out across its bucket. */
  float bucket = floor(u * 8.0);
  float h = hash(vec2(bucket * 0.37, 1.7));
  float flash = step(0.74, h) * (1.0 - fract(u * 8.0));
  vec2 sv = p - tip;
  float sr = length(sv);
  float rays = pow(abs(cos(3.0 * atan(sv.y, sv.x) + h * 40.0)), 24.0);
  float spark = fill(sr - 0.012, 0.004) + 0.9 * exp(-sr / 0.03) + 0.8 * rays * exp(-sr / 0.07);
  col = sideGlow(col, flash * spark);

  return clamp(col, 0.0, 1.0);
}
`;

/** The side-view streetcar in dots; every prop goes through to Dither. */
export function SideStreetcar(props) {
  /* the whole scene repeats every 9 s, so the clock can wind back by it */
  return <Dither scene={SIDE_SCENE} period={9} {...props} />;
}
