"""How a measured car stands on its wheels is written in two places, the recipe and the measurements; a photograph can only be compared while they agree. No Blender."""
import ast
import glob
import json
import os
import unittest

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))


def constants(path):
    """The plain numbers a recipe sets at the top of its file."""
    out = {}
    for line in ast.parse(open(path).read()).body:
        if not isinstance(line, ast.Assign):
            continue
        names, value = line.targets[0], line.value
        pairs = zip(names.elts, value.elts) if isinstance(names, ast.Tuple) and isinstance(value, ast.Tuple) else [(names, value)]
        out.update({n.id: v.value for n, v in pairs if isinstance(n, ast.Name) and isinstance(v, ast.Constant)})
    return out


class Stance(unittest.TestCase):
    def test_the_recipe_stands_the_car_as_it_was_measured(self):
        vehicles, seen = json.load(open(os.path.join(ROOT, "apps/game/src/data/vehicles/vehicles.json")))["items"], 0
        for path in sorted(glob.glob(os.path.join(ROOT, "design/art/measured/*.json"))):
            car = {} if path.endswith(".solved.json") else json.load(open(path))
            if "stance" not in car:
                continue
            made = constants(os.path.join(ROOT, "assets/source/vehicles", vehicles[car["vehicle"]]["model"]["body"], "shell.py"))
            self.assertEqual({"about": made["TYRE"], "sit": made["SIT"], "nod": made["NOD"]}, {k: v for k, v in car["stance"].items() if k != "source"}, path)
            seen += 1
        self.assertGreater(seen, 0)


if __name__ == "__main__":
    unittest.main()
