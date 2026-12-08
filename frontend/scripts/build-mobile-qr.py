"""Draw the welcome page's Try us on mobile QR (SCRUM-218):
src/assets/mobile-qr.svg.

The QR encodes MOBILE_APP_URL, read from src/components/entry/MobileQr.jsx so
the link has one home. A small QR encoder lives here, Python's standard
library only: byte mode, error correction level M, the smallest version from
1 to 6 that holds the text, and the mask with the lowest penalty score.

    python3 frontend/scripts/build-mobile-qr.py           # writes the SVG
    python3 frontend/scripts/build-mobile-qr.py --check   # exits 1 if the SVG is stale

Rerun it after changing MOBILE_APP_URL. Its tests are test_build_mobile_qr.py
beside it.
"""
import re
import sys
from pathlib import Path

FRONTEND = Path(__file__).resolve().parent.parent
JSX = FRONTEND / "src/components/entry/MobileQr.jsx"
SVG = FRONTEND / "src/assets/mobile-qr.svg"
QUIET = 4  # the light margin the standard asks for, in modules

# Level M, versions 1 to 6: (total codewords, EC codewords per block, blocks)
VERSIONS_M = {
    1: (26, 10, 1),
    2: (44, 16, 1),
    3: (70, 26, 1),
    4: (100, 18, 2),
    5: (134, 24, 2),
    6: (172, 16, 4),
}
ALIGNMENT = {1: [], 2: [6, 18], 3: [6, 22], 4: [6, 26], 5: [6, 30], 6: [6, 34]}
LEVEL_BITS = {"L": 1, "M": 0, "Q": 3, "H": 2}

# ── Reed-Solomon over GF(256), polynomial 0x11D ─────────────────────────────
EXP = [0] * 512
LOG = [0] * 256
_x = 1
for _i in range(255):
    EXP[_i] = _x
    LOG[_x] = _i
    _x <<= 1
    if _x & 0x100:
        _x ^= 0x11D
for _i in range(255, 512):
    EXP[_i] = EXP[_i - 255]


def _mul(a, b):
    return 0 if a == 0 or b == 0 else EXP[LOG[a] + LOG[b]]


def rs_remainder(data, n):
    """The n error correction codewords for `data`."""
    gen = [1]
    for i in range(n):
        nxt = [0] * (len(gen) + 1)
        for j, g in enumerate(gen):
            nxt[j] ^= g
            nxt[j + 1] ^= _mul(g, EXP[i])
        gen = nxt
    rem = [0] * n
    for byte in data:
        factor = byte ^ rem[0]
        rem = rem[1:] + [0]
        for j in range(n):
            rem[j] ^= _mul(gen[j + 1], factor)
    return rem


# ── Format information ──────────────────────────────────────────────────────
def format_bits(level, mask):
    """The 15 format bits for a level and mask, BCH coded and XOR masked."""
    data = (LEVEL_BITS[level] << 3) | mask
    rem = data << 10
    for i in range(14, 9, -1):
        if rem >> i & 1:
            rem ^= 0x537 << (i - 10)
    return ((data << 10) | rem) ^ 0x5412


def read_format(matrix):
    """(level, mask) from the format bits around the top left finder."""
    bits = 0
    for i in range(6):
        bits |= matrix[i][8] << i
    bits |= matrix[7][8] << 6
    bits |= matrix[8][8] << 7
    bits |= matrix[8][7] << 8
    for i in range(9, 15):
        bits |= matrix[8][14 - i] << i
    for level in LEVEL_BITS:
        for mask in range(8):
            if format_bits(level, mask) == bits:
                return level, mask
    raise ValueError("no valid format bits")


# ── Codewords ───────────────────────────────────────────────────────────────
def _version_for(data):
    for version, (total, ec, blocks) in VERSIONS_M.items():
        if 4 + 8 + 8 * len(data) <= 8 * (total - ec * blocks):
            return version
    raise ValueError(f"{len(data)} bytes is too long for a version 6-M QR")


def _codewords(data, version):
    total, ec, blocks = VERSIONS_M[version]
    capacity = total - ec * blocks
    bits = [0, 1, 0, 0] + [len(data) >> i & 1 for i in range(7, -1, -1)]  # byte mode, 8 bit count
    for byte in data:
        bits += [byte >> i & 1 for i in range(7, -1, -1)]
    bits += [0] * min(4, 8 * capacity - len(bits))
    bits += [0] * (-len(bits) % 8)
    words = [int("".join(map(str, bits[i : i + 8])), 2) for i in range(0, len(bits), 8)]
    pad = [0xEC, 0x11]
    while len(words) < capacity:
        words.append(pad[(len(words) - len(bits) // 8) % 2])
    # split into blocks, the short ones first, and interleave
    short = capacity // blocks
    longs = capacity % blocks
    parts, at = [], 0
    for b in range(blocks):
        size = short + (1 if b >= blocks - longs else 0)
        parts.append(words[at : at + size])
        at += size
    eccs = [rs_remainder(p, ec) for p in parts]
    out = []
    for i in range(short + 1):
        out += [p[i] for p in parts if i < len(p)]
    for i in range(ec):
        out += [e[i] for e in eccs]
    return out


# ── The symbol ──────────────────────────────────────────────────────────────
MASKS = [
    lambda r, c: (r + c) % 2 == 0,
    lambda r, c: r % 2 == 0,
    lambda r, c: c % 3 == 0,
    lambda r, c: (r + c) % 3 == 0,
    lambda r, c: (r // 2 + c // 3) % 2 == 0,
    lambda r, c: (r * c) % 2 + (r * c) % 3 == 0,
    lambda r, c: ((r * c) % 2 + (r * c) % 3) % 2 == 0,
    lambda r, c: ((r + c) % 2 + (r * c) % 3) % 2 == 0,
]


def _base(version):
    """The function patterns, and which modules they claim."""
    size = 17 + 4 * version
    m = [[False] * size for _ in range(size)]
    fixed = [[False] * size for _ in range(size)]

    def put(r, c, dark):
        m[r][c] = dark
        fixed[r][c] = True

    for r0, c0 in ((0, 0), (0, size - 7), (size - 7, 0)):
        for dr in range(-1, 8):
            for dc in range(-1, 8):
                r, c = r0 + dr, c0 + dc
                if 0 <= r < size and 0 <= c < size:
                    edge = max(abs(dr - 3), abs(dc - 3))
                    put(r, c, edge != 2 and edge != 4)
    for i in range(8, size - 8):
        put(6, i, i % 2 == 0)
        put(i, 6, i % 2 == 0)
    centres = ALIGNMENT[version]
    for r0 in centres:
        for c0 in centres:
            if fixed[r0][c0]:
                continue  # overlaps a finder
            for dr in range(-2, 3):
                for dc in range(-2, 3):
                    put(r0 + dr, c0 + dc, max(abs(dr), abs(dc)) != 1)
    # format areas, written for real once the mask is known
    for i in range(9):
        fixed[8][i] = fixed[i][8] = True
    for i in range(8):
        fixed[8][size - 1 - i] = fixed[size - 1 - i][8] = True
    put(size - 8, 8, True)  # the dark module
    return m, fixed


def _place(m, fixed, words):
    size = len(m)
    bits = [w >> (7 - i) & 1 for w in words for i in range(8)]
    i = 0
    right = size - 1
    while right >= 1:
        if right == 6:
            right = 5
        upward = ((right + 1) & 2) == 0
        for vert in range(size):
            r = size - 1 - vert if upward else vert
            for c in (right, right - 1):
                if not fixed[r][c]:
                    m[r][c] = bool(bits[i]) if i < len(bits) else False
                    i += 1
        right -= 2


def _apply(m, fixed, mask, level):
    size = len(m)
    out = [row[:] for row in m]
    for r in range(size):
        for c in range(size):
            if not fixed[r][c] and MASKS[mask](r, c):
                out[r][c] = not out[r][c]
    bits = format_bits(level, mask)
    bit = [bool(bits >> i & 1) for i in range(15)]
    for i in range(6):
        out[i][8] = bit[i]
    out[7][8] = bit[6]
    out[8][8] = bit[7]
    out[8][7] = bit[8]
    for i in range(9, 15):
        out[8][14 - i] = bit[i]
    for i in range(8):
        out[8][size - 1 - i] = bit[i]
    for i in range(8, 15):
        out[size - 15 + i][8] = bit[i]
    return out


def _penalty(m):
    size = len(m)
    score = 0
    lines = m + [list(col) for col in zip(*m)]
    finder_a = [True, False, True, True, True, False, True, False, False, False, False]
    finder_b = finder_a[::-1]
    for line in lines:
        run = 1
        for i in range(1, size + 1):
            if i < size and line[i] == line[i - 1]:
                run += 1
            else:
                if run >= 5:
                    score += 3 + run - 5
                run = 1
        for i in range(size - 10):
            window = line[i : i + 11]
            if window == finder_a or window == finder_b:
                score += 40
    for r in range(size - 1):
        for c in range(size - 1):
            if m[r][c] == m[r][c + 1] == m[r + 1][c] == m[r + 1][c + 1]:
                score += 3
    dark = sum(map(sum, m))
    score += 10 * (abs(dark * 100 // (size * size) - 50) // 5)
    return score


def encode(text, mask=None):
    """The module matrix for `text` (rows of booleans, True is dark)."""
    data = text.encode("utf-8")
    version = _version_for(data)
    m, fixed = _base(version)
    _place(m, fixed, _codewords(data, version))
    if mask is not None:
        return _apply(m, fixed, mask, "M")
    return min((_apply(m, fixed, k, "M") for k in range(8)), key=_penalty)


# ── SVG ─────────────────────────────────────────────────────────────────────
def to_svg(matrix):
    """Dark modules as one path of horizontal runs, with a white quiet zone."""
    size = len(matrix)
    full = size + 2 * QUIET
    runs = []
    for r, row in enumerate(matrix):
        c = 0
        while c < size:
            if row[c]:
                start = c
                while c < size and row[c]:
                    c += 1
                runs.append(f"M{start + QUIET} {r + QUIET}h{c - start}v1h-{c - start}z")
            else:
                c += 1
    return (
        "<!-- Drawn by frontend/scripts/build-mobile-qr.py from MOBILE_APP_URL in"
        " src/components/entry/MobileQr.jsx. Do not edit by hand. -->\n"
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {full} {full}"'
        f' width="{full * 8}" height="{full * 8}" shape-rendering="crispEdges">'
        f'<rect width="{full}" height="{full}" fill="#fff"/>'
        f'<path fill="#000" d="{"".join(runs)}"/></svg>\n'
    )


def matrix_from_svg(svg):
    full = int(re.search(r'viewBox="0 0 (\d+) \1"', svg).group(1))
    size = full - 2 * QUIET
    m = [[False] * size for _ in range(size)]
    d = re.search(r'<path[^>]* d="([^"]*)"', svg).group(1)
    for x, y, n in re.findall(r"M(\d+) (\d+)h(\d+)v1h-\3z", d):
        for c in range(int(x), int(x) + int(n)):
            m[int(y) - QUIET][c - QUIET] = True
    return m


# ── Entry points ────────────────────────────────────────────────────────────
def read_url(jsx):
    match = re.search(r'export const MOBILE_APP_URL = "([^"]+)";', Path(jsx).read_text())
    if not match:
        raise ValueError(f"no MOBILE_APP_URL in {jsx}")
    return match.group(1)


def build(jsx=JSX, svg=SVG):
    url = read_url(jsx)
    Path(svg).write_text(to_svg(encode(url)))
    return url


def check(jsx=JSX, svg=SVG):
    """True when the committed SVG holds exactly the modules MOBILE_APP_URL encodes to."""
    try:
        return matrix_from_svg(Path(svg).read_text()) == encode(read_url(jsx))
    except (OSError, AttributeError, ValueError, IndexError):
        return False


def main(argv):
    if "--check" in argv:
        if check():
            print(f"{SVG.relative_to(FRONTEND)} encodes {read_url(JSX)}")
            return 0
        print(f"{SVG.relative_to(FRONTEND)} is stale: run python3 frontend/scripts/build-mobile-qr.py")
        return 1
    url = build()
    print(f"wrote {SVG.relative_to(FRONTEND)} for {url}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
