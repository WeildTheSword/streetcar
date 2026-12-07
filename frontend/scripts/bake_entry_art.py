"""Bake the phone's sign-in art for the website's signed-out page
(SCRUM-166, SCRUM-170): src/assets/entry/.

The phone draws its welcome from mobile/assets: the streetcar with its name
down the side, the line of people who stop in front of it, and the people
who walk by. This bakes the same pictures for the website, coloured exactly
as the phone colours them, using the phone's own bake
(mobile/scripts/bake_frozen_frame.py). SCRUM-170 made the line six people,
baked them in their colours, baked the shell's frozen frame
(src/assets/streetcar-frozen.png) with them, and coloured the walkers.
SCRUM-172 keeps the signed-out page still and black and white until a
sign-in goes through, when these colours come up, so the phone's falling
logo is no longer baked. The website never imports from mobile/; it serves
these copies.

    cd frontend && python3 scripts/bake_entry_art.py

Needs Pillow. Rerun after the phone recasts its line or its walkers.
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

# The people walking by along the bottom of the sign-in page (SCRUM-170): the
# phone's walkers (people.js, walks: true), coloured. The phone leaves them
# white; on the web a row of white figures read as blank blocks, so each gets
# a skin and clothes from the line's tones and the logo's pastels.
SKINS = ["#FAD2B4", "#926349", "#F1CDB3", "#CF9A7A", "#C9CFF5", "#CFE3C8", "#FAD2B4", "#F1CDB3"]
CLOTHES = ["#BFE8CF", "#BFDDF3", "#D9CCF2", "#F7C5CC", "#F8E7A6", "#FAD2B4"]


def walkers():
    """The phone's walkers, read from people.js, each with their colours."""
    src = (MOBILE / "src/components/crowd/people.js").read_text()
    ids = [int(i) for i in re.findall(r'\{\s*id:\s*(\d+),[^}]*walks:\s*true', src)]
    return [dict(id=n, skin=SKINS[k % len(SKINS)], clothes=CLOTHES[k % len(CLOTHES)]) for k, n in enumerate(ids)]


# The website's line: the phone's, less the white-haired man in the white
# coat at its right end (SCRUM-170), so six stand in front of the streetcar.
LINE_IDS = (48, 23, 42, 45, 68, 98)


def line():
    """The phone's line in its colours, only those the website keeps."""
    return [who for who in phone.read_line() if who["id"] in LINE_IDS]


def save(pic, path):
    """Saved as a palette PNG: the drawings are black lines on a few flat
    colours, so 256 colours lose nothing and keep each file near 10 KB."""
    pic.quantize(colors=256, method=Image.Quantize.FASTOCTREE).save(path, optimize=True)


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    for sub in ("line", "walkers"):
        (OUT / sub).mkdir(exist_ok=True)
    # the welcome's line in the colours they take on as they stop; plain,
    # as they walk, they are src/assets/peeps (copied for SCRUM-167)
    for who in line():
        save(phone.person(who), OUT / f"line/peep-{who['id']:03d}.png")
    # the shell's frozen frame, at the phone's @2x
    phone.bake(line(), phone.SCALE * 2).save(FRONTEND / "src/assets/streetcar-frozen.png", optimize=True)
    for who in walkers():
        save(phone.person(who), OUT / f"walkers/peep-{who['id']:03d}.png")
    shutil.copy(phone.ASSETS / "streetcar-wordcar@3x.png", OUT / "streetcar-wordcar.png")
    shutil.copy(phone.ASSETS / "google-g.png", OUT / "google-g.png")
    print("baked into", OUT.relative_to(FRONTEND))
