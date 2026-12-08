"""Tests for build-mobile-qr.py (SCRUM-218), standard library only.

    cd frontend && python3 -B -m unittest scripts/test_build_mobile_qr.py

Arrange-Act-Assert. Two known answers check the encoder against outside
sources rather than against itself: the Reed-Solomon codewords and the format
strings from the published worked example (thonky.com's QR code tutorial, the
"HELLO WORLD" 1-M example and its format string table), and the module matrix
that macOS's own encoder (CoreImage's CIQRCodeGenerator, level M) draws for
the same URL.
"""
import importlib.util
import shutil
import tempfile
import unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location("build_mobile_qr", HERE / "build-mobile-qr.py")
qr = importlib.util.module_from_spec(spec)
spec.loader.exec_module(qr)

URL = "https://streetcar-nola.vercel.app/mobile"

# CoreImage's CIQRCodeGenerator, inputCorrectionLevel M, for URL (quiet zone removed).
COREIMAGE_URL_M = """
11111110010100001111001111111
10000010001101011100101000001
10111010110100001010001011101
10111010101011100100001011101
10111010110101001001101011101
10000010111010011100001000001
11111110101010101010101111111
00000000111110111010100000000
10111110000001100101001111100
10000000110011001011111110001
10010111101000111000100110000
01101100100100001001100111010
10011111010001100101000001100
10011001101000000001101110001
01000010101010110110000001100
00110001000100110011110010010
00110011111000011101000101100
11110100001111001011111110101
10100110101001110110110010100
10101001100001010000101110010
10000011001010111101111110111
00000000100100001010100011111
11111110011000011001101011100
10000010110010110000100010010
10111010110100010100111110111
10111010101011101110100101111
10111010111101110000011111110
10000010011010101011110101010
11111110110110100111000011100
"""


def grid(text):
    return [[c == "1" for c in line] for line in text.split()]


class ReedSolomon(unittest.TestCase):
    def test_hello_world_1m_error_correction_codewords(self):
        # Arrange: the published 1-M data codewords for "HELLO WORLD"
        data = [32, 91, 11, 120, 209, 114, 220, 77, 67, 64, 236, 17, 236, 17, 236, 17]

        # Act
        ec = qr.rs_remainder(data, 10)

        # Assert
        self.assertEqual(ec, [196, 35, 39, 119, 235, 215, 231, 226, 93, 23])


class FormatBits(unittest.TestCase):
    def test_format_strings_match_the_published_table(self):
        # Arrange
        published_m = [
            "101010000010010", "101000100100101", "101111001111100", "101101101001011",
            "100010111111001", "100000011001110", "100111110010111", "100101010100000",
        ]

        # Act
        ours = [format(qr.format_bits("M", mask), "015b") for mask in range(8)]

        # Assert
        self.assertEqual(ours, published_m)
        self.assertEqual(format(qr.format_bits("L", 0), "015b"), "111011111000100")


class Encode(unittest.TestCase):
    def test_url_matches_coreimage_module_for_module(self):
        # Arrange: CoreImage's matrix, and the mask it chose, read from its format bits
        theirs = grid(COREIMAGE_URL_M)
        mask = qr.read_format(theirs)[1]

        # Act
        ours = qr.encode(URL, mask=mask)

        # Assert
        self.assertEqual(qr.read_format(theirs)[0], "M")
        self.assertEqual(ours, theirs)

    def test_chosen_mask_gives_a_valid_version_3_m_symbol(self):
        # Arrange + Act
        matrix = qr.encode(URL)

        # Assert: 29 modules (version 3), level M, format bits agree in both copies
        self.assertEqual(len(matrix), 29)
        self.assertTrue(all(len(row) == 29 for row in matrix))
        level, mask = qr.read_format(matrix)
        self.assertEqual(level, "M")
        self.assertEqual(qr.encode(URL, mask=mask), matrix)

    def test_too_long_for_the_largest_version_is_refused(self):
        # Arrange
        text = "x" * 200

        # Act + Assert
        with self.assertRaises(ValueError):
            qr.encode(text)


class SvgAndCheck(unittest.TestCase):
    def setUp(self):
        self.dir = Path(tempfile.mkdtemp())
        self.jsx = self.dir / "MobileQr.jsx"
        self.jsx.write_text(f'export const MOBILE_APP_URL = "{URL}";\n')
        self.svg = self.dir / "mobile-qr.svg"

    def tearDown(self):
        shutil.rmtree(self.dir)

    def test_url_is_read_from_the_component(self):
        # Arrange: setUp wrote the component

        # Act
        url = qr.read_url(self.jsx)

        # Assert
        self.assertEqual(url, URL)

    def test_svg_round_trips_the_matrix(self):
        # Arrange
        matrix = qr.encode(URL)

        # Act
        back = qr.matrix_from_svg(qr.to_svg(matrix))

        # Assert
        self.assertEqual(back, matrix)

    def test_check_accepts_a_fresh_build(self):
        # Arrange
        qr.build(self.jsx, self.svg)

        # Act
        ok = qr.check(self.jsx, self.svg)

        # Assert
        self.assertTrue(ok)

    def test_check_refuses_a_flipped_module(self):
        # Arrange
        matrix = qr.encode(URL)
        matrix[12][14] = not matrix[12][14]
        self.svg.write_text(qr.to_svg(matrix))

        # Act
        ok = qr.check(self.jsx, self.svg)

        # Assert
        self.assertFalse(ok)

    def test_check_refuses_a_changed_url(self):
        # Arrange
        qr.build(self.jsx, self.svg)
        self.jsx.write_text('export const MOBILE_APP_URL = "https://example.com/other";\n')

        # Act
        ok = qr.check(self.jsx, self.svg)

        # Assert
        self.assertFalse(ok)


class CommittedSvg(unittest.TestCase):
    def test_committed_svg_encodes_the_component_url(self):
        # Arrange
        jsx = HERE.parent / "src/components/entry/MobileQr.jsx"
        svg = HERE.parent / "src/assets/mobile-qr.svg"

        # Act
        ok = qr.check(jsx, svg)

        # Assert
        self.assertTrue(ok)


if __name__ == "__main__":
    unittest.main()
