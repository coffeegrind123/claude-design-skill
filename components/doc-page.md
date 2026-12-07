# doc-page.js

A `<doc-page>` custom element for documents meant to be printed or saved as
PDF: reports, memos, letters, résumés, fliers, posters, certificates. On
screen the document is shown on paper-like sheets over a desk background.
For print, the element supplies the page box, margins, page breaks, and a
repeating header and footer. Authors write no print CSS. Plain JavaScript,
one file, no dependencies, no build step. Works from `file://` and http.

## Usage

Flowing document: one HTML flow, which the browser splits into pages when it
prints.

```html
<style>doc-page:not(:defined) { visibility: hidden; }</style>
<doc-page size="letter" margin="0.75in">
  <div slot="header">Acme · Internal</div>
  <div slot="footer">Confidential</div>
  <h1>Quarterly memo</h1>
  <p>…</p>
</doc-page>
<script src="doc-page.js"></script>
```

Explicit pages: one fixed, clipped sheet per `.page` child.

```html
<doc-page size="a4">
  <section class="page">…page one…</section>
  <section class="page">…page two…</section>
</doc-page>
<script src="doc-page.js"></script>
```

## Attributes

| Attribute | Default | Effect |
|---|---|---|
| `size` | `letter` | `letter` (8.5×11 in), `a4` (210×297 mm) or `legal` (8.5×14 in). An unknown value falls back to letter, with a console warning. |
| `orientation` | `portrait` | `landscape` swaps the sheet's width and height. |
| `width`, `height` | none | Explicit sheet size, any CSS length (`18in`, `600px`, `420mm`). Both are required, and they override `size`. |
| `margin` | `0.75in` flowing, `0` otherwise | Space between the sheet edge and the content, any CSS length. |
| `content-width`, `content-height` | none | Lay the content out at this fixed size, then scale it uniformly to fit inside the sheet minus `margin`, centred. Both are required. |

## Layout modes

The mode comes from the content. `doc.mode` reports it.

- **pages**: at least one direct child has class `page`. Each `.page` becomes
  one sheet of exactly the sheet size, with `overflow: hidden` and
  `container-type: size`, so `cqw`/`cqh`/`cqmin` units measure the page. One
  sheet prints per page. Other children, and the header and footer slots,
  are not shown (console warning). With `content-width`/`content-height`,
  each `.page` is laid out at that size and scaled onto its sheet.
- **fit**: `content-width` and `content-height` are set and there are no
  `.page` children. All content forms one fixed design, scaled onto one
  sheet.
- **flow**: anything else. The content is one continuous flow.
  - Screen: one sheet, as tall as the content needs.
  - Print: Chrome paginates it.

## Print geometry

The element writes a `<style id="doc-page-style">` at the start of `<head>`
(an author `@page` later in the page still wins). It contains:

- `@page { margin: 0 }`. Pages mode and fit mode also pin
  `size: <sheet width> <sheet height>`.
- A flowing document pins **no** paper size. `size` only sets the on-screen
  proportion, and the printer's paper decides the PDF size. There are two
  exceptions:
  - an explicit `width`/`height` pins that size;
  - `orientation="landscape"` pins `size: landscape`.

  For A4 output from headless Chrome, add only `@page { size: A4; }` to the
  print copy.
- Print resets: zero `html`/`body` margin and padding, no backgrounds, no sheet
  shadows. Colours print exactly (`print-color-adjust: exact`).
- Built-in break rules, at zero specificity so your own rules win:
  - headings `break-after: avoid`;
  - `figure`, `pre`, `tr`, `img`, `svg`, `video` and `canvas`
    `break-inside: avoid`;
  - `p`, `li`, `dd` and `blockquote` get `orphans: 3; widows: 3`.
- Screen only: `html` gets the desk colour (`--doc-desk`, default `#e6e4df`),
  `body` gets `margin: 0`, and on windows narrower than the sheet the desk
  zooms out so the whole sheet stays visible.

### Margins and running header and footer (flowing mode)

Because the `@page` margin is zero, a flowing document reserves its margins
itself. The content sits in a single-cell table:

- an empty `thead` row reserves the top margin;
- an empty `tfoot` row reserves the bottom margin;
- cell padding gives the side margins.

Chrome repeats `thead` and `tfoot` on every printed page, so every page gets
its margins. The `slot="header"` and `slot="footer"` elements become
`position: fixed` in print, which repeats them on every page, centred
vertically in the reserved top and bottom space. A header or footer taller
than the margin enlarges the reserved space instead of overlapping the body.

Browser limits:

- This relies on the browser repeating table header and footer groups and
  fixed elements on each printed page. Verified in Chrome only. Firefox
  documents the same behaviour but was not tested here; Safari's support is
  weaker, so expect missing repeats there.
- Header and footer content is identical on every page. There are no page
  numbers or "page X of Y": CSS running elements (`position: running()`) and
  `counter(page)` in HTML content are not supported by browsers.
- Choosing "Margins: Default" in a print dialog adds the browser's own
  margin on top. For flowing docs pick "None"; the component already
  provides the margins.

## Authoring rules

- Don't write `@page`, a body background, page-card divs or
  `break-after: page` sheets. Don't set `width`/`height` on `.page`.
- Avoid `vh`/`vw` and `position: fixed` in content.
- Use `break-before: page` only for real chapter starts. Give long tables a
  `<thead>`, which repeats on every page.
- For multi-column text in flowing mode, use CSS `column-count`. Columns flow
  across printed pages; flex and grid columns don't.

## Styling hooks

- `--doc-desk` on `html` or `:root`: desk colour.
- Shadow parts: `desk`, `sheet`, `header`, `footer`, `content` (the fit box).

## Verified behaviour

Tested in Chrome 158 headless, over both `file://` and
`http://127.0.0.1` (`python3 -m http.server`). Geometry and modes were checked
with Playwright; renders were CLI screenshots, and PDFs were made with
`--print-to-pdf --no-pdf-header-footer` and checked with pypdf and
pypdfium2.

| Check | Result |
|---|---|
| Flowing, Letter screen sheet 816 px wide, content and header at the 0.75 in inset | pass (file, http) |
| Flowing print: 6 Letter pages. Header and footer on every page, two-column text flows across pages, table `thead` repeats. | pass (file, http) |
| Flowing print with `@page { size: A4 }` added: 6 A4 pages (595×842 pt) | pass |
| Pages mode, Letter: 2 sheets → 2 pages of 612×792 pt; overflow clipped at the page edge | pass |
| Pages mode, `size="a4"`: sheets 794×1123 px; 2 pages of 595×842 pt | pass (file, http) |
| Single `.page` flier, A4: exactly 1 page | pass |
| `orientation="landscape"`: sheets 1056×816 px; 2 pages of 792×612 pt | pass |
| Fit mode, 960×1440 design on Letter with `margin="0.5in"`: shown at 640×960 px, centred; 1 page | pass (file, http) |
| Pages mode with `content-width`/`content-height` (1200×1200 on Letter): 1 page, centred | pass |
| `width="18in" height="24in" margin="0"`: 1 page of 1296×1728 pt | pass |
| A `.page` added at runtime gets its own sheet | pass |
| Narrow window (500 px): desk zooms out to show whole sheets | pass |
| Console errors | none |
