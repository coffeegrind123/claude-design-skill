# Export as PPTX (screenshots)

**When to use:** the user wants an HTML deck as a `.pptx` that looks exactly like the HTML and doesn't need to be edited. Each slide becomes one full-bleed PNG. For editable text and shapes, use `references/claude-design/export-as-pptx-editable.md`.

Trade-off to state up front: pixel-perfect, but nothing on the slide can be retyped in PowerPoint. Speaker notes still come across as real notes.

## 1. Know the deck

Read the HTML and find the slide count, the shell, the slide size (usually 1920×1080) and where the notes live. Re-read it on every export request; the user may have changed it since.

## 2. Make an export copy

Write `<name>-export.html` **in the same directory** as the deck, so every relative URL (fonts, images, scripts) still resolves.

- **`<deck-stage>` deck:** add the `noscale` attribute (`<deck-stage noscale width="1920" height="1080">`). The stage then renders at authored size with no thumbnail rail and no scaling. Without it, a 1920-wide window shows the rail and a shrunken slide.
- **html-ppt `runtime.js` deck:** no copy needed. Open `deck.html?preview=N` (1-indexed); it shows one slide with no chrome.
- **Custom deck:** hide nav arrows, progress bars and counters in the copy, and remove any `transform: scale()` wrapper so the slide is exactly 1920×1080 at the top-left.

In every copy, freeze motion so no slide is captured mid-entrance:

```css
*, *::before, *::after {
  transition: none !important;
  animation-play-state: running !important;
  animation-fill-mode: forwards !important;   /* hold the last keyframe */
  animation-iteration-count: 1 !important;
  animation-duration: 0s !important;          /* zero length: lands on the end state at once */
  animation-delay: 0s !important;
}
```

## 3. Render each slide

```bash
DIR=/abs/path/to/deck-dir; EXPORT="$DIR/deck-export.html"; N=12   # slide count
mkdir -p "$DIR/export/slides"
for i in $(seq 1 $N); do
  google-chrome --headless=new --no-sandbox --disable-gpu --hide-scrollbars \
    --force-device-scale-factor=1 --virtual-time-budget=4000 \
    --window-size=1920,1080 \
    --screenshot="$DIR/export/slides/slide-$(printf %02d $i).png" \
    "file://$EXPORT#$i"
done
```

- `#N` opens slide N (1-indexed) on `<deck-stage>`; use `?preview=N` for html-ppt decks.
- `--force-device-scale-factor=2` with the same window size gives 3840×2160 PNGs, sharper on large screens at four times the file size.
- URL-encode spaces in the path (`%20`).
- **Viewport check.** `references/craft/headless-rendering.md` documents headless Chrome rendering about 87px shorter than `--window-size`. Measured on Chrome 158 (Linux): scripts that run at load still see `innerHeight` 87px short, but the screenshot is laid out and captured at the full window size, and a `noscale` stage fills 1920×1080 exactly. Measure your host with that doc's Step 0 probe. If the bottom of a slide is cut off, or a dark letterbox band shows at the top or bottom, apply its compensation and crop to where the canvas actually landed. With `noscale` the canvas sits at the page's top-left (0,0); a copy that lost the attribute is letterboxed and centred, so its band may not start at y=0.

`Read` two or three PNGs (first, a dense one, last) before building the file. Two identical images in a row mean navigation didn't happen: check the hash form and the slide count.

## 4. Build the PPTX

`pip install python-pptx` if `python3 -c "import pptx"` fails.

```python
# shots_to_pptx.py  deck.html  export/slides  export/deck.pptx
import glob, json, re, sys
from html.parser import HTMLParser
from pptx import Presentation
from pptx.util import Inches

deck, shots, out = sys.argv[1:4]
html = open(deck, encoding='utf-8').read()

class Notes(HTMLParser):
    """Per-slide data-speaker-notes on direct children of <deck-stage>."""
    def __init__(self):
        super().__init__(); self.depth = None; self.notes = []
    def handle_starttag(self, tag, attrs):
        if tag == 'deck-stage': self.depth = 0; return
        if self.depth is None: return
        if self.depth == 0: self.notes.append(dict(attrs).get('data-speaker-notes', ''))
        self.depth += 1
    def handle_endtag(self, tag):
        if tag == 'deck-stage': self.depth = None
        elif self.depth: self.depth -= 1

p = Notes(); p.feed(html); notes = p.notes
m = re.search(r'<script[^>]*id="speaker-notes"[^>]*>(.*?)</script>', html, re.S)
if m and not any(notes):
    notes = json.loads(m.group(1))

prs = Presentation()
prs.slide_width, prs.slide_height = Inches(13.333), Inches(7.5)   # PowerPoint widescreen
for i, png in enumerate(sorted(glob.glob(f'{shots}/slide-*.png'))):
    slide = prs.slides.add_slide(prs.slide_layouts[6])              # blank
    slide.shapes.add_picture(png, 0, 0, prs.slide_width, prs.slide_height)
    if i < len(notes) and notes[i]:
        slide.notes_slide.notes_text_frame.text = notes[i]
prs.save(out)
print(out)
```

html-ppt decks keep notes in `<aside class="notes">` inside each slide; collect those instead. Without Python, `pptxgenjs` via node does the same: one `addImage({ path, x: 0, y: 0, w: '100%', h: '100%' })` per slide plus `addNotes()`.

## 5. Check and hand over

- Slide count in the file equals the deck's; notes count matches (notes attach by index, so a short array shifts every later note).
- Give the absolute path of the `.pptx`. Never upload it anywhere.
- If the user asked for Google Slides: they upload the `.pptx` to Drive and open it with Slides. You can't do that step for them.
- The export copy and PNGs are plumbing; leave them in `export/` or delete them, as the user prefers.

Report problems in plain language ("two slides came out identical, re-rendering"), not as internal check names.
