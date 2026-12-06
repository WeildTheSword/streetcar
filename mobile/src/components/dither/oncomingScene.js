import { Dither } from "./Dither";

/* ══ Oncoming streetcar ═══════════════════════════════════
   A scene for Dither: a Perley Thomas streetcar coming head-on down
   the St. Charles line toward the viewer, its headlight blooming, under
   the overhead wire. The GLSL below defines `float scene(vec2 p, float t)`
   and leans on the helpers Dither puts before it (sdBox, sdRoundBox,
   sdCircle, sdSegment, hash, noise, fill).

   The whole street is laid out in one simple perspective: an eye 0.6
   units above the rails (the car is 1.1 tall), looking down the track to
   a vanishing point on the horizon. Anything at world position (x, y)
   and depth z lands on screen at VP + (x, y - eye) / z, so the rails,
   the ties, the wire, the catenary poles and the car itself all shrink
   toward the same point and agree with each other.

   Every moving part repeats every 24 seconds (the car's loop is 12, the
   tie and pole scroll and the sway frequencies fit 24 exactly), so the
   clock can be wrapped at 24 without a jump. */

export const ONCOMING_SCENE = `
// ---- the camera and the street ----------------------------------------
// HORIZON is the screen height of the vanishing point. CAM_H is the eye's
// height above the rails in world units. The eye stands a little left of
// the track (CAM_X), which leans the wire and pole so they do not hide each
// other, and VP_X moves the vanishing point back left by the same amount so
// the car is centred when it pulls up close.
const float HORIZON = 0.02;
const float CAM_H = 0.6;
const float CAM_X = 0.08;
const float VP_X = -0.08;
const float WIRE_H = 1.3;     // trolley wire, above the eye
const float CYCLE = 12.0;     // one approach, hold and retreat
const float Z_FAR = 12.0;     // where the car starts, lost in the haze
const float Z_HOLD = 0.95;    // where it stops, filling half the screen
const float SCROLL = 1.6;     // ties and poles slide past, world units a second
const float TIE_GAP = 0.32;
const float POLE_GAP = 2.4;
const float CELL = 0.009;     // about one dither cell in p units, for soft edges
const float TAU = 6.2831853;

// where a world point (x across, y up, z deep) lands on screen
vec2 project(float x, float y, float z) {
  return vec2(VP_X + (x + CAM_X) / z, HORIZON + (y - CAM_H) / z);
}

// The car's distance over the loop. It rolls in from the haze, slowing to
// a stop (an ease-out, so it settles rather than halts), holds and rides
// in place, then backs off into the haze again. The loop starts one second
// in, so t = 0.5 already shows it most of the way in and t = 2.5 (the
// Reduce Motion frame) shows it parked, full size.
float carDepth(float t) {
  float u = mod(t + 1.0, CYCLE);
  if (u < 2.4) {
    float k = 1.0 - u / 2.4;
    return mix(Z_HOLD, Z_FAR, k * k * k);
  }
  if (u < 8.4) return Z_HOLD;
  float k = (u - 8.4) / (CYCLE - 8.4);
  return mix(Z_HOLD, Z_FAR, k * k * (3.0 - 2.0 * k));
}

// ---- the backdrop ---------------------------------------------------------
// A faint, slowly drifting smoke of domain-warped noise, after the swirl in
// Paper's dithering shader: mostly true black (no dots at all) with
// drifting patches of sparse dots, never above 0.21, so it reads as texture
// and never as a shape. The drift runs in circles of 24 seconds so it
// repeats with everything else.
float backdrop(vec2 p, float t) {
  float a = TAU * t / 24.0;
  vec2 drift = 0.6 * vec2(cos(a), sin(a));
  vec2 w = vec2(noise(p * 1.7 + drift), noise(p * 1.7 + vec2(5.2, 1.3) - drift));
  float n = noise(p * 2.6 + (w - 0.5) * 2.4 + drift.yx * 0.5);
  return 0.21 * smoothstep(0.3, 0.9, n);
}

// ---- the street below the horizon ----------------------------------------
// Each screen row below the horizon is one depth z along the ground, so the
// ties, rails and the headlight's pool of light are all drawn in world units
// and come out in perspective for free. Ties and the ground texture slide
// toward the viewer with the scroll; far rows fade into the backdrop as haze.
float street(vec2 p, float t, float zc, float lamp, float bg) {
  float d = HORIZON - p.y;
  float z = CAM_H / max(d, 0.002);
  float wx = (p.x - VP_X) * z - CAM_X;
  float cw = CELL * z;                // one cell, in world units across
  float cz = CELL * z * z / CAM_H;    // one cell, in world units along the track
  float run = z + t * SCROLL;

  // packed earth and grass of the neutral ground, scrolling with the ties
  float tone = 0.1 * noise(vec2(wx * 5.0, run * 2.0));

  // ties: a band every TIE_GAP; once a tie is thinner than a cell it turns
  // into its average grey instead of flickering
  float across = fill(abs(wx) - 0.34, cw);
  float tz = (fract(run / TIE_GAP) - 0.5) * TIE_GAP;
  float tie = fill(abs(tz) - 0.05, cz);
  tie = mix(tie, 0.32, smoothstep(0.03, 0.1, cz)) * across;
  tone = max(tone, 0.26 * tie);

  // the headlight's pool on the ground in front of the car, brightest at
  // its bumper and spreading along the rails
  float ahead = zc - z;
  float pool = lamp * smoothstep(-0.04, 0.04, ahead) * exp(-ahead * 1.3) * exp(-wx * wx * 2.5);

  // the car's shadow right under its front
  tone *= 1.0 - 0.6 * smoothstep(0.12, 0.0, abs(ahead + 0.04)) * fill(abs(wx) - 0.45, 0.05);

  // the two rails, catching the headlight as a bright line
  float rail = fill(abs(abs(wx) - 0.22) - 0.022, cw);
  tone = max(tone, rail * (0.42 + 0.5 * pool));

  tone += 0.3 * pool * (1.0 - tone);

  // haze toward the horizon
  return mix(bg, max(tone, bg * 0.6), smoothstep(0.0, 0.2, d));
}

// ---- overhead: the trolley wire and the catenary ------------------------
// The wire runs straight above the track, so it is a single line leaving
// the vanishing point. Poles stand at the kerbs every POLE_GAP, sliding
// toward the viewer like the ties, each with a span wire across the street
// holding the trolley wire up. These are all behind or above the car where
// they cross it, so they are drawn first and the car covers them.
float overhead(vec2 p, float t, float tone) {
  float d = p.y - HORIZON;
  float z = WIRE_H / max(d, 0.002);
  float wire = fill(abs(p.x - (VP_X + CAM_X / z)) - max(0.012 / z, 0.0045), CELL);
  tone = max(tone, wire * 0.75 * smoothstep(0.0, 0.12, d));

  float ph = fract(t * SCROLL / POLE_GAP);
  for (int i = 0; i < 6; i++) {
    float zk = (float(i) + 1.0 - ph) * POLE_GAP;
    float vis = (1.0 - smoothstep(8.0, 14.0, zk)) * smoothstep(0.4, 1.2, zk);
    float pw = max(0.04 / zk, 0.003);
    float yb = HORIZON - CAM_H / zk;
    float yt = HORIZON + (2.1 - CAM_H) / zk;
    float ym = 0.5 * (yb + yt);
    float hh = 0.5 * (yt - yb);
    vec2 left = vec2(VP_X + (-1.05 + CAM_X) / zk, ym);
    vec2 right = vec2(VP_X + (1.05 + CAM_X) / zk, ym);
    // a round pole: lit on the side facing the street, dark on the far side
    float lp = fill(sdBox(p - left, vec2(pw, hh)), CELL);
    float rp = fill(sdBox(p - right, vec2(pw, hh)), CELL);
    float lshade = 0.3 + 0.18 * clamp((p.x - left.x) / pw, -1.0, 1.0);
    float rshade = 0.3 - 0.18 * clamp((p.x - right.x) / pw, -1.0, 1.0);
    tone = max(tone, vis * max(lp * lshade, rp * rshade));
    // the span wire, a touch above the trolley wire
    float sy = HORIZON + (WIRE_H + 0.05) / zk;
    float span = fill(sdSegment(p, vec2(left.x, sy), vec2(right.x, sy)) - max(0.008 / zk, 0.002), CELL);
    tone = max(tone, vis * span * 0.34);
  }
  return tone;
}

// ---- the streetcar ----------------------------------------------------------
// The car's outline alone: the body box, the arched roof (an ellipse), the
// bumper, the fender and the truck. Used for coverage, and by the scene for
// a thin dark ring round the car that keeps it apart from the glow behind.
float carShape(vec2 q) {
  float body = sdRoundBox(q - vec2(0.0, 0.58), vec2(0.40, 0.38), 0.03);
  float roof = (length((q - vec2(0.0, 0.93)) / vec2(0.415, 0.17)) - 1.0) * 0.17;
  float bumper = sdRoundBox(q - vec2(0.0, 0.17), vec2(0.43, 0.032), 0.016);
  float truck = sdBox(q - vec2(0.0, 0.1), vec2(0.36, 0.1));
  return min(min(body, roof), min(bumper, truck));
}

// ---- the streetcar, in detail------------------------------------------------------
// Drawn flat-on in its own world units: x across from the centre line, y up
// from the rails, 0.82 wide and 1.1 tall. It returns how much of the car
// covers this point (x) and its tone there (y). Every part is shaded rather
// than flat: the front is bowed, so a cylinder falloff darkens it toward
// both sides; light from the sky brightens it toward the roof; windows are
// recessed, darkest under their top frame, with a diagonal reflection.
vec2 streetcar(vec2 q, float soft) {
  float bow = sqrt(max(0.0, 1.0 - (q.x / 0.46) * (q.x / 0.46)));
  float shade = (0.6 + 0.4 * bow) * (0.88 + 0.12 * smoothstep(0.2, 1.0, q.y));

  // the parts again, each needed for its own shading
  float body = sdRoundBox(q - vec2(0.0, 0.58), vec2(0.40, 0.38), 0.03);
  float roof = (length((q - vec2(0.0, 0.93)) / vec2(0.415, 0.17)) - 1.0) * 0.17;
  float bumper = sdRoundBox(q - vec2(0.0, 0.17), vec2(0.43, 0.032), 0.016);
  float fhw = mix(0.29, 0.36, clamp((q.y - 0.03) / 0.11, 0.0, 1.0));
  float fender = max(abs(q.x) - fhw, abs(q.y - 0.085) - 0.055);
  float shell = min(body, roof);
  float cover = fill(carShape(q), soft);

  // truck and wheels: dark, just catching some light on the wheel faces
  float c = 0.1 + 0.08 * fill(abs(abs(q.x) - 0.22) - 0.03, soft);

  // fender: vertical slats with dark gaps, brighter at the top rail
  float slat = smoothstep(0.25, 0.45, abs(fract(q.x / 0.045) - 0.5));
  float fc = mix(0.42, 0.14, slat) * shade + 0.25 * fill(abs(q.y - 0.135) - 0.008, soft);
  c = mix(c, fc, fill(fender, soft));

  // the car body: painted panels, a little darker on the lower dash
  float bc = 0.56 * shade * mix(0.86, 1.0, smoothstep(0.38, 0.42, q.y));
  // a belt rail across the dash and a bright sill under the windows
  bc = max(bc, 0.78 * shade * fill(abs(q.y - 0.405) - 0.009, soft));
  bc = max(bc, 0.86 * shade * fill(abs(q.y - 0.572) - 0.009, soft));
  // a gutter line where the front meets the roof, and the roof itself,
  // a darker canvas that the sky lights from above
  float roofTone = (0.4 + 0.28 * smoothstep(0.95, 1.1, q.y)) * (0.6 + 0.4 * bow);
  bc = mix(bc, roofTone, smoothstep(0.955, 0.965, q.y));
  bc = max(bc, 0.82 * shade * fill(abs(q.y - 0.958) - 0.007, soft));
  // grab handles either side of the dash
  bc = max(bc, 0.85 * fill(sdBox(vec2(abs(q.x) - 0.375, q.y - 0.36), vec2(0.007, 0.12)), soft));
  // the car number plate under the headlight: a dark plate, three pale digits
  float plate = fill(sdBox(q - vec2(0.0, 0.31), vec2(0.065, 0.028)), soft);
  float digits = fill(sdBox(vec2(fract((q.x + 0.045) / 0.03) - 0.5, (q.y - 0.31) / 0.03), vec2(0.18, 0.55)), 0.08)
               * step(abs(q.x), 0.045);
  bc = mix(bc, 0.16 + 0.55 * digits, plate);

  // the three-pane front window: a wide centre pane and two side panes
  // set on the bowed front, so they sit darker. Glass is dark, lifting
  // toward the top where it mirrors the sky, with a reflection streak, and
  // shadowed under the frame above it.
  float cp = sdRoundBox(q - vec2(0.0, 0.72), vec2(0.115, 0.135), 0.02);
  float sp = sdRoundBox(vec2(abs(q.x) - 0.258, q.y - 0.72), vec2(0.1, 0.135), 0.02);
  float pane = min(cp, sp);
  float glass = 0.07 + 0.11 * smoothstep(0.6, 0.85, q.y);
  glass *= 1.0 - 0.5 * smoothstep(0.82, 0.855, q.y);
  glass += 0.22 * fill(abs(q.x * 0.75 + q.y * 0.66 - 0.55) - 0.018, 0.006);
  glass += 0.12 * fill(abs(q.x * 0.75 + q.y * 0.66 - 0.6) - 0.007, 0.006);
  glass *= mix(0.7, 1.0, step(cp, sp));
  // the motorman, a dim shape behind the centre pane
  float man = min(sdCircle(q - vec2(0.03, 0.73), 0.035),
                  sdRoundBox(q - vec2(0.03, 0.6), vec2(0.07, 0.08), 0.04));
  glass = mix(glass, 0.2, 0.7 * fill(man, soft));
  bc = mix(bc, glass, fill(pane, soft));

  // the destination sign box on the front of the roof, lit from inside,
  // with a run of dark letter shapes (ST. CHARLES, at this size a texture)
  float box = sdRoundBox(q - vec2(0.0, 1.03), vec2(0.18, 0.055), 0.01);
  float lit = sdBox(q - vec2(0.0, 1.03), vec2(0.15, 0.033));
  float li = floor((q.x + 0.15) / 0.027);
  float lf = fract((q.x + 0.15) / 0.027);
  float letter = step(0.2, lf) * step(lf, 0.8) * step(abs(q.y - 1.03), 0.02)
               * step(0.25, hash(vec2(li, 4.0))) * step(abs(li - 5.0) + 0.5, 5.5);
  float sc = mix(0.94, 0.4, letter);
  bc = mix(bc, 0.24, fill(box, soft));
  bc = mix(bc, sc, fill(lit, soft));

  // two marker lamps at the upper corners
  bc = max(bc, 0.95 * fill(sdCircle(vec2(abs(q.x) - 0.33, q.y - 0.9), 0.022), soft));

  // the headlight: a chrome bezel, shaded like a ring, round a white lens
  vec2 hl = q - vec2(0.0, 0.47);
  float bez = fill(sdCircle(hl, 0.068), soft);
  bc = mix(bc, 0.5 + 0.35 * clamp(-hl.y / 0.068 + 0.3, 0.0, 1.0), bez);
  bc = mix(bc, 1.0, fill(sdCircle(hl, 0.05), soft));

  c = mix(c, bc, fill(shell, soft));

  // the bumper: a bright top edge rolling into shadow underneath
  float bt = mix(0.4, 0.88, smoothstep(0.14, 0.2, q.y)) * (0.7 + 0.3 * bow);
  c = mix(c, bt, fill(bumper, soft));

  return vec2(cover, c);
}

// ---- the whole picture -----------------------------------------------------
float scene(vec2 p, float t) {
  float tw = mod(t, 24.0);
  float zc = carDepth(tw);
  float s = 1.0 / zc;
  // far off, the car is lost in the haze, so the loop can restart unseen
  float fade = 1.0 - smoothstep(6.0, 11.0, zc);
  float lamp = fade * (0.92 + 0.08 * noise(vec2(tw * 3.0, 0.5)));

  // riding: a slow sway side to side, a little roll, and a bob over each
  // rail joint, all on frequencies that fit the 24 second repeat
  float sx = 0.012 * sin(TAU * tw * 5.0 / 24.0);
  float roll = 0.01 * sin(TAU * tw * 4.0 / 24.0 + 1.0);
  float bob = 0.007 * abs(sin(TAU * tw * 12.0 / 24.0));

  float bg = backdrop(p, tw);
  float tone = bg;
  if (p.y < HORIZON) tone = street(p, tw, zc, lamp, bg);
  tone = overhead(p, tw, tone);

  // the trolley pole, from the back of the roof up and back to the wire,
  // with its harp and wheel at the top. The car's front hides its foot.
  vec2 foot = project(sx - 0.22, 1.06, zc + 0.3);
  vec2 head = project(0.0, CAM_H + WIRE_H, zc + 0.85);
  float pr = max(0.02 * s, 0.004);
  float pole = fill(sdSegment(p, foot, head) - pr, CELL);
  tone = mix(tone, 0.55 + 0.2 * fade, pole * fade);
  tone = mix(tone, 0.7, fill(sdCircle(p - head, pr * 1.6), CELL) * fade);

  // the car, placed at its depth: origin on the rails under its centre,
  // scaled by 1/z, rolled a hair about its middle
  vec2 o = vec2(VP_X + (CAM_X + sx) * s, HORIZON - CAM_H * s + bob * s);
  vec2 q = (p - o) / s - vec2(0.0, 0.5);
  float cr = cos(roll);
  float sr = sin(roll);
  q = vec2(cr * q.x - sr * q.y, sr * q.x + cr * q.y) + vec2(0.0, 0.5);
  tone *= 1.0 - 0.85 * fade * fill(carShape(q) - 2.2 * CELL / s, CELL / s);
  vec2 car = streetcar(q, CELL / s);
  float carTone = mix(bg, car.y, fade);
  tone = mix(tone, carTone, car.x);

  // sparks where the wheel meets the wire: an eighth of a second at a
  // time, a hash decides whether it flashes; when it does, a hot core and
  // a few short streaks thrown outward and falling, fading over the beat
  float sk = floor(tw * 8.0);
  float sf = fract(tw * 8.0);
  float on = step(0.72, hash(vec2(sk, 3.7))) * (1.0 - 0.7 * sf) * fade;
  vec2 d = p - head;
  float spark = exp(-length(d) / (0.012 + 0.012 * s)) + 0.35 * exp(-length(d) / (0.06 + 0.05 * s));
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    float ang = TAU * hash(vec2(sk, fi + 11.0));
    vec2 dir = vec2(cos(ang), sin(ang) * 0.7 - 0.35);
    float len = (0.05 + 0.09 * hash(vec2(fi, sk + 5.0))) * (0.5 + sf) * (0.5 + 0.5 * s);
    spark = max(spark, fill(sdSegment(d, dir * len * 0.3, dir * len) - 0.004, CELL * 0.7));
  }
  tone = 1.0 - (1.0 - tone) * (1.0 - on * clamp(spark, 0.0, 1.0));

  // the headlight's bloom, screened over everything: a tight hot halo, a
  // wide soft glow that washes over a good part of the frame, and a thin
  // horizontal flare. It grows with the car, so far away it is a star.
  vec2 hp = o + (vec2(sr * -0.03, cr * -0.03) + vec2(0.0, 0.5)) * s;
  vec2 hd = p - hp;
  float r = length(hd);
  float halo = 0.6 * exp(-r / (0.03 + 0.05 * s)) + 0.16 * exp(-r / (0.1 + 0.18 * s));
  halo += 0.3 * exp(-abs(hd.y) / (0.005 + 0.008 * s)) * exp(-abs(hd.x) / (0.15 + 0.25 * s));
  tone = 1.0 - (1.0 - tone) * (1.0 - lamp * clamp(halo, 0.0, 1.0));

  return tone;
}
`;

/** The oncoming streetcar, dithered: pass any Dither prop through. */
export function OncomingStreetcar(props) {
  /* every moving part repeats every 24 s, so the clock can wind back by it */
  return <Dither scene={ONCOMING_SCENE} period={24} {...props} />;
}
