#!/usr/bin/env bash
# Install the pinned Blender for the asset factory into .venv-art. Safe to run again. Needs Python 3.13.
set -euo pipefail
cd "$(dirname "$0")/../.."
want=$(python3 -c 'import json; print(json.load(open("tools/art/standard.json"))["blender"])')
if [ ! -x .venv-art/bin/python ]; then
  python3.13 -m venv .venv-art
fi
if [ "$(.venv-art/bin/pip list --format=freeze 2>/dev/null | grep -i '^bpy==' || true)" != "bpy==$want" ]; then
  .venv-art/bin/pip install --quiet --disable-pip-version-check "bpy==$want" pillow==13.0.0
fi
.venv-art/bin/python -c 'import bpy; print("Blender", bpy.app.version_string, "ready")'
