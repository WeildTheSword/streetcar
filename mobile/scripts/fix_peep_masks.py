"""Mend the street-crowd colour masks found wrong by audit_peep_masks.py
and by eye (SCRUM-150). Each fix below names the walker, the spot and
what it should be, so the change can be read and rerun.

A mask's alpha is worked out from the drawing, the way the masks were
made: full on white paper, fading to nothing on the dark strokes, and
never more than the drawing's own alpha, so a mask stays inside the
figure and off its lines:

    alpha = min(255, 2 * (grey - 128)) * drawing alpha / 255

Every fix is a fill: from a seed, spread over the pixels lighter than a
stroke (grey > 128) inside a box, stopping at the strokes and at any
extra fence drawn where the drawing leaves a line open; the spread
pixels become that part (skin or clothes) and leave the other mask, or
leave both ("bare": hair and anything held stay white).

    cd mobile && python3 scripts/fix_peep_masks.py

Rerunning it changes nothing. Needs Pillow.
"""
from pathlib import Path

from PIL import Image

HERE = Path(__file__).resolve().parent.parent
PEEPS = HERE / "assets" / "peeps"


def coverage(p):
    grey, a = p[0], p[3]
    full = 255 if grey >= 255 else max(0, 2 * (grey - 128))
    return full * a // 255


def line(x0, y0, x1, y1):
    """The pixels of a straight fence."""
    n = max(abs(x1 - x0), abs(y1 - y0), 1)
    return {(round(x0 + (x1 - x0) * t / n), round(y0 + (y1 - y0) * t / n)) for t in range(n + 1)}


class Walker:
    def __init__(self, n):
        self.n = n
        self.pic = Image.open(PEEPS / f"peep-{n:03d}.png").convert("RGBA")
        self.masks = {p: Image.open(PEEPS / f"tint/{p}-{n:03d}.png").convert("RGBA") for p in ("skin", "clothes")}
        self.px = self.pic.load()
        self.m = {p: im.load() for p, im in self.masks.items()}
        self.changed = 0
        self.log = []
        self.keep = set()  # made bare on purpose: seep() leaves these alone

    def set(self, x, y, part):
        """Make (x, y) `part` ("skin", "clothes" or "bare") and nothing else."""
        before = (self.m["skin"][x, y][3], self.m["clothes"][x, y][3])
        want = coverage(self.px[x, y])
        after = tuple(want if part == p else 0 for p in ("skin", "clothes"))
        if before != after:
            for p, a in zip(("skin", "clothes"), after):
                self.m[p][x, y] = (255, 255, 255, a) if a else (0, 0, 0, 0)
            self.changed += 1
            return 1
        return 0

    def spread(self, seed, box, fences=()):
        """The pixels lighter than a stroke joined to `seed` inside `box`."""
        x0, y0, x1, y1 = box
        wall = set()
        for f in fences:
            wall |= line(*f)
        open_ = lambda x, y: (x0 <= x <= x1 and y0 <= y <= y1 and (x, y) not in wall
                              and self.px[x, y][3] > 0 and coverage(self.px[x, y]) > 0)
        if not open_(*seed):
            raise ValueError(f"peep {self.n}: seed {seed} is on a stroke")
        seen, todo = {seed}, [seed]
        while todo:
            x, y = todo.pop()
            for q in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                if q not in seen and open_(*q):
                    seen.add(q)
                    todo.append(q)
        return seen

    def fill(self, part, seed, box, why, fences=()):
        area = self.spread(seed, box, fences)
        if part == "bare":
            self.keep |= area
        n = sum(self.set(x, y, part) for x, y in area)
        self.log.append(f"{why}: {part}, {n} px changed of {len(area)}")

    def pixels(self, part, points, why):
        if part == "bare":
            self.keep |= set(points)
        n = sum(self.set(x, y, part) for x, y in points)
        self.log.append(f"{why}: {part}, {n} px changed")

    def bottom_edge(self):
        """The soft bottom edge where the drawing fades out: each faded
        pixel takes the part of the paper above it, at the drawing's alpha."""
        W, H = self.pic.size
        n = 0
        for x in range(W):
            for y in range(H - 1, H - 60, -1):
                p = self.px[x, y]
                if p[3] == 0 or p[3] == 255 or coverage(p) == 0:
                    continue
                part = None
                for yy in range(y - 1, y - 8, -1):
                    q = self.px[x, yy]
                    if coverage(q) == 0:
                        break
                    s, c = self.m["skin"][x, yy][3], self.m["clothes"][x, yy][3]
                    if s or c:
                        part = "skin" if s >= c else "clothes"
                        break
                if part:
                    n += self.set(x, y, part)
        self.log.append(f"faded bottom edge: {n} px changed")

    def seep(self):
        """Edge pixels the masks just missed: a pixel that is part grey or
        part transparent (never a full white one, which may be a highlight
        or something held), lighter than a stroke, bare, and touching
        white paper of exactly one part, takes that part. It never spreads
        from the pixels it fills, so it reaches one pixel past the white
        and no further, and a second run changes nothing."""
        W, H = self.pic.size
        todo = []
        for y in range(H):
            for x in range(W):
                p = self.px[x, y]
                if (coverage(p) in (0, 255) or (x, y) in self.keep
                        or self.m["skin"][x, y][3] or self.m["clothes"][x, y][3]):
                    continue
                parts = set()
                for xx, yy in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                    if 0 <= xx < W and 0 <= yy < H and coverage(self.px[xx, yy]) == 255:
                        parts |= {k for k in ("skin", "clothes") if self.m[k][xx, yy][3]}
                if len(parts) == 1:
                    todo.append((x, y, parts.pop()))
        n = sum(self.set(x, y, part) for x, y, part in todo)
        self.log.append(f"edge pixels the masks just missed: {n} px changed")

    def save(self):
        for p, im in self.masks.items():
            im.save(PEEPS / f"tint/{p}-{self.n:03d}.png", optimize=True)


def fix(w):
    n = w.n
    if n == 1:
        w.pixels("skin", [(129, 97)], "top of the left lens, one pixel left white")
    if n == 13 or n == 20:
        w.fill("clothes", (108, 155), (100, 138, 135, 185), "left shirt collar flap, was skin",
               fences=[(130, 172, 133, 176)])
        w.fill("clothes", (151, 156), (136, 145, 162, 185), "right shirt collar flap, was skin")
        w.fill("clothes", (161, 156), (158, 153, 166, 160), "shirt at the right shoulder seam, was white")
    if n == 22:
        w.fill("skin", (131, 161), (125, 155, 140, 166), "neck under the beard, was white")
        w.fill("skin", (130, 160), (125, 155, 140, 166), "neck under the beard, was white")
    if n == 23:
        w.fill("clothes", (110, 139), (106, 136, 117, 142), "white sliver at the hood lining by the chin")
        w.pixels("skin", [(118, 139)], "chin side of the lining's line")
        w.fill("clothes", (181, 250), (178, 240, 188, 282), "fold line on the coat, was half coloured")
    if n == 35:
        w.fill("skin", (134, 202), (128, 198, 142, 206), "thumb tip on top of the fist, was white")
    if n == 37:
        w.fill("skin", (208, 188), (203, 184, 213, 193), "inside of the curled fingers, was white")
        w.fill("skin", (212, 172), (210, 170, 214, 174), "white pixel inside the hand")
    if n == 45:
        w.pixels("clothes", [(113, 204), (114, 204), (115, 204), (112, 205)], "shirt beside the thumb, left white by SCRUM-147")
        w.pixels("skin", [(119, 204), (120, 204), (121, 204), (117, 205), (118, 205), (119, 205), (120, 205),
                          (117, 206), (118, 206), (117, 207)], "thumb base, was skin and clothes both")
        w.pixels("bare", [(116, 208), (116, 209), (113, 212), (112, 213), (111, 214)], "thumb outline, skin was on the stroke")
        w.fill("skin", (166, 201), (163, 200, 168, 203), "fingertip, was skin and clothes both")
    if n == 48:
        fence = line(116, 57, 127, 57)
        head = w.spread((115, 80), (80, 30, 150, 100), fences=[(116, 57, 127, 57)])
        spikes = [(x, y) for x in range(80, 151) for y in range(30, 93)
                  if (x, y) not in head and (x, y) not in fence and coverage(w.px[x, y]) > 0]
        w.pixels("bare", spikes, "hair spikes, were skin")
        w.fill("clothes", (162, 155), (158, 150, 170, 162), "corner of the hood, was white")
        w.fill("clothes", (168, 157), (158, 150, 170, 162), "corner of the hood, was white")
        w.fill("skin", (165, 217), (162, 212, 168, 223), "palm below the controller, was white")
    if n == 54:
        w.fill("skin", (161, 209), (158, 207, 164, 211), "crease in the left hand, was white")
        w.fill("clothes", (77, 224), (60, 205, 106, 245), "fold line on the left sleeve, was half coloured")
        w.fill("clothes", (97, 259), (78, 250, 112, 270), "fold line on the left sleeve, was half coloured")
    if n == 68:
        for seed in ((155, 86), (157, 83), (159, 88)):
            w.fill("skin", seed, (150, 78, 162, 92), "forehead between the bangs, was white")
    if n == 71 or n == 102:
        w.fill("skin", (189, 250), (176, 226, 205, 300), "right arm below the sleeve, was shirt",
               fences=[(183, 278, 183, 300)])
    if n == 78:
        w.fill("clothes", (69, 158), (62, 150, 80, 170), "hood behind the hair, was white")
    if n == 94:
        w.fill("clothes", (155, 55), (150, 50, 160, 60), "headscarf band beside the knot, was white")
        w.pixels("clothes", [(120, 54)], "headscarf, one pixel left white")
    if n == 105:
        w.pixels("skin", [(x, y) for x in range(117, 137) for y in (138, 139)], "bottom of the neck, was skin and clothes both")
        w.pixels("clothes", [(116, 139), (137, 138), (137, 139), (138, 139), (139, 139)] + [(x, 140) for x in range(113, 141)],
                 "shirt collar under the neck, was white or both")
        w.pixels("bare", [(113, 60), (114, 60), (113, 61), (114, 61), (114, 62)], "hair highlight, skin had spilled in")
        w.pixels("bare", [(125, 226), (128, 226)], "white lapel lines, shirt colour had spilled in")
    w.seep()
    w.bottom_edge()


def main():
    from audit_peep_masks import IDS
    for n in IDS:
        w = Walker(n)
        fix(w)
        if w.changed:
            w.save()
        print(f"peep {n:3d}: {w.changed} px changed")
        for row in w.log:
            if not row.endswith(" 0 px changed") and " 0 px changed of" not in row:
                print("   ", row)


if __name__ == "__main__":
    import sys
    sys.path.insert(0, str(Path(__file__).resolve().parent))
    main()
