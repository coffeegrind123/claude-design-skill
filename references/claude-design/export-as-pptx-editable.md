# Export as PPTX (editable)

**When to use:** the user wants an HTML deck as a `.pptx` whose text, shapes and images are native PowerPoint objects they can edit. When exact looks matter more than editability, use `references/claude-design/export-as-pptx-screenshots.md`.

## How it works

No hosted exporter exists here, so you run the pipeline yourself:

1. Headless Chrome loads a **capture copy** of the deck. A small script in it measures every slide in the DOM (`getBoundingClientRect` plus computed styles) and writes the result as JSON into the page.
2. `google-chrome --dump-dom` prints the page, JSON included. No Puppeteer or Playwright needed.
3. A python-pptx script turns the JSON into native text boxes, rectangles and pictures. SVG, `<canvas>`, video and anything you mark with `data-pptx-raster` are cropped from slide screenshots and placed as images.

What survives as native objects: text (font family, size, weight, italic, colour, alignment, line height, inline bold/italic runs, `<br>`), solid-fill boxes with borders and corner radius, `<img>` pictures, slide background colours, speaker notes. What doesn't: gradients, shadows, background images, blend modes, CSS transforms and filters, per-side borders. For those, add `data-pptx-raster` to the element in the capture copy (it then becomes an image), or tell the user what will look different. Text that wraps differently in PowerPoint's renderer is the usual residual difference; expect light touch-up.

## Steps

### 1. Know the deck

Read the HTML, re-reading it on every request. Find the slide selector (`deck-stage > section`, or `.deck > .slide` for html-ppt decks), the canvas size, any scaling wrapper, the fonts, and where speaker notes live (per-slide `data-speaker-notes`, or a `<script type="application/json" id="speaker-notes">` array). Render it once and `Read` the PNG so you know what "correct" looks like.

### 2. Settle fonts

PowerPoint can only show fonts installed on the viewer's machine. Ask with `AskUserQuestion` unless the user already said, then edit the capture copy (step 3) so layout is measured with the font that will actually display:

| Choice | What to do in the capture copy |
|---|---|
| Keep brand fonts | Nothing. Tell the user recipients need the fonts installed. |
| Web-safe substitutes | Override each custom family: sans → Arial, serif → Georgia, mono → Courier New. |
| Google Fonts substitutes | Add the Google Fonts `<link>` and point each custom family at the substitute (e.g. Poppins, Lora). |

Swap by redefining the CSS variable or `font-family` rules, not by aliasing an `@font-face`, so the captured family name is the substitute. Leave system families (Arial, Helvetica, Georgia, Times, Courier) alone. If a substitute fails to load, layout falls back silently and the file names a font that wasn't measured: check the rendered PNG of the capture copy, and tell the user plainly if a font couldn't be applied.

### 3. Write the capture copy

Create `<name>-pptx.html` **in the deck's directory** (relative URLs must still resolve) from a fresh read of the source:

- `<deck-stage>`: add `noscale` so geometry is at authored size with no rail.
- Other scaled decks: remove the `transform: scale()` wrapper and pin it to the canvas size.
- Remove nav arrows, progress bars and counters.
- Add before `</head>`:

```html
<style>
  *, *::before, *::after {
    transition: none !important; animation-play-state: running !important;
    animation-fill-mode: forwards !important; animation-iteration-count: 1 !important;
    animation-duration: 0s !important; animation-delay: 0s !important; }
  /* every slide laid out and visible at once; they overlap, which is fine for measuring */
  deck-stage > section, .deck > .slide {
    visibility: visible !important; opacity: 1 !important; transform: none !important; }
</style>
```

- Copy `pptx-capture.js` (below) next to it and add `<script src="pptx-capture.js"></script>` before `</body>`. Set `SLIDES` in it to the deck's slide selector.

### 4. Capture

```bash
DIR=/abs/path/to/deck-dir; mkdir -p "$DIR/export"
google-chrome --headless=new --no-sandbox --disable-gpu \
  --virtual-time-budget=6000 --window-size=1920,1080 \
  --dump-dom "file://$DIR/deck-pptx.html" > "$DIR/export/dom.html"
grep -c 'id="pptx-capture"' "$DIR/export/dom.html"   # must be 1 or more
```

If the JSON is missing, the script threw or never finished. Re-run with `--enable-logging=stderr --v=0` and read the console lines, or raise the budget for slow fonts.

### 5. Slide screenshots (only if any slide has raster items)

Render `slide-01.png …` with the recipe in `references/claude-design/export-as-pptx-screenshots.md`, from **that** recipe's export copy, not the capture copy (the capture copy stacks every slide on top of each other).

### 6. Build

```bash
pip install python-pptx   # if missing
python3 build_pptx.py export/dom.html export/deck.pptx export/slides
```

The slide is sized 20×11.25 in, so 1 CSS px = 1/96 in and `pt = px × 0.75`. A user who asked for "36pt titles" (built as 48px) sees 36pt in PowerPoint.

## pptx-capture.js

```js
// Appended to an export copy of the deck. Measures every slide and writes
// the result into <script id="pptx-capture"> for `chrome --dump-dom` to emit.
const SLIDES = 'deck-stage > section';   // html-ppt: '.deck > .slide'
(async () => {
  if (document.querySelector('deck-stage')) await customElements.whenDefined('deck-stage');
  await document.fonts.ready;
  const slides = [...document.querySelectorAll(SLIDES)];
  slides.forEach(s => s.setAttribute('data-deck-active', ''));   // active-keyed styles resolve
  await new Promise(r => setTimeout(r, 300));   // not rAF: --dump-dom may never paint a frame
  const RASTER = 'svg, canvas, video, [data-pptx-raster]';
  const INLINE = new Set(['inline', 'inline-block']);
  const css = el => getComputedStyle(el);
  const font = s => ({ family: s.fontFamily.split(',')[0].replace(/["']/g, '').trim(),
    px: parseFloat(s.fontSize), bold: +s.fontWeight >= 600, italic: s.fontStyle === 'italic',
    color: s.color });
  const out = slides.map(slide => {
    const o = slide.getBoundingClientRect();
    const box = el => { const r = el.getBoundingClientRect();
      return { x: r.left - o.left, y: r.top - o.top, w: r.width, h: r.height }; };
    const items = [];
    const walk = el => {
      const s = css(el);
      if (s.display === 'none' || s.visibility === 'hidden' && el !== slide) return;
      if (el.matches(RASTER)) { items.push({ kind: 'raster', ...box(el) }); return; }
      if (el.tagName === 'IMG') { items.push({ kind: 'image', src: el.currentSrc || el.src, ...box(el) }); return; }
      const bg = s.backgroundColor, bw = parseFloat(s.borderTopWidth);
      if (el !== slide && (!/rgba\(.*, 0\)|transparent/.test(bg) || bw > 0))
        items.push({ kind: 'shape', fill: bg, radius: parseFloat(s.borderTopLeftRadius) || 0,
          line: bw > 0 ? s.borderTopColor : null, lineW: bw, ...box(el) });
      const own = [...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim());
      if (own) {
        const runs = [];
        for (const n of el.childNodes) {
          if (n.nodeType === 3) runs.push({ text: n.textContent.replace(/\s+/g, ' '), ...font(s) });
          else if (n.tagName === 'BR') runs.push({ text: '\n', ...font(s) });
          else if (n.nodeType === 1 && INLINE.has(css(n).display) && !n.matches(RASTER))
            runs.push({ text: n.innerText, ...font(css(n)) });
        }
        const pad = ['Left', 'Top', 'Right', 'Bottom'].map(k => parseFloat(s['padding' + k]));
        const b = box(el);
        items.push({ kind: 'text', align: s.textAlign, lineHeight: parseFloat(s.lineHeight) || null,
          x: b.x + pad[0], y: b.y + pad[1], w: b.w - pad[0] - pad[2], h: b.h - pad[1] - pad[3], runs });
        for (const c of el.children) if (!INLINE.has(css(c).display) || c.matches(RASTER)) walk(c);
        return;
      }
      for (const c of el.children) walk(c);
    };
    walk(slide);
    return { label: slide.dataset.label || '', bg: css(slide).backgroundColor, items };
  });
  const json = document.getElementById('speaker-notes');
  const list = json ? JSON.parse(json.textContent) : [];
  const notes = slides.map((s, i) => s.dataset.speakerNotes || list[i] || '');
  const tag = document.createElement('script');
  tag.type = 'application/json'; tag.id = 'pptx-capture';
  tag.textContent = JSON.stringify({ slides: out, notes }).replace(/</g, '\\u003c');
  document.body.appendChild(tag);
})();
```

## build_pptx.py

```python
"""dom.html (chrome --dump-dom of the capture copy) -> deck.pptx with native shapes."""
import json, re, sys, os
from urllib.parse import urlparse, unquote
from pptx import Presentation
from pptx.util import Emu, Pt
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import PP_ALIGN, MSO_ANCHOR

EMU_PER_PX = 9525            # 96 dpi: a 1920x1080 canvas becomes a 20x11.25 in slide
W, H = 1920, 1080
dom, out = sys.argv[1], sys.argv[2]
shots = sys.argv[3] if len(sys.argv) > 3 else None   # dir of slide-01.png ... for raster items

m = re.search(r'id="pptx-capture">(.*?)</script>', open(dom, encoding='utf-8').read(), re.S)
data = json.loads(m.group(1))

def rgb(css):
    v = [float(x) for x in re.findall(r'[\d.]+', css)]
    return None if len(v) == 4 and v[3] == 0 else RGBColor(*[int(c) for c in v[:3]])

px = lambda v: Emu(int(round(v * EMU_PER_PX)))
ALIGN = {'center': PP_ALIGN.CENTER, 'right': PP_ALIGN.RIGHT, 'end': PP_ALIGN.RIGHT, 'justify': PP_ALIGN.JUSTIFY}

prs = Presentation()
prs.slide_width, prs.slide_height = px(W), px(H)
for i, s in enumerate(data['slides']):
    slide = prs.slides.add_slide(prs.slide_layouts[6])            # blank layout
    if rgb(s['bg']):
        slide.background.fill.solid(); slide.background.fill.fore_color.rgb = rgb(s['bg'])
    for it in s['items']:
        x, y, w, h = px(it['x']), px(it['y']), px(it['w']), px(it['h'])
        if it['kind'] == 'shape':
            kind = MSO_SHAPE.ROUNDED_RECTANGLE if it['radius'] else MSO_SHAPE.RECTANGLE
            sh = slide.shapes.add_shape(kind, x, y, w, h)
            if it['radius']:
                sh.adjustments[0] = min(0.5, it['radius'] / min(it['w'], it['h']))
            fill = rgb(it['fill'])
            if fill: sh.fill.solid(); sh.fill.fore_color.rgb = fill
            else: sh.fill.background()
            if it['line']: sh.line.color.rgb = rgb(it['line']); sh.line.width = px(it['lineW'])
            else: sh.line.fill.background()
            sh.shadow.inherit = False
        elif it['kind'] == 'text':
            tf = slide.shapes.add_textbox(x, y, w, h).text_frame
            tf.word_wrap = True; tf.vertical_anchor = MSO_ANCHOR.TOP
            tf.margin_left = tf.margin_right = tf.margin_top = tf.margin_bottom = 0
            p = tf.paragraphs[0]; p.alignment = ALIGN.get(it['align'], PP_ALIGN.LEFT)
            if it['lineHeight']: p.line_spacing = Pt(it['lineHeight'] * 0.75)
            for r in it['runs']:
                if r['text'] == '\n': p.add_line_break(); continue
                run = p.add_run(); run.text = r['text']
                f = run.font; f.name = r['family']; f.size = Pt(r['px'] * 0.75)
                f.bold, f.italic = r['bold'], r['italic']; f.color.rgb = rgb(r['color']) or RGBColor(0, 0, 0)
        elif it['kind'] == 'image':
            path = unquote(urlparse(it['src']).path)
            if os.path.exists(path): slide.shapes.add_picture(path, x, y, w, h)
        elif it['kind'] == 'raster' and shots:
            from PIL import Image
            crop = f'{shots}/crop-{i+1:02d}-{x}.png'
            Image.open(f'{shots}/slide-{i+1:02d}.png').crop(
                (round(it['x']), round(it['y']), round(it['x'] + it['w']), round(it['y'] + it['h']))).save(crop)
            slide.shapes.add_picture(crop, x, y, w, h)
    note = data['notes'][i] if i < len(data['notes']) else ''
    if note: slide.notes_slide.notes_text_frame.text = note
prs.save(out)
print(f'{len(data["slides"])} slides -> {out}')
```

`pptxgenjs` via node is an equivalent builder if Python isn't available: same JSON, `addText` with run arrays, `addShape('rect' | 'roundRect')`, `addImage`, `addNotes`.

## Check before handing over

Read the output back (`python3 -c "from pptx import Presentation; …"`) and check, in this order:

- **Slide count** equals the deck's.
- **Slides not identical.** Every slide's first text box shouldn't hold the same string. If they do, the selector matched one slide or a wrapper.
- **Geometry.** No item should sit outside 0..1920 × 0..1080. If items do, a scale wrapper wasn't removed or the selector matched a wrapper rather than the slide.
- **Notes.** If notes exist, the count should match the slide count (they attach by index, so a short array shifts every later note), and they shouldn't all be the same placeholder string.
- **Images.** Every `<img>` should have become a picture. Remote URLs are skipped by the builder: download them next to the deck first.
- **Fonts.** Each family named in the file is one the user agreed to.

If anything is off, fix the inputs and re-run. Tell the user about real problems in plain words ("the notes for the last three slides didn't line up, fixing"), not as internal check names. If everything checks out, just give the absolute path of the `.pptx`.

For Google Slides, the user uploads the `.pptx` to Drive and opens it with Slides. Never upload it for them.
