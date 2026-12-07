"""Bake the welcome's frozen frame into one picture for small places
such as the log-in header: assets/streetcar-frozen.png at @1x, @2x and @3x.

Shrinking each 240 x 324 drawing on the phone loses the faces, so the
frame is put together here instead: each person coloured through their
masks at full size, then everything shrunk with Lanczos to the exact
pixels each screen density needs. The line is read from
src/components/crowd/StoppingLine.js, and written beside the picture as
streetcar-frozen.json so a test can tell when the two disagree.

    cd mobile && python3 scripts/bake_frozen_frame.py

Needs Pillow. Rerun after changing LINE.
"""
import json, re
from pathlib import Path
from PIL import Image

HERE = Path(__file__).resolve().parent.parent
ASSETS = HERE / "assets"
# the frame in the welcome's points, and the size it is baked at (pt)
FRAME_W, FRAME_H = 390, 200
SCALE = 0.34
CAR = dict(left=10, top=4, width=425, height=107)
PERSON_H = 170
PEOPLE_TOP, FIRST, STEP = 60, -30, 66


def read_line():
    src = (HERE / "src/components/crowd/StoppingLine.js").read_text()
    body = src[src.index("export const LINE = ["):]
    body = body[: body.index("];")]
    pat = r'\{\s*id:\s*(\d+),\s*skin:\s*(null|"#[0-9A-Fa-f]{6}"),\s*clothes:\s*(null|"#[0-9A-Fa-f]{6}")\s*\}'
    return [dict(id=int(i), skin=json.loads(s), clothes=json.loads(c)) for i, s, c in re.findall(pat, body)]


def person(who):
    """The drawing at full size with its colours laid over it."""
    n = f"{who['id']:03d}"
    pic = Image.open(ASSETS / f"peeps/peep-{n}.png").convert("RGBA")
    for part in ("skin", "clothes"):
        if who[part]:
            mask = Image.open(ASSETS / f"peeps/tint/{part}-{n}.png").getchannel("A")
            colour = Image.new("RGBA", pic.size, who[part])
            colour.putalpha(mask)
            pic.alpha_composite(colour)
    return pic


def bake(line, k):
    """The frame at k pixels to a welcome point."""
    W, H = round(FRAME_W * k), round(FRAME_H * k)
    out = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    car = Image.open(ASSETS / "streetcar-wordcar@3x.png").convert("RGBA")
    car = car.resize((round(CAR["width"] * k), round(CAR["height"] * k)), Image.LANCZOS)
    out.alpha_composite(car, (round(CAR["left"] * k), round(CAR["top"] * k)))
    for i, who in enumerate(line):
        pic = person(who)
        h = round(PERSON_H * k)
        w = round(pic.width * h / pic.height)
        pic = pic.resize((w, h), Image.LANCZOS)
        x, y = round((FIRST + i * STEP) * k), round(PEOPLE_TOP * k)
        layer = Image.new("RGBA", out.size, (0, 0, 0, 0))
        layer.paste(pic, (x, y), pic)
        out.alpha_composite(layer)
    return out


if __name__ == "__main__":
    line = read_line()
    assert len(line) == 7, line
    for d, suffix in ((1, ""), (2, "@2x"), (3, "@3x")):
        bake(line, SCALE * d).save(ASSETS / f"streetcar-frozen{suffix}.png", optimize=True)
    (ASSETS / "streetcar-frozen.json").write_text(json.dumps({"scale": SCALE, "line": line}, indent=2) + "\n")
    print("baked", [w["id"] for w in line])
