# deck-stage.js

A `<deck-stage>` custom element: the shell for an HTML slide deck. Each
direct child element is one slide on a fixed canvas (1920×1080 by default),
scaled to fit the window with letterboxing. It handles navigation, the slide
counter, a slide rail, deep links, speaker notes and print. Plain JavaScript,
one file, no dependencies, no build step. Works from `file://` and http.

## Usage

```html
<style>
  deck-stage:not(:defined) { visibility: hidden; }
  deck-stage > section { padding: 120px; }          /* slide content styles */
</style>
<deck-stage width="1920" height="1080">
  <section data-label="Cover" data-speaker-notes="Open with the headline.">
    <h1>Quarterly review</h1>
  </section>
  <section data-label="Numbers"><h2>Revenue up 18%</h2></section>
</deck-stage>
<script src="deck-stage.js"></script>
```

The script can sit before or after the markup.

## Attributes

| Attribute | Default | Effect |
|---|---|---|
| `width`, `height` | `1920`, `1080` | Authored canvas size in px. Also sets the printed page size. |
| `noscale` | off | Render at authored size at the page's top-left (0,0), no scaling, no rail, no counter. For export copies (screenshots, PPTX capture). |
| `no-rail` | off | Hide the slide rail. The rail also hides on windows 640px wide or narrower. |

## Slides

- Every direct child element except `script`, `style`, `template`, `link`,
  `meta` and `noscript` is a slide.
- `data-label="…"`: name shown in the rail and the notes window. Without it,
  the first `h1`–`h3` text is used, then "Slide N".
- `data-speaker-notes="…"`: notes for that slide. Alternatively, a
  `<script type="application/json" id="speaker-notes">["…","…"]</script>`
  array, index-aligned with the slides. The attribute wins when both exist.
- The stage positions and sizes every slide. Don't set `position`, `inset`,
  `width` or `height` on slides.
- Slides default to `background: #fff; color: #111`. Your own slide styles
  override both.
- Attributes the stage sets on slides:
  - `data-deck-slide` on every slide;
  - `data-deck-active` on the current slide (on every slide while printing);
  - `data-screen-label="NN Label"` (1-indexed, zero-padded);
  - `inert` and `aria-hidden="true"` on hidden slides.
- Entrance motion: key it on `[data-deck-active]` inside
  `@media (prefers-reduced-motion: no-preference)`, with the resting style as
  the finished look.
- Adding or removing slides at runtime is picked up automatically.

## Navigation

| Input | Action |
|---|---|
| Right, Down, PageDown, Space | next |
| Left, Up, PageUp, Shift+Space | previous |
| Home / End | first / last |
| Digits | jump to slide N. Digits typed within 0.7 s combine (`1`,`2` → 12). |
| `n` | open the speaker-notes window |
| Swipe left / right | next / previous (touch) |
| Rail item, counter arrows | jump / step |

Keys are ignored while focus is in an input, textarea, select or
contenteditable element, or when Ctrl, Meta or Alt is held. With several
decks on one page, only the first one answers keys.

## JavaScript API

```js
const deck = document.querySelector('deck-stage');
deck.goTo(2);       // 0-indexed; clamped to the valid range
deck.next(); deck.prev();
deck.index;         // current 0-based index
deck.total;         // slide count
deck.slides;        // array of slide elements
deck.openNotes();   // same as pressing n

deck.addEventListener('slidechange', (e) => {
  const { index, previousIndex, total, slide, reason } = e.detail;
});
```

`slidechange` bubbles. It fires once at startup (`previousIndex: -1`,
`reason: 'init'`), after the page's other inline scripts have run, and then
on every change. `reason` is one of `init`, `keyboard`, `click`, `rail`,
`swipe`, `hash`, `api`, `notes`. Inside an iframe the stage also posts
`{ slideIndexChanged: index }` to the parent window.

## Position: hash and storage

- `#N` (1-indexed) in the URL opens slide N. The hash is kept in step with
  `history.replaceState`, so stepping through slides doesn't fill the back
  history. Editing the hash by hand navigates.
- The current index is saved in `localStorage` under
  `deck-stage:<location.pathname>`. A reload without a hash returns to it.
  A valid hash always wins over the saved position.

## Speaker notes window

`n` opens a popup (same origin, so it works from `file://`) showing the slide
number, the slide label, its notes, the next slide's label and an elapsed
timer. It follows the deck as slides change. Arrow keys, PageUp/PageDown,
Space, Home, End and the Prev/Next buttons in the popup drive the deck. If
the browser blocks the popup, a console warning says so. Pressing `n` is a
user gesture, so normal popup blockers allow it.

## Print and export

- The stage writes `@page { size: <width>px <height>px; margin: 0 }` into a
  `<style id="deck-stage-page-style">` at the start of `<head>` (an author
  `@page` later in the page still wins). In print, every slide is visible,
  one per page, at the authored size. The rail and counter are hidden.
- Headless: `google-chrome --headless=new --no-pdf-header-footer --print-to-pdf=out.pdf deck.html`.
- Per-slide screenshots: an export copy with `noscale`, opened at
  `deck-export.html#N` in a window exactly `width`×`height`.
- PPTX capture copies: `noscale` plus forcing `visibility: visible` on
  `deck-stage > section` lays every slide over the same 0,0 origin at
  authored size.

## Styling hooks

- `--deck-letterbox` on `deck-stage`: colour around the canvas (default `#0d0d0f`).
- Shadow parts: `rail`, `viewport`, `canvas`, `overlay`.

## Not included

No fullscreen key (use the browser's F11). The rail shows a numbered card
in each slide's background colour, plus its label. It does not show live
miniatures, and has no drag, reorder or delete.

## Verified behaviour

Tested in Chrome 158 headless, over both `file://` and
`http://127.0.0.1` (`python3 -m http.server`). Keys, API and storage were
driven with Playwright; renders were CLI screenshots and `--print-to-pdf`.

| Check | file:// | http |
|---|---|---|
| Letterboxed scale-to-fit, rail on by default, counter shown (1600×900 and 600×800 windows) | pass | pass |
| Default slide is dark text on white; author slide colours win | pass | pass |
| Arrows, PageUp/PageDown, Space, Shift+Space, Home, End, digits; clamping; keys ignored in inputs | pass | pass |
| `goTo`/`next`/`prev`; `slidechange` detail at init and on change | pass | pass |
| `#N` on load, hash kept in step, `hashchange` navigates | pass | pass |
| `localStorage` restore without a hash; hash wins over storage | pass | pass |
| Rail click, counter buttons, `no-rail` (full-width letterbox) | pass | pass |
| `noscale`: slide at 0,0 at 1920×1080, no rail or counter | pass | pass |
| Notes popup: JSON notes, attribute overrides JSON, follows the deck, its keys drive the deck | pass | pass |
| Print emulation: all slides visible, rail and counter hidden | pass | pass |
| `--print-to-pdf`, 4 slides at 1920×1080: 4 pages of 1440×810 pt | pass | pass |
| `--print-to-pdf`, 1280×720 with the script in `<head>`: 3 pages of 960×540 pt | pass | — |
| Console errors | none | none (only the favicon 404) |
