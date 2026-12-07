import path from "path";

import { TINTS } from "../components/crowd/tints";
import { readPng } from "../testing/png";

/* Each walker is coloured by laying two masks over the drawing, white
   where the skin is and where the clothes are. A light spot the masks
   miss stays white whatever colour is picked, and a mask on a line tints
   the line. scripts/audit_peep_masks.py applies the same rules and draws
   contact sheets; scripts/fix_peep_masks.py records every mend. */

const PEEPS = path.dirname(require.resolve("../../assets/peeps/peep-001.png"));
const SIDE = 4; // a gap has mask within this many pixels to its left and to its right
const UPDOWN = 3; // and within this many above or below

/* Light spots inside the masks that are meant to stay white. */
const ALLOWED = [
  { id: 54, box: [165, 203, 178, 218], why: "the phone she holds shows between her two hands, and what is held stays white" },
];

const pad = (id) => String(id).padStart(3, "0");

const loaded = new Map();

/** The drawing and its two masks, read once per walker. */
function load(id) {
  if (loaded.has(id)) return loaded.get(id);
  const n = pad(id);
  const pic = readPng(path.join(PEEPS, `peep-${n}.png`));
  const skin = readPng(path.join(PEEPS, `tint/skin-${n}.png`));
  const clothes = readPng(path.join(PEEPS, `tint/clothes-${n}.png`));
  loaded.set(id, { pic, skin, clothes });
  return loaded.get(id);
}

const alphaAt = (img, i) => img.rgba[i * 4 + 3];

function lightAt(pic, i) {
  const [r, g, b, a] = pic.rgba.subarray(i * 4, i * 4 + 4);
  return a > 0 && Math.min(r, g, b) >= 240;
}

function strokeAt(pic, i) {
  const [r, g, b, a] = pic.rgba.subarray(i * 4, i * 4 + 4);
  return a > 0 && Math.max(r, g, b) < 128;
}

const allowed = (id, x, y) =>
  ALLOWED.some((a) => a.id === id && x >= a.box[0] && x <= a.box[2] && y >= a.box[1] && y <= a.box[3]);

/** Light pixels neither mask covers but mask surrounds, as "x,y". */
function gaps(id, { pic, skin, clothes }) {
  const { width: W, height: H } = pic;
  const masked = (x, y) => {
    const i = y * W + x;
    return alphaAt(skin, i) > 0 || alphaAt(clothes, i) > 0;
  };
  const found = [];
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (masked(x, y) || !lightAt(pic, y * W + x) || allowed(id, x, y)) continue;
      let left = false;
      let right = false;
      let vert = false;
      for (let d = 1; d <= SIDE; d++) {
        left = left || (x - d >= 0 && masked(x - d, y));
        right = right || (x + d < W && masked(x + d, y));
      }
      for (let d = 1; d <= UPDOWN; d++) {
        vert = vert || (y - d >= 0 && masked(x, y - d)) || (y + d < H && masked(x, y + d));
      }
      if (left && right && vert) found.push(`${x},${y}`);
    }
  }
  return found;
}

/** Pixels where `test(i)` holds, as "x,y". */
function where(W, H, test) {
  const found = [];
  for (let i = 0; i < W * H; i++) if (test(i)) found.push(`${i % W},${Math.floor(i / W)}`);
  return found;
}

const IDS = Object.keys(TINTS).map(Number);

describe("the walkers' colour masks", () => {
  test("cover every walker the crowd can draw", () => {
    // Arrange
    const expected = [1, 2, 4, 13, 20, 22, 23, 26, 35, 37, 42, 44, 45, 48, 54, 68, 69, 71, 78, 81, 91, 94, 98, 102, 105];
    // Act
    const ids = IDS;
    // Assert
    expect(ids).toEqual(expected);
  });

  test.each(IDS)("walker %i: both masks are the drawing's size", (id) => {
    // Arrange
    const { pic, skin, clothes } = load(id);
    // Act
    const sizes = [skin, clothes].map((m) => [m.width, m.height]);
    // Assert
    expect(sizes).toEqual([
      [pic.width, pic.height],
      [pic.width, pic.height],
    ]);
  });

  test.each(IDS)("walker %i: no white gap is left inside the skin or the clothes", (id) => {
    // Arrange
    const images = load(id);
    // Act
    const found = gaps(id, images);
    // Assert
    expect(found).toEqual([]);
  });

  test.each(IDS)("walker %i: neither mask lies on an outline", (id) => {
    // Arrange
    const { pic, skin, clothes } = load(id);
    // Act
    const found = where(pic.width, pic.height, (i) => strokeAt(pic, i) && (alphaAt(skin, i) > 0 || alphaAt(clothes, i) > 0));
    // Assert
    expect(found).toEqual([]);
  });

  test.each(IDS)("walker %i: no pixel is both skin and clothes, and none lies outside the figure", (id) => {
    // Arrange
    const { pic, skin, clothes } = load(id);
    const W = pic.width;
    const H = pic.height;
    // Act
    const both = where(W, H, (i) => alphaAt(skin, i) > 0 && alphaAt(clothes, i) > 0);
    const outside = where(W, H, (i) => alphaAt(pic, i) === 0 && (alphaAt(skin, i) > 0 || alphaAt(clothes, i) > 0));
    // Assert
    expect({ both, outside }).toEqual({ both: [], outside: [] });
  });
});

describe("readPng", () => {
  test("reads a mask's size and its white, part covered pixels", () => {
    // Arrange
    const file = path.join(PEEPS, "tint/skin-045.png");
    // Act
    const { width, height, rgba } = readPng(file);
    const covered = [];
    for (let i = 0; i < width * height; i++) if (rgba[i * 4 + 3] > 0) covered.push(rgba.slice(i * 4, i * 4 + 3).join());
    // Assert
    expect([width, height]).toEqual([240, 324]);
    expect(covered.length).toBeGreaterThan(1000);
    expect(new Set(covered)).toEqual(new Set(["255,255,255"]));
  });
});
