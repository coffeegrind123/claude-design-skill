#!/usr/bin/env bash
# render-widths.sh: render one HTML file at several viewport widths and compose a
# single contact sheet, so a responsive design is checked at phone, small tablet,
# tablet, laptop and desktop widths in one look (Read the sheet afterwards).
#
#   scripts/render-widths.sh <file.html> <out-dir> [query] [widths] [height]
#   scripts/render-widths.sh "Main Menu.html" /tmp/r "font=serif&theme=ink"
#   scripts/render-widths.sh page.html /tmp/r "" "390 768 1440" 1600
#
# Defaults: widths "390 600 820 1024 1440", height 1500 (tall enough to see what
# sits below the fold on a phone). Writes <out-dir>/<name>-<w>.png and
# <out-dir>/<name>-widths.jpg. Needs google-chrome (or $CHROME) and Python 3 with
# Pillow for the sheet; without Pillow it keeps the individual PNGs.
# See references/craft/headless-rendering.md for the viewport-height caveat.
set -euo pipefail

file=${1:?usage: render-widths.sh <file.html> <out-dir> [query] [widths] [height]}
out=${2:?out-dir required}
query=${3:-}
widths=${4:-"390 600 820 1024 1440"}
height=${5:-1500}
chrome=${CHROME:-google-chrome}

mkdir -p "$out"
abs=$(realpath "$file")
name=$(basename "$file" .html | tr ' ' '-')
url="file://$abs${query:+?$query}"

shots=()
for w in $widths; do
  png="$out/$name-$w.png"
  timeout 90 "$chrome" --headless=new --disable-gpu --no-sandbox --hide-scrollbars \
    --virtual-time-budget=6000 --window-size="$w,$height" --screenshot="$png" "$url" >/dev/null 2>&1 || {
    echo "render failed at ${w}px" >&2; continue; }
  shots+=("$png")
done

python3 - "$out/$name-widths.jpg" "${shots[@]}" <<'PY' || echo "Pillow missing: individual PNGs kept in $out" >&2
import sys
from PIL import Image, ImageDraw
dest, files = sys.argv[1], sys.argv[2:]
ims = [Image.open(f).convert('RGB') for f in files]
gap, label = 24, 28
W = sum(i.width for i in ims) + gap * (len(ims) + 1)
H = max(i.height for i in ims) + label + gap
sheet = Image.new('RGB', (W, H), (70, 70, 74))
x = gap
for f, im in zip(files, ims):
    ImageDraw.Draw(sheet).text((x, 8), f"{im.width}px", fill=(255, 255, 255))
    sheet.paste(im, (x, label)); x += im.width + gap
scale = min(1.0, 2400 / W)
sheet.resize((int(W * scale), int(H * scale))).save(dest, quality=82)
print(dest)
PY
