#!/usr/bin/env bash
# One-time setup for the Bangla Toon Drama engine.  Needs: node 18+, python3, ffmpeg.
set -e
HERE="$(cd "$(dirname "$0")" && pwd)"
command -v node >/dev/null || { echo "Install Node.js 18+ first"; exit 1; }
command -v ffmpeg >/dev/null || { echo "Install ffmpeg first (apt install ffmpeg / brew install ffmpeg / winget install ffmpeg)"; exit 1; }
command -v python3 >/dev/null || { echo "Install Python 3 first"; exit 1; }
cd "$HERE/engine"
if node -e "require('playwright')" 2>/dev/null; then echo "playwright already available"; else npm install --no-audit --no-fund; fi
if [ -z "$CHROMIUM_PATH" ]; then npx --yes playwright install chromium || echo "!! could not download chromium: set CHROMIUM_PATH=/path/to/chrome"; fi
python3 -m pip install --quiet numpy scipy soundfile || python3 -m pip install --quiet --user numpy scipy soundfile
echo "OK — try:  node $HERE/engine/make.js --storyboard $HERE/examples/episode1/storyboard.js --out ./ep1 --stills"
