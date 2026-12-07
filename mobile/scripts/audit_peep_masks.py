"""Audit the colour masks of the street-crowd walkers (SCRUM-150).

Each walker has a drawing, assets/peeps/peep-NNN.png, and two masks the
same size, assets/peeps/tint/skin-NNN.png and clothes-NNN.png: white
where that part is, with the alpha saying how much. The app lays each
mask over the drawing with a tintColor, so a light spot a mask misses
stays white whatever colour is picked, and a mask pixel on an outline
tints the line.

The audit reports, per walker:

  gaps     light pixels of the drawing (min RGB >= 240, visible) that
           neither mask covers but mask surrounds: a masked pixel
           within 4 px to the left and within 4 px to the right on the
           row, and one within 3 px up or down. Grouped into connected
           spots, each named after the mask around it.
  outline  mask pixels on the drawing's dark strokes (max RGB < 128)
  outside  mask pixels where the drawing is transparent
  overlap  pixels both masks cover
  split    (to look at, not counted) light areas of the drawing that
           the masks share out between skin, clothes and bare: the
           pixels of the smaller share, so a mask spilling past a line
           into the next area, or a corner it missed, shows up

    cd mobile && python3 scripts/audit_peep_masks.py [--ids 45,105]
    python3 scripts/audit_peep_masks.py --sheets DIR   # also draw contact sheets

The jest test src/__tests__/peep-masks.test.js applies the same gap and
outline rules on every run. Needs Pillow.
"""
import argparse
import sys
from collections import deque
from pathlib import Path

from PIL import Image, ImageDraw

HERE = Path(__file__).resolve().parent.parent
PEEPS = HERE / "assets" / "peeps"
IDS = [1, 2, 4, 13, 20, 22, 23, 26, 35, 37, 42, 44, 45, 48, 54, 68, 69, 71, 78, 81, 91, 94, 98, 102, 105]

LIGHT = 240  # min RGB at or above this is paper
DARK = 128  # max RGB below this is a stroke
SIDE, UPDOWN = 4, 3

# light spots inside the masks meant to stay white: (walker, x0, y0, x1, y1, why);
# src/__tests__/peep-masks.test.js keeps the same list
ALLOWED = [
    (54, 165, 203, 178, 218, "the phone she holds shows between her two hands"),
]

VIVID = ("#8a5a3c", "#3c6fd1")
LIGHT_PAIR = ("#F9E3D3", "#BFDDF3")
DARK_PAIR = ("#926349", "#C9CFF5")


def load(n):
    pic = Image.open(PEEPS / f"peep-{n:03d}.png").convert("RGBA")
    skin = Image.open(PEEPS / f"tint/skin-{n:03d}.png").convert("RGBA")
    clothes = Image.open(PEEPS / f"tint/clothes-{n:03d}.png").convert("RGBA")
    return pic, skin, clothes


def grids(pic, skin, clothes):
    W, H = pic.size
    px = list(pic.get_flattened_data())
    sa = list(skin.getchannel("A").get_flattened_data())
    ca = list(clothes.getchannel("A").get_flattened_data())
    return W, H, px, sa, ca


def is_light(p):
    return p[3] > 0 and min(p[:3]) >= LIGHT


def is_dark(p):
    return p[3] > 0 and max(p[:3]) < DARK


def find_gaps(W, H, px, sa, ca, n=None):
    """Uncovered light pixels enclosed by mask, as {index: part}."""
    masked = [s > 0 or c > 0 for s, c in zip(sa, ca)]
    allowed = [a[1:5] for a in ALLOWED if a[0] == n]
    gaps = {}
    for y in range(H):
        row = y * W
        for x in range(W):
            i = row + x
            if masked[i] or not is_light(px[i]):
                continue
            if any(x0 <= x <= x1 and y0 <= y <= y1 for x0, y0, x1, y1 in allowed):
                continue
            left = any(masked[row + x - d] for d in range(1, SIDE + 1) if x - d >= 0)
            right = any(masked[row + x + d] for d in range(1, SIDE + 1) if x + d < W)
            vert = any(
                masked[(y + d) * W + x] for d in range(-UPDOWN, UPDOWN + 1) if d and 0 <= y + d < H
            )
            if left and right and vert:
                s = c = 0
                for yy in range(max(0, y - SIDE), min(H, y + SIDE + 1)):
                    for xx in range(max(0, x - SIDE), min(W, x + SIDE + 1)):
                        s += sa[yy * W + xx] > 0
                        c += ca[yy * W + xx] > 0
                gaps[i] = "skin" if s >= c else "clothes"
    return gaps


def regions(W, H, px):
    """The drawing's light areas, 4-connected, as lists of pixel indices."""
    light = [is_light(p) for p in px]
    seen = [False] * (W * H)
    found = []
    for start in range(W * H):
        if not light[start] or seen[start]:
            continue
        seen[start] = True
        area, q = [start], [start]
        while q:
            i = q.pop()
            x, y = i % W, i // W
            for xx, yy in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                j = yy * W + xx
                if 0 <= xx < W and 0 <= yy < H and light[j] and not seen[j]:
                    seen[j] = True
                    area.append(j)
                    q.append(j)
        found.append(area)
    return found


def components(indices, W):
    """Group pixel indices into 8-connected spots."""
    left = set(indices)
    spots = []
    while left:
        start = left.pop()
        spot, q = [start], [start]
        while q:
            i = q.pop()
            x, y = i % W, i // W
            for dy in (-1, 0, 1):
                for dx in (-1, 0, 1):
                    j = (y + dy) * W + (x + dx)
                    if j in left and 0 <= x + dx < W:
                        left.remove(j)
                        spot.append(j)
                        q.append(j)
        spots.append(spot)
    return spots


def audit(n):
    pic, skin, clothes = load(n)
    W, H, px, sa, ca = grids(pic, skin, clothes)
    gaps = find_gaps(W, H, px, sa, ca, n)
    leaks = {"outline": {}, "outside": {}, "overlap": {}}
    for i in range(W * H):
        for part, a in (("skin", sa[i]), ("clothes", ca[i])):
            if not a:
                continue
            if is_dark(px[i]):
                leaks["outline"][i] = part
            if px[i][3] == 0:
                leaks["outside"][i] = part
        if sa[i] and ca[i]:
            leaks["overlap"][i] = "both"
    # a light area should be one part, or none: list the pixels of any
    # area the masks split, by the part that has fewer of them (or bare)
    split = {}
    for area in regions(W, H, px):
        tally = {"skin": [], "clothes": [], "bare": []}
        for i in area:
            tally["skin" if sa[i] else "clothes" if ca[i] else "bare"].append(i)
        used = [k for k, v in tally.items() if v]
        if len(used) > 1:
            main = max(used, key=lambda k: len(tally[k]))
            for k in used:
                if k != main:
                    split.update({i: f"{k} in {main}" for i in tally[k]})
    return dict(W=W, H=H, gaps=gaps, leaks=leaks, split=split)


def describe(spots, W, labels):
    rows = []
    for spot in sorted(spots, key=lambda s: (min(s) // W, min(s) % W)):
        xs = [i % W for i in spot]
        ys = [i // W for i in spot]
        parts = sorted({labels[i] for i in spot})
        rows.append(f"{'/'.join(parts):8s} {len(spot):4d} px  x {min(xs)}-{max(xs)}  y {min(ys)}-{max(ys)}")
    return rows


def tinted(pic, skin, clothes, pair):
    out = pic.copy()
    for mask, colour in ((skin, pair[0]), (clothes, pair[1])):
        layer = Image.new("RGBA", pic.size, colour)
        layer.putalpha(mask.getchannel("A"))
        out.alpha_composite(layer)
    return out


def diagnostic(n, result):
    """The drawing with the masks faint, gaps magenta, leaks red, splits orange."""
    pic, skin, clothes = load(n)
    out = tinted(pic, skin, clothes, ("#e7c9b5", "#c4d4f0"))
    W = result["W"]
    px = out.load()
    for i in result["split"]:
        px[i % W, i // W] = (255, 150, 0, 255)
    for i in result["gaps"]:
        px[i % W, i // W] = (255, 0, 255, 255)
    for kind in result["leaks"].values():
        for i in kind:
            px[i % W, i // W] = (255, 0, 0, 255)
    return out


def sheets(dest, results, tag):
    dest.mkdir(parents=True, exist_ok=True)
    bg = (200, 200, 200, 255)
    scale = 4
    cols = 5
    W, H = 240 * scale, 324 * scale
    pairs = {"vivid": [VIVID], "pale": [LIGHT_PAIR, DARK_PAIR], "diag": [None]}
    for name, plist in pairs.items():
        tile_w = W * len(plist)
        rows = (len(IDS) + cols - 1) // cols
        sheet = Image.new("RGBA", (tile_w * cols, H * rows), bg)
        for k, n in enumerate(IDS):
            pic, skin, clothes = load(n)
            for j, pair in enumerate(plist):
                img = diagnostic(n, results[n]) if pair is None else tinted(pic, skin, clothes, pair)
                img = img.resize((W, H), Image.NEAREST)
                x, y = (k % cols) * tile_w + j * W, (k // cols) * H
                sheet.alpha_composite(img, (x, y))
                ImageDraw.Draw(sheet).text((x + 8, y + 8), str(n), fill=(0, 0, 0, 255))
        sheet.save(dest / f"sheet-{name}-{tag}.png")
        # one strip per walker at 2x, small enough to look at
        for n in IDS:
            pic, skin, clothes = load(n)
            tiles = [
                tinted(pic, skin, clothes, VIVID),
                tinted(pic, skin, clothes, LIGHT_PAIR),
                tinted(pic, skin, clothes, DARK_PAIR),
                diagnostic(n, results[n]),
            ]
            strip = Image.new("RGBA", (480 * 4, 648), bg)
            for j, t in enumerate(tiles):
                strip.alpha_composite(t.resize((480, 648), Image.NEAREST), (480 * j, 0))
            (dest / "strips").mkdir(exist_ok=True)
            strip.save(dest / "strips" / f"{n:03d}-{tag}.png")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--ids", help="comma-separated walker ids (default all)")
    ap.add_argument("--sheets", help="directory to write contact sheets into")
    ap.add_argument("--tag", default="now", help="suffix for the sheet file names")
    args = ap.parse_args()
    ids = [int(s) for s in args.ids.split(",")] if args.ids else IDS
    results, bad = {}, 0
    for n in ids:
        r = audit(n)
        results[n] = r
        W = r["W"]
        lines = []
        spots = components(list(r["gaps"]), W)
        for row in describe(spots, W, r["gaps"]):
            lines.append(f"  gap      {row}")
        for kind, found in r["leaks"].items():
            for row in describe(components(list(found), W), W, found):
                lines.append(f"  {kind:8s} {row}")
        for row in describe(components(list(r["split"]), W), W, r["split"]):
            lines.append(f"  split    {row}")
        total = len(r["gaps"]) + sum(len(v) for v in r["leaks"].values())
        bad += bool(total)
        print(f"peep {n:3d}: {len(r['gaps'])} gap px, "
              + ", ".join(f"{len(v)} {k} px" for k, v in r["leaks"].items())
              + f"; {len(r['split'])} px in split areas (look, not counted)")
        print("\n".join(lines)) if lines else None
    if args.sheets:
        if set(ids) != set(IDS):
            results.update({n: audit(n) for n in IDS if n not in results})
        sheets(Path(args.sheets), results, args.tag)
    print(f"{bad} of {len(ids)} walkers have findings")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
