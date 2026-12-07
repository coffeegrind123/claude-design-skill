# Make a doc

**When to use:** the user wants a page-style document (résumé, one-pager, memo, letter, report, guide, paper) that reads well on screen and prints cleanly with no extra work.

## First decide the shape

The two shapes are built and printed differently, so choose before writing anything. Ask with `AskUserQuestion` if the request doesn't make it clear.

### Flowing pages

One continuous text that the printer splits across ordinary Letter or A4 sheets: reports, memos, letters, papers, guides.

Copy the shell and write the whole document as ordinary HTML inside it:

```bash
cp <skill>/components/doc-page.js <project>/doc-page.js
```

`<skill>` is this skill's own folder; the full API is in `components/doc-page.md`.

```html
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>Quarterly memo</title>
  <style>
    doc-page:not(:defined) { visibility: hidden; }
    /* document styles here */
  </style>
</head>
<body>
  <doc-page size="letter" margin="0.75in">
    <h1>Quarterly memo</h1>
    <p>…</p>
  </doc-page>
  <script src="doc-page.js"></script>
</body>
</html>
```

`<doc-page>` owns the sheet, the desk background on screen, and every piece of print geometry. Don't write an `@page` rule, a body background, page-card divs, fake sheets made with `break-after: page`, and don't mark grid items `break-inside: avoid`: grids can only split between rows, so an unsplittable row too tall for the remaining space pushes down and leaves a blank strip. For a flowing doc, `size` only sets the on-screen proportion. The printed paper is whatever the user prints on (see `references/claude-design/save-as-pdf.md` for producing A4 from the command line).

Print rules for flowing content:

- **Columns of text:** use the CSS multi-column properties (`column-count` with `column-gap`, plus `column-span: all` on a heading that crosses them; `hyphens: auto` in narrow columns, which needs `lang` on `<html>`). Never use side-by-side flex or grid columns: only real CSS columns flow across pages.
- **Forced breaks:** only where a new page is mandatory, such as an appendix or chapter, via `break-before: page`.
- **Unsplittable blocks:** callouts, stat tiles and cards you invent go in a `break-inside: avoid` rule, and none may be taller than a page. Built in already: headings stay attached to the next block; figures, code and table rows don't split; `p` and `li` get orphan/widow control. Give your own text containers the same `orphans: 3; widows: 3`.
- **Long tables** get a `<thead>`, which repeats on every printed page.
- **Avoid `position: fixed`/`sticky` and `vh`/`vw`.** A fixed element repeats on each sheet, and viewport heights mean nothing on paper. Running headers and footers go in the component's slots: `<div slot="header">…</div>`, `<div slot="footer">…</div>`. They repeat unchanged on every printed page (verified in Chrome; Safari may skip repeats), so no page numbers or "page X of Y": browsers can't put a page counter into HTML content. A header taller than the margin enlarges the margin rather than overlapping the text.

### Fixed sheet

Exactly one page, at a set size, filled edge to edge: poster, infographic, social graphic, certificate.

- **No component needed.** Build at the true pixel size with an explicit `width` (and `height` when fixed) in px on the top-level element.
- To print it at exactly that size, add `@page { size: <W>px <H>px; margin: 0; }` and `html, body { margin: 0; }`. Standalone, nothing else sizes the PDF page for you.
- To print on Letter or A4 paper, or at a physical size like 18×24 in, use the `<doc-page>` options in `references/claude-design/save-as-pdf.md` (`width`/`height`, or `content-width`/`content-height` to scale onto a sheet).
- If the size or medium is unclear, ask in plain terms before choosing dimensions.

A document with a set number of designed pages (two-page brochure, one-page résumé with a rich layout) uses `<doc-page>` with one `<section class="page">` per page. Each page is a fixed, clipped box; `references/claude-design/flier.md` covers designing to that box.

## Styling (both shapes)

- Body copy between 14 and 16px, line-height roughly 1.55 to 1.7. Nothing printed below 12pt (16px).
- A clear heading hierarchy and a restrained palette; text contrast at least 4.5:1.
- Tables carry a header row and thin rules; every figure and code block has a brief caption.
- Start the body with the document's own `<h1>`. If pasted content begins with a header-like line, make that line the `<h1>` instead of adding a separate masthead above it.
- Write content as static HTML so the user can edit it directly in the file.
- No filler: no placeholder sections or invented stats. Ask before adding material.

## Verify and deliver

- Render to PNG with headless Chrome (`references/craft/headless-rendering.md`) and `Read` it. Give the user the absolute path.
- For a PDF, follow `references/claude-design/save-as-pdf.md`. A doc already built on `<doc-page>` needs only the mechanical print copy there, not a rebuild.

## Without JavaScript

Only when the user wants a file with no script at all: plain HTML with print CSS. Here, and only here, you write the `@page` rule yourself:

```css
@page { size: letter; margin: 0.75in; }
@media screen {
  html { background: #e9e7e3; }
  body { max-width: 8.5in; margin: 24px auto; padding: 0.75in;
         background: #fff; box-shadow: 0 2px 14px rgb(0 0 0 / .12); }
}
@media print { body { margin: 0; } }
h1, h2, h3 { break-after: avoid; }
figure, pre, tr, .callout { break-inside: avoid; }
p, li { widows: 3; orphans: 3; }
* { print-color-adjust: exact; -webkit-print-color-adjust: exact; }
```

Running headers and footers have no clean equivalent without the component. Leave them out, or rely on the browser's own header/footer when the user prints.
