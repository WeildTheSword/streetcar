"""Bake the phone's sign-in art for the website's signed-out pages
(SCRUM-166): src/assets/entry/.

The phone draws its welcome and log-in screens from mobile/assets: the
streetcar with its name down the side, the line of seven people standing
in front of it, and six people framing the log-in card. This puts the same
pictures together at web sizes, coloured exactly as the phone colours
them, using the phone's own bake (mobile/scripts/bake_frozen_frame.py).
The website never imports from mobile/; it serves these copies.

    cd frontend && python3 scripts/bake_entry_art.py

Needs Pillow. Rerun after the phone recasts its line or its framing crowd.
"""
import re
import shutil
import sys
from pathlib import Path

from PIL import Image

FRONTEND = Path(__file__).resolve().parent.parent
MOBILE = FRONTEND.parent / "mobile"
OUT = FRONTEND / "src/assets/entry"
sys.path.insert(0, str(MOBILE / "scripts"))
sys.dont_write_bytecode = True
import bake_frozen_frame as phone  # noqa: E402

# The welcome's art in the phone's points: the whole line, nobody cut at
# the sides (the phone's 390 pt screen cuts the first and last person),
# cut at the bottom where the phone's buttons hide their legs.
LEFT, RIGHT, BOTTOM = phone.FIRST, phone.FIRST + 6 * phone.STEP + 126, 200
# pixels per phone point: about twice what the widest web layout shows
WELCOME_SCALE = 3


def welcome(line, k):
    W, H = round((RIGHT - LEFT) * k), round(BOTTOM * k)
    out = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    car = Image.open(phone.ASSETS / "streetcar-wordcar@3x.png").convert("RGBA")
    car = car.resize((round(phone.CAR["width"] * k), round(phone.CAR["height"] * k)), Image.LANCZOS)
    out.alpha_composite(car, (round((phone.CAR["left"] - LEFT) * k), round(phone.CAR["top"] * k)))
    for i, who in enumerate(line):
        pic = phone.person(who)
        h = round(phone.PERSON_H * k)
        w = round(pic.width * h / pic.height)
        pic = pic.resize((w, h), Image.LANCZOS)
        x, y = round((phone.FIRST + i * phone.STEP - LEFT) * k), round(phone.PEOPLE_TOP * k)
        layer = Image.new("RGBA", out.size, (0, 0, 0, 0))
        layer.paste(pic, (x, y), pic)
        out.alpha_composite(layer)
    return out


def framing():
    """The people framing the log-in card, read from FrozenCrowd.js."""
    src = (MOBILE / "src/components/crowd/FrozenCrowd.js").read_text()
    pat = r'\{\s*id:\s*(\d+),\s*skin:\s*(null|"#[0-9A-Fa-f]{6}"),\s*clothes:\s*(null|"#[0-9A-Fa-f]{6}")'
    return [
        dict(id=int(i), skin=None if s == "null" else s.strip('"'), clothes=None if c == "null" else c.strip('"'))
        for i, s, c in re.findall(pat, src)
    ]


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    welcome(phone.read_line(), WELCOME_SCALE).save(OUT / "welcome-crowd.png", optimize=True)
    for who in framing():
        phone.person(who).save(OUT / f"person-{who['id']:03d}.png", optimize=True)
    shutil.copy(phone.ASSETS / "streetcar-frozen@3x.png", OUT / "streetcar-frozen.png")
    shutil.copy(phone.ASSETS / "google-g.png", OUT / "google-g.png")
    print("baked into", OUT.relative_to(FRONTEND))
