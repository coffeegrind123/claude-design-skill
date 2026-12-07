# Save as PDF

**When to use:** the user wants an HTML design as a paginated, print-ready PDF on real pages (Letter, A4, or a true poster size), not a screenshot of the page.

## Principle: print, never rasterize

The PDF comes from Chrome's own print engine, so text stays selectable and vector-sharp. Canvas or screenshot libraries (jsPDF, html2canvas, dom-to-image and the like) are off limits, and never write PDF bytes yourself. Those produce blurry, heavy files with no selectable text.

Print geometry belongs to a component, not to hand-written CSS:

- **Decks:** `<deck-stage>` prints one slide per page at the canvas size.
- **Documents, fliers, posters:** `<doc-page>` owns the page box, margins, breaks and running header/footer.

Both ship with the skill in `components/` (index: `components/README.md`; copy with `cp <skill>/components/<file> <project>/`, where `<skill>` is this skill's folder). When the source is built on neither, rebuild the content on `<doc-page>` rather than writing your own `@page` rules and print resets.

## Steps

### 1. Read the source, fresh

Each PDF request starts with a new `Read` of the source HTML. A print copy made earlier in the session is stale by definition: the user, or the page's tweaks panel, may have edited the source since. Regenerate, never patch.

### 2. Write the print copy

Path: the source path with `-print` before the extension, **same directory** (`slides/deck.html` → `slides/deck-print.html`). Never name it after the title and never move it to another folder: relative URLs (`@font-face`, `<img>`, `<link>`, CSS `url()`) resolve against the file's folder, so a copy one level up or down loses its images and fonts.

Pick the branch that matches the source:

**A. Built on `<deck-stage>` or `<doc-page>`.** Copy the source, then add content-level print rules only. Never add an `@page` rule or reflow the layout.
- `<deck-stage>`: put `data-deck-active` on **every** slide so styles keyed to the active slide resolve on each page. The stage also does this itself at print time; setting it in the copy covers browsers that skip `beforeprint`.
- `<doc-page>`: nothing structural to do.

**B. Anything else: rebuild on `<doc-page>`.** `cp <skill>/components/doc-page.js` next to the copy (once per project), then decide the pagination **up front**:
- **Flowing** (reports, memos, letters, long-form): place everything inside `<doc-page margin="0.75in">` as a single continuous flow; Chrome splits it into pages. Rules for the content are in `references/claude-design/make-a-doc.md`.
- **Explicit pages** (one-page résumé, two-sided flier, certificate, brochure, or whenever the user names a page count): one `<section class="page">` per page. Every page is a **fixed**, clipping box. It defaults to Letter; set `size="a4"` when the user is evidently metric. Content outside the box is clipped, never moved to another page. Lay out each page to use the whole box, with room to survive both Letter and A4. Avoid `vh`/`vw`. Landscape sheets take `orientation="landscape"`.
- If you can't tell which, ask with `AskUserQuestion`.

Keep the design's typography, colours and imagery intact either way. Don't write your own `@page`, print reset, page-card divs, hard-coded paper sizes or `break-after: page` sheets. Reserve `break-before: page` in flowing documents for genuine chapter starts, and give long tables a `<thead>` so the header repeats.

**C. Fixed-canvas design (poster, social graphic, infographic).** Also a `<doc-page>` rebuild, with one decision to make:
- **True size**, only when the user gives or implies a physical size: `<doc-page margin="0" width="18in" height="24in">`, so sheet and design are the same size.
- **Fit onto standard paper:** `<doc-page content-width="960px" content-height="1440px" size="letter">` (or `a4`). Layout happens at the 960×1440 design size; the component then shrinks the result onto the sheet's printable area.
- If intent is unclear, ask in plain words: "print it poster-size, or fit it on regular paper?" Never scale with your own CSS transforms.

**In every copy**, add both rules:

```css
/* print backgrounds and colours exactly as on screen */
* { print-color-adjust: exact; -webkit-print-color-adjust: exact; }

/* freeze motion at its end; `animation: none` is wrong here because it
   drops fade-ins back to their invisible first keyframe */
*, *::before, *::after {
  transition: none !important;
  animation-play-state: running !important;
  animation-fill-mode: forwards !important;   /* hold the last keyframe */
  animation-iteration-count: 1 !important;
  animation-duration: 0s !important;          /* zero length: lands on the end state at once */
  animation-delay: 0s !important;
}
```

Don't add `window.print()` or any auto-print script.

### 3. Render the PDF

```bash
F=/abs/path/to/deck-print.html
google-chrome --headless=new --no-sandbox --disable-gpu \
  --virtual-time-budget=4000 --no-pdf-header-footer \
  --print-to-pdf="${F%.html}.pdf" "file://$F"
```

- `--no-pdf-header-footer` is the current flag. Older Chrome used `--print-to-pdf-no-header`; Chrome 158 doesn't reject it, but use the current flag. Without either, Chrome stamps the date, title, URL and page numbers in the margins. `<doc-page>` sets a zero `@page` margin, which also leaves nowhere for them.
- `--virtual-time-budget` gives webfonts and scripts time to settle before printing.
- **Paper size.** Headless Chrome has no paper flag. It uses the `@page size` from the page, else Letter. Explicit `<doc-page>` pages and decks pin their own size. A *flowing* `<doc-page>` deliberately pins none, so the user's printer paper decides. To produce A4 from the command line, add only `@page { size: A4; }` to the print copy. That single size descriptor stands in for the paper choice a print dialog would make; never add margins or other geometry.
- Measured on Chrome 158: a 3-slide `<deck-stage>` deck gives 3 pages of 1440×810 pt (1920×1080 px). A one-page `<doc-page>` flier gives 1 Letter page, or 1 A4 page with `size="a4"`. A long flowing `<doc-page>` paginates onto Letter, or onto A4 with the `@page` size above.
- If the print hangs or times out, check `free -h`: headless Chrome stalls under memory pressure, even on a trivial page.

### 4. Verify

- Read the console (`--enable-logging=stderr --v=0` on a normal render) and fix JS errors.
- Count pages and check page size:

```bash
python3 -c "import re,sys; d=open(sys.argv[1],'rb').read(); \
print(len(re.findall(rb'/Type\s*/Page[^s]', d)), 'pages', \
set(re.findall(rb'/MediaBox\s*\[[^\]]*\]', d)))" deck-print.pdf
```

  (MediaBox is in points: Letter 612×792, A4 595×842.)
- Look at it: render the print copy to PNG with headless Chrome and `Read` it, or ask the user to open the PDF. Check for clipped content, spill onto an extra page, and missing fonts or images.

### 5. Hand over

Give the absolute path of the `.pdf`. The `-print.html` is plumbing, not a deliverable. Its relative paths only work in place, so don't hand it out as a standalone file.

Alternative when the user prefers: they open the print copy in their own browser and use Print → Save as PDF. Tell them to choose their paper, set Margins to "None" (both components supply their own margins; "Default" adds the browser's on top) and tick "Background graphics". Say plainly that you produced the file but haven't printed anything on their machine.

## Without the components

For a source on the html-ppt runtime, or a user who wants a file with no script:

- **Deck:** a deck on html-ppt `runtime.js` (`references/claude-design/make-a-deck.md`) already prints one slide per page, but sized to the viewport. Add `@page { size: 1920px 1080px; margin: 0; }` and make `.slide` exactly `1920px` × `1080px` inside `@media print`.
- **Flowing document:** the no-JavaScript print CSS in `references/claude-design/make-a-doc.md` (`@page { size: letter; margin: 0.75in }`, break rules, orphans/widows). No running header or footer.
- **Fixed canvas:** give the top-level element an explicit px `width` and `height`, and add `@page { size: <W>px <H>px; margin: 0; }` with `html, body { margin: 0 }`. One page, exactly the design.
