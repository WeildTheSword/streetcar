"""High resolution character art (SCRUM-219): src/assets/peeps.

The people drawings (Pablo Stanley's Open Peeps, CC0) were 240 by 324, so a
character on a Retina screen, or any figure drawn bigger than that, came out
soft. This rebuilds every drawing at 4x (960 by 1296; 3x, 720 by 972, with
--scale 3), with the method proven in the onboarding scan storyboard:

1. Scale the alpha and the ink (how white each pixel is) up 8x with Lanczos.
2. Pull both through a steep sigmoid, so a soft edge becomes a crisp one.
3. Box-reduce to 4x, which anti-aliases the crisp edge again.
4. Re-seed the skin and clothes masks at the new size: each solid pixel of
   the old masks seeds its part, edge pixels go to the nearest seed, and a
   mask is its part times the new ink, so a tint never lands on a line.

The aspect ratio is unchanged, so faceCrop.js and every CSS size still hold.

It always reads the 240 by 324 originals from the phone's copy
(mobile/assets/peeps, which the website's set was copied from and which this
script never writes), so running it again rebuilds the same files rather
than upscaling an upscaled one. It writes over src/assets/peeps/peep-<id>.png
and src/assets/peeps/tint/{skin,clothes}-<id>.png, keeping the names.

    cd frontend && python3 scripts/build-hd-peeps.py [--scale 4|3] [--contact PATH]
    cd frontend && python3 scripts/build-hd-peeps.py --check

--check exits 0 only if every src/assets/peeps/*.png is 960 by 1296 (or
every one is 720 by 972), each has a non-empty alpha channel, they add up to
6 MB or less, each alpha bounding box scaled back to 240 by 324 is within
2 px of the original's, every mask is the size of its drawing, and one
person recoloured with a non-default skin and clothes, the way
CharacterFigure lays a tint over the drawing, changes both parts and leaves
the lines dark.

Needs Pillow only.
"""
import argparse
import math
import re
import sys
from pathlib import Path

from PIL import Image, ImageChops, ImageFilter, ImageMath

FRONTEND = Path(__file__).resolve().parent.parent
TARGET = FRONTEND / "src/assets/peeps"
SOURCE = FRONTEND.parent / "mobile/assets/peeps"

ORIGINAL = (240, 324)
SIZES = {4: (960, 1296), 3: (720, 972)}
BUDGET = 6_000_000  # bytes, for the drawings in src/assets/peeps/*.png
BBOX_SLACK = 2  # px at 240 by 324
K_INK = 18  # sigmoid steepness for the alpha and the ink
K_PART = 10  # and for the blurred part labels
PART_BLUR = 3.0  # px at 8x

# The check's recolour, through a non-default swatch from palette.js for each part.
CHECK_PEEP = 13
CHECK_SKIN = "#b4805f"  # Cocoa
CHECK_CLOTHES = "#bfe8cf"  # Mint

TONES = ["#f9e3d3", "#f1cdb3", "#e3b394", "#cf9a7a", "#b4805f", "#926349"]
PASTEL = ["#f7c5cc", "#fad2b4", "#f5be9a", "#f8e7a6", "#bfe8cf",
          "#cfe3c8", "#bfddf3", "#c9cff5", "#d9ccf2", "#ebc5e6"]


# ── float maps as Pillow "F" images, 0..1 ───────────────────────────

def math_(fn, **images):
    return ImageMath.lambda_eval(lambda a: fn(a), **images)


def alpha_of(img):
    return img.convert("RGBA").getchannel("A").convert("F").point(lambda v: v / 255)


def white_of(img):
    """How white each pixel is: alpha times luminance (the drawings are black ink on white fills)."""
    r, g, b, a = img.convert("RGBA").split()
    return math_(
        lambda m: (m["r"] * 0.2126 + m["g"] * 0.7152 + m["b"] * 0.0722) * m["a"] / (255.0 * 255.0),
        r=r.convert("F"), g=g.convert("F"), b=b.convert("F"), a=a.convert("F"),
    )


def clip01(f):
    return math_(lambda m: m["min"](m["max"](m["x"], 0.0), 1.0), x=f)


def to_l(f):
    return math_(lambda m: m["convert"](m["min"](m["max"](m["x"] * 255.0 + 0.5, 0.0), 255.0), "L"), x=f)


def sigmoid_table(k, n):
    """Steep sigmoid at 0.5, rescaled so 0 stays 0 and 1 stays 1, as a lookup table of n steps to 0..255."""
    f = lambda v: 1 / (1 + math.exp(-k * (v - 0.5)))
    lo, hi = f(0), f(1)
    return [round(255 * min(max((f(i / (n - 1)) - lo) / (hi - lo), 0), 1)) for i in range(n)]


SIG_INK = sigmoid_table(K_INK, 65536)
SIG_PART = sigmoid_table(K_PART, 256)


def sigmoid16(f):
    """F (0..1) through the ink sigmoid at 16-bit input precision, back to F."""
    i = math_(lambda m: m["convert"](m["min"](m["max"](m["x"] * 65535.0 + 0.5, 0.0), 65535.0), "I"), x=f)
    return i.point(SIG_INK, "L").convert("F").point(lambda v: v / 255)


def up(f, n):
    return f.resize((f.width * n, f.height * n), Image.LANCZOS)


def down(f, size):
    return clip01(f.resize(size, Image.BOX))


def minimum(a, b):
    return math_(lambda m: m["min"](m["a"], m["b"]), a=a, b=b)


# ── the masks' parts ────────────────────────────────────────────────

def pixels(f):
    return list(f.getdata())


def move_specks(w, none, skin, clothes):
    """Tiny untinted specks touching a tinted part are gaps in the mask, not art:
    give them to the part they touch. The white of an eye, lens rims and hair
    highlights are bigger or touch no tint, so they stay white."""
    width, height = w.size
    maps = [none, skin, clothes]
    label = []
    for vals in zip(*maps):
        top = max(vals)
        label.append(-1 if top < 0.25 else vals.index(top))
    seen = [False] * len(label)
    for start in range(len(label)):
        if label[start] != 0 or seen[start]:
            continue
        blob, stack = [], [start]
        seen[start] = True
        while stack:
            p = stack.pop()
            blob.append(p)
            x, y = p % width, p // width
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                nx, ny = x + dx, y + dy
                q = ny * width + nx
                if 0 <= nx < width and 0 <= ny < height and not seen[q] and label[q] == 0:
                    seen[q] = True
                    stack.append(q)
        if len(blob) > 4:
            continue
        inside = set(blob)
        ring = set()
        for p in blob:
            x, y = p % width, p // width
            for dx in (-1, 0, 1):
                for dy in (-1, 0, 1):
                    nx, ny = x + dx, y + dy
                    q = ny * width + nx
                    if 0 <= nx < width and 0 <= ny < height and q not in inside:
                        ring.add(q)
        ns = sum(1 for q in ring if label[q] == 1)
        nc = sum(1 for q in ring if label[q] == 2)
        if ns + nc == 0:
            continue
        target = skin if ns >= nc else clothes
        for p in blob:
            target[p] = max(target[p], none[p])
            none[p] = 0.0


def seeds(w, skin_mask, clothes_mask):
    """Solid pixels only, as 0/1 F maps for the untinted white, the skin and the clothes."""
    w_, s_, c_ = pixels(w), pixels(skin_mask), pixels(clothes_mask)
    none = [min(max(a - b - c, 0.0), 1.0) for a, b, c in zip(w_, s_, c_)]
    s_, c_ = list(s_), list(c_)
    move_specks(w, none, s_, c_)
    core_n = [1.0 if a > 0.6 and n > 0.5 else 0.0 for a, n in zip(w_, none)]
    core_s = [1.0 if v > 0.5 else 0.0 for v in s_]
    core_c = [1.0 if v > 0.5 else 0.0 for v in c_]
    out = []
    for data in (core_n, core_s, core_c):
        f = Image.new("F", w.size)
        f.putdata(data)
        out.append(f)
    return out


def parts(classes, n, size):
    """Soft part weights at the final size: argmax of the 8x part maps where one
    is confident, the nearest confident part elsewhere, blurred, sharpened and
    normalised so they add up to 1."""
    big = [up(c, n) for c in classes]
    a, b, c = big
    # 0 unknown, 1 untinted, 2 skin, 3 clothes
    label = math_(
        lambda m: m["convert"](
            (m["a"] >= m["b"]) * (m["a"] >= m["c"]) * (m["a"] > 0.5) * 1
            + (m["b"] > m["a"]) * (m["b"] >= m["c"]) * (m["b"] > 0.5) * 2
            + (m["c"] > m["a"]) * (m["c"] > m["b"]) * (m["c"] > 0.5) * 3,
            "L",
        ),
        a=a, b=b, c=c,
    )
    for _ in range(8 * n):  # grow each part into the unknown pixels, 8 source px at most
        unknown = label.point(lambda v: 255 if v == 0 else 0)
        if unknown.getbbox() is None:
            break
        label = Image.composite(label.filter(ImageFilter.MaxFilter(3)), label, unknown)
    region = []
    for k in (1, 2, 3):
        hit = label.point(lambda v, k=k: 255 if v == k else 0)
        r = hit.filter(ImageFilter.GaussianBlur(PART_BLUR)).point(SIG_PART)
        region.append(r.convert("F").point(lambda v: v / 255))
    region = normalise(region)
    return normalise([down(r, size) for r in region])


def normalise(region):
    total = math_(lambda m: m["max"](m["a"] + m["b"] + m["c"], 0.000001), a=region[0], b=region[1], c=region[2])
    return [math_(lambda m: m["r"] / m["t"], r=r, t=total) for r in region]


# ── build ───────────────────────────────────────────────────────────

def peep_ids():
    return sorted(int(re.match(r"peep-(\d+)\.png$", p.name).group(1)) for p in TARGET.glob("peep-*.png"))


def original(rel):
    img = Image.open(SOURCE / rel)
    if img.size != ORIGINAL:
        sys.exit(f"{SOURCE / rel} is {img.size}, not the {ORIGINAL} original: rebuild from git instead")
    return img.convert("RGBA")


def rgba(grey, alpha):
    g, a = to_l(grey), to_l(alpha)
    return Image.merge("RGBA", (g, g, g, a))


def white_rgba(alpha):
    one = Image.new("L", alpha.size, 255)
    return Image.merge("RGBA", (one, one, one, to_l(alpha)))


def build_one(pid, scale):
    n, size = 2 * scale, SIZES[scale]
    pic = original(f"peep-{pid:03d}.png")
    a0, w0 = alpha_of(pic), white_of(pic)
    a8 = sigmoid16(up(a0, n))
    w8 = minimum(sigmoid16(up(w0, n)), a8)
    a4 = down(a8, size)
    w4 = minimum(down(w8, size), a4)
    grey = math_(lambda m: (m["a"] > 0.001) * m["w"] / m["max"](m["a"], 0.001), w=w4, a=a4)
    out = {TARGET / f"peep-{pid:03d}.png": rgba(grey, a4)}
    skin_p, clothes_p = SOURCE / f"tint/skin-{pid:03d}.png", SOURCE / f"tint/clothes-{pid:03d}.png"
    if skin_p.exists() and clothes_p.exists():
        skin0 = alpha_of(original(f"tint/skin-{pid:03d}.png"))
        clothes0 = alpha_of(original(f"tint/clothes-{pid:03d}.png"))
        _, skin, clothes = parts(seeds(w0, skin0, clothes0), n, size)
        out[TARGET / f"tint/skin-{pid:03d}.png"] = white_rgba(math_(lambda m: m["r"] * m["w"], r=skin, w=w4))
        out[TARGET / f"tint/clothes-{pid:03d}.png"] = white_rgba(math_(lambda m: m["r"] * m["w"], r=clothes, w=w4))
    for path, img in out.items():
        img.save(path, optimize=True)
    return pid


def build(scale, contact):
    for pid in peep_ids():
        build_one(pid, scale)
        print(f"peep {pid:03d}", flush=True)
    files = sorted(TARGET.glob("*.png"))
    sizes = [p.stat().st_size for p in files]
    print(f"{len(files)} drawings, {sum(sizes)} bytes, {min(sizes)} to {max(sizes)} each")
    if contact:
        contact_sheet(Path(contact))
        print(f"contact sheet: {contact}")


# ── recolour, as CharacterFigure lays a tint over the drawing ───────

def hex_rgb(h):
    return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))


def recolour(pid, skin, clothes):
    """The drawing, then each part's colour laid over it through its mask (source over)."""
    pic = Image.open(TARGET / f"peep-{pid:03d}.png").convert("RGBA")
    out = pic.convert("RGB")
    for part, colour in (("skin", skin), ("clothes", clothes)):
        if colour:
            mask = Image.open(TARGET / f"tint/{part}-{pid:03d}.png").convert("RGBA").getchannel("A")
            out = Image.composite(Image.new("RGB", pic.size, hex_rgb(colour)), out, mask)
    return pic, out


# ── check ───────────────────────────────────────────────────────────

def check():
    problems = []
    files = sorted(TARGET.glob("*.png"))
    if not files:
        problems.append(f"no drawings in {TARGET}")
    sizes = {Image.open(p).size for p in files}
    if len(sizes) != 1 or next(iter(sizes)) not in SIZES.values():
        problems.append(f"drawings are {sorted(sizes)}, not all {SIZES[4]} or all {SIZES[3]}")
    total = sum(p.stat().st_size for p in files)
    if total > BUDGET:
        problems.append(f"drawings add up to {total} bytes, over {BUDGET}")
    for p in files:
        img = Image.open(p)
        if "A" not in img.getbands() or img.getchannel("A").getbbox() is None:
            problems.append(f"{p.name}: no alpha")
            continue
        sx, sy = img.width / ORIGINAL[0], img.height / ORIGINAL[1]
        box = img.getchannel("A").getbbox()
        scaled = (box[0] / sx, box[1] / sy, box[2] / sx, box[3] / sy)
        was = Image.open(SOURCE / p.name).convert("RGBA").getchannel("A").getbbox()
        if max(abs(a - b) for a, b in zip(scaled, was)) > BBOX_SLACK:
            problems.append(f"{p.name}: alpha box {tuple(round(v, 1) for v in scaled)} at 240 by 324, was {was}")
        for part in ("skin", "clothes"):
            mask = TARGET / f"tint/{part}-{p.name[5:]}"
            if mask.exists() and Image.open(mask).size != img.size:
                problems.append(f"{mask.name}: {Image.open(mask).size}, not the drawing's {img.size}")
    if not problems:
        problems += check_recolour()
    for line in problems:
        print("FAIL", line)
    if problems:
        return 1
    print(f"ok: {len(files)} drawings at {next(iter(sizes))}, {total} bytes, recolour changes skin and clothes")
    return 0


def check_recolour():
    pid = CHECK_PEEP
    pic, out = recolour(pid, CHECK_SKIN, CHECK_CLOTHES)
    plain = pic.convert("RGB")
    diff = ImageChops.difference(out, plain)
    moved = ImageChops.lighter(ImageChops.lighter(*diff.split()[:2]), diff.split()[2])
    problems = []
    for part in ("skin", "clothes"):
        mask = Image.open(TARGET / f"tint/{part}-{pid:03d}.png").getchannel("A")
        region = mask.point(lambda v: 255 if v >= 128 else 0)
        hist = moved.histogram(mask=region)
        inside, changed = sum(hist), sum(hist[9:])
        if inside < 500 or changed < 0.9 * inside:
            problems.append(f"peep {pid} {part}: {changed} of {inside} pixels changed colour")
    # the lines: solid ink stays dark, so no tint bleeds onto them
    grey, alpha = pic.getchannel("R"), pic.getchannel("A")
    ink = ImageChops.multiply(grey.point(lambda v: 255 if v <= 5 else 0), alpha.point(lambda v: 255 if v >= 240 else 0))
    lit = out.convert("L").histogram(mask=ink)
    if sum(lit) == 0 or sum(lit[26:]) > 0:
        problems.append(f"peep {pid}: {sum(lit[26:])} of {sum(lit)} ink pixels lightened by the tint")
    return problems


# ── contact sheet (for looking at, not a gate) ──────────────────────

def contact_sheet(path):
    ids = peep_ids()
    cols, tw = 5, 384
    th = round(tw * 1296 / 960)
    rows = -(-len(ids) // cols)
    sheet = Image.new("RGB", (cols * tw, rows * th), "#f4efe8")
    for i, pid in enumerate(ids):
        pic, out = recolour(pid, TONES[i % len(TONES)], PASTEL[i % len(PASTEL)])
        tile = Image.new("RGB", pic.size, "#f4efe8")
        tile.paste(out, (0, 0), pic.getchannel("A"))
        sheet.paste(tile.resize((tw, th), Image.LANCZOS), ((i % cols) * tw, (i // cols) * th))
    path.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(path)


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--check", action="store_true", help="verify the bundled drawings; exit 1 on any problem")
    ap.add_argument("--scale", type=int, choices=sorted(SIZES), default=4)
    ap.add_argument("--contact", help="also write a contact sheet PNG here")
    args = ap.parse_args()
    if args.check:
        sys.exit(check())
    build(args.scale, args.contact)


if __name__ == "__main__":
    main()
