"""The shared surfaces' records say what the pictures show."""
import glob
import json
import os
import unittest

import numpy as np
from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "../../.."))


class SurfaceRecordTests(unittest.TestCase):
    def test_average_colour_matches_the_picture(self):
        records = glob.glob(os.path.join(ROOT, "assets/materials/*/material.json"))
        self.assertGreater(len(records), 0)
        for path in records:
            with self.subTest(surface=os.path.basename(os.path.dirname(path))):
                with open(path) as f:
                    said = json.load(f)["average"]
                a = np.asarray(Image.open(os.path.join(os.path.dirname(path), "color.webp")).convert("RGB"), float) / 255
                seen = np.where(a <= 0.04045, a / 12.92, ((a + 0.055) / 1.055) ** 2.4).mean((0, 1))
                for said_c, seen_c in zip(said, seen):
                    self.assertAlmostEqual(said_c, float(seen_c), delta=0.002)

    def test_every_sky_says_what_its_ground_sends_up(self):
        """The game swaps this light for the real ground's, so a sky without it would light every car red from below."""
        with open(os.path.join(ROOT, "assets/textures/skies/skies.json")) as f:
            times = json.load(f)["times"]
        self.assertGreater(len(times), 0)
        for name, sky in times.items():
            with self.subTest(sky=name):
                self.assertEqual(len(sky["ground"]), 3)
                self.assertTrue(all(c > 0 for c in sky["ground"]))
                self.assertGreater(sky["ground"][0], sky["ground"][2], "the skies were made over red dirt")


if __name__ == "__main__":
    unittest.main()
