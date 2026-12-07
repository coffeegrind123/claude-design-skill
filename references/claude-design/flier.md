# Flier

**When to use:** the user wants a print-ready, single-page flier (event poster, notice, handout) as one self-contained HTML file that prints as exactly one fixed-size page.

## Sheet setup

Copy the document shell and build the flier as **one explicitly paginated page**:

```bash
cp <skill>/components/doc-page.js <project>/doc-page.js
```

`<skill>` is this skill's own folder; the full API is in `components/doc-page.md`.

```html
<style>doc-page:not(:defined){visibility:hidden}</style>
<doc-page>                       <!-- size="a4" for a clearly metric user -->
  <section class="page" id="flier">…</section>
</doc-page>
<script src="doc-page.js"></script>
```

- Page size, breaks, the grey on-screen backdrop (dropped when printing) and every other bit of print geometry come from the component. Don't write an `@page` rule, a body background or hard-coded paper dimensions, and don't set `width`/`height` on the `.page` itself.
- The page prints as a **fixed, full-bleed box with overflow hidden**: Letter by default, A4 with `size="a4"`. The component pins that size in the print CSS, so the paper picked in a print dialog does not change it. Content outside the box is **clipped**, never moved to a second page. Design it to fill the box and fit both Letter and A4 without anything overlapping. A4 is narrower and taller than Letter.
- Full-bleed means the flier owns its own margins: hold all content inside a safe area inset by **4% or more of the sheet** on each side.
- **Skip `vh`/`vw`**: they measure the browser window, which has nothing to do with paper. The `.page` is a size container, so size type and spacing in container units: `cqh`/`cqw`, `cqmin`.
- The print preview must show exactly **one** page.

## Design for three seconds at a distance

A flier gets a glance from someone walking past: a few seconds, several metres away.

- **A single focal element**, normally a headline of six words or so, big enough to read across a room (roughly `8cqh` and up). Everything else is clearly secondary.
- **The facts clustered in one compact block:** the event, date and time, place, price, plus a single call to action (a short URL sized for a QR code, a phone number, or tear-off tabs). Don't scatter them through prose.
- **Prefer solid colour fields and simple vector forms** to photography and gradients. Keep contrast high; small text goes near-black on a pale ground.
- **Fewer words, more air:** trim the copy until the reading order is obvious at a glance.
- **Optional tear-off fringe** when the user wants take-away slips: a row of narrow cells along the bottom edge, dashed left borders between them, contact text rotated 90°.

```css
#flier  { display: grid; grid-template-rows: auto 1fr auto; padding: 5cqmin;
          background: #fff8e7; color: #141414; font-family: "Archivo", sans-serif; }
#flier h1 { font-size: 11cqh; line-height: .92; margin: 0; text-wrap: balance; }
.facts  { display: grid; gap: 1.2cqh; font-size: 2.6cqh; }
.tabs   { display: grid; grid-template-columns: repeat(10, 1fr); height: 14cqh; }
.tabs > span { border-left: 1px dashed #141414; writing-mode: vertical-rl;
               transform: rotate(180deg); font-size: 1.6cqh; padding: 1cqh; }
```

Treat this as a shape to start from, not a style to copy. The look comes from the brief or design system (`references/claude-design/frontend-design.md` when there is none).

## Check before handing over

- Render the flier to PNG with headless Chrome (`references/craft/headless-rendering.md`) and `Read` it. Check the margin inset on all four edges and that nothing is clipped.
- Render at both sizes: build once with `size="a4"` and confirm nothing overlaps or clips.
- Make the PDF per `references/claude-design/save-as-pdf.md` (the flier is already on `<doc-page>`, so only the mechanical print copy is needed), and confirm a page count of exactly 1. Measured on Chrome 158: a `<doc-page>` flier prints as one 612×792 pt Letter page, or 595×842 pt with `size="a4"`.
- Check it in grayscale (many fliers get photocopied): the colours must still separate. A quick way is a copy with `html { filter: grayscale(1) }`, rendered and read.
- Give the user the absolute paths of the HTML and the PDF.

## Without JavaScript

Only when the user wants a file with no script at all: a plain fixed page that you size yourself.

```css
@page { size: letter; margin: 0; }          /* A4: size: A4 and 210mm × 297mm below */
html, body { margin: 0; }
#flier { width: 8.5in; height: 11in; overflow: hidden; container-type: size;
         box-sizing: border-box; }
* { print-color-adjust: exact; -webkit-print-color-adjust: exact; }
@media screen { html { background: #ddd; } #flier { margin: 24px auto; box-shadow: 0 2px 14px rgb(0 0 0 / .15); } }
```

This pins one paper size, so ask Letter or A4 up front instead of designing for both.
