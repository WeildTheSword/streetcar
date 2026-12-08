"""Run with: python3 backend/scripts/test_fetch_tulane_catalog.py"""
import importlib.util
import unittest
from pathlib import Path

SPEC = importlib.util.spec_from_file_location(
    "fetch_tulane_catalog", Path(__file__).resolve().parent / "fetch_tulane_catalog.py")
fetch = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(fetch)


class TermNameTest(unittest.TestCase):
    def test_the_season_follows_the_code(self):
        # Arrange
        codes = ["202630", "202710", "202620"]

        # Act
        names = [fetch.term_name(c) for c in codes]

        # Assert
        self.assertEqual(["Fall 2026", "Spring 2027", "Summer 2026"], names)

    def test_an_unknown_code_is_refused(self):
        # Arrange
        code = "202799"

        # Act + Assert
        with self.assertRaises(ValueError):
            fetch.term_name(code)


if __name__ == "__main__":
    unittest.main()
