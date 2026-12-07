# Make a deck

**When to use:** the user wants a slide presentation, delivered as one self-contained HTML file that opens from disk.

## Mindset

You are a presentation designer, not a web designer. Think like an analyst or consultant preparing material for a room: the story has to flow, each slide has to read from the back row, and the speaker carries the detail. Every slide is two jobs at once, layout and copywriting. Outline before you build; the outline is where the narrative gets decided.

## Ask first

Use `AskUserQuestion` for anything you don't know among:

- **Length** in minutes (drives slide count).
- **Audience** and setting.
- **Visual direction.** If the user gave no aesthetic and no design system, ask. Include a "do you have a design system / brand to attach?" question next to two to four concrete direction options. Never fall back to a generic look.

## Stage: use the deck shell, don't hand-roll one

Canvas is **1920×1080 (16:9)**. Scaling, letterboxing, keyboard/tap navigation, the slide counter and print layout come from a shell component, not from your own code.

**Preferred: `<deck-stage>`.** Copy it next to the deck:

```bash
cp <skill>/components/deck-stage.js <project>/deck-stage.js
```

`<skill>` is this skill's own folder; the full API is in `components/deck-stage.md`.

```html
<style>deck-stage:not(:defined){visibility:hidden}</style>
<deck-stage width="1920" height="1080">
  <section data-label="Cover">…</section>
  <section data-label="Market">…</section>
  <section data-label="Roadmap">…</section>
</deck-stage>
<script src="deck-stage.js"></script>
```

- Plain JS web component; load with an ordinary `<script src>`, not Babel.
- Each direct child is one slide. The stage absolutely positions and sizes every slide: **never set `position`, `inset`, `width` or `height` on the `<section>`s.**
- It tags each slide with `data-screen-label="NN Label"` (1-indexed), fires a `slidechange` event (and, inside an iframe, posts `{slideIndexChanged: N}` to the parent), and prints one slide per page at the canvas size.
- Slides default to dark text on white; give them your own `background` and `color`.
- `document.querySelector('deck-stage').goTo(n)` navigates (0-indexed). A `#N` URL hash opens slide N (1-indexed) and stays in step as slides change; without a hash, a reload returns to the last slide viewed (saved in `localStorage`).
- A slide rail shows on the left by default; add `no-rail` for a clean presenting view. There is no fullscreen key: the browser's F11 does it.
- The `noscale` attribute renders at authored size with no rail; the export recipes rely on it.
- Speaker notes: a per-slide `data-speaker-notes="…"` attribute, or a `<script type="application/json" id="speaker-notes">["…","…"]</script>` array. Add notes only when asked. Pressing `n` opens a notes window that follows the deck.
- Entrance motion: the element's resting style is its finished, visible look; the keyframes start from hidden. Gate them on `[data-deck-active]` inside `@media (prefers-reduced-motion: no-preference)`, so printed pages and reduced-motion users still get the content.

**Alternative: the html-ppt runtime**, only when the user wants its themes, presenter window or viewport-sized slides: `references/design-templates/html-ppt/assets/runtime.js` plus `assets/base.css`. Its API is different, not a drop-in:

| | `<deck-stage>` | html-ppt `runtime.js` |
|---|---|---|
| Markup | `<deck-stage>` > `<section>` | `<div class="deck">` > `<section class="slide">` |
| Canvas | fixed 1920×1080, scaled to fit | slides fill the viewport (`100vw`×`100vh`), no fixed canvas |
| Active slide | `[data-deck-active]` | `.is-active` |
| Deep link | `#3` (1-indexed) | `#/3` (1-indexed); `?preview=3` shows one slide with no chrome |
| Notes | `data-speaker-notes` / `#speaker-notes` JSON | `<aside class="notes">` inside each slide |
| Print | one 1920×1080 page per slide | one viewport-height page per slide; you supply `@page` size |

Because html-ppt has no fixed canvas, size type in `px` against a 1920×1080 window and test at that window size. See `references/authoring/slide-decks.md` and the html-ppt `references/` docs for its themes and layouts.

## Write slides as static HTML

Write each slide's content as literal markup styled with CSS. Don't generate slides from a JS array, React, or a loop. Static markup is what lets the user open the file and edit a heading or bullet in place; generated slides force every tweak back through you. Use script only for behaviour markup can't express (a live chart, a demo, real state). An in-page tweaks panel is fine: it sits beside the slides, it isn't slide content.

- One piece of text per leaf element. Put a subtitle in its own element rather than mixing text and child tags in one parent.
- Write repeated structure out: three `<li>` in the source, not one rendered three times.

## Type and spacing scale

Before the first slide, put the scale in `:root` as custom properties and use them for every font size, padding and gap. One number then resizes the whole deck, and you can't drift back to web density.

```css
:root {
  /* type */
  --type-small: 28px;  --type-body: 34px;  --type-subtitle: 44px;  --type-title: 64px;
  /* frame */
  --pad-x: 100px;  --pad-top: 100px;  --pad-bottom: 80px;
  /* rhythm */
  --gap-item: 28px;  --gap-title: 52px;
}
```

- At 1280×720, multiply by about 0.67.
- **Nothing below 24px** at 1920×1080. Titles at least 48px. Website habits (body around 15px, padding around 60px) read as tiny on a projector. Err large.
- `--pad-bottom` is structural breathing room, not wasted space.
- A user who names a font size means **points**: `px = pt × 1.333` (36pt titles → about 48px).
- Text contrast at least 4.5:1 against its ground (3:1 only at headline size). A user's or design system's colours override these ratios.

## Content and composition

- **Too much text is the most common failure.** While planning, decide which parts of the story become tables, diagrams, quotes, big numbers or images.
- Vary the slide types: full-bleed images, large figures, quotes, tables, some text slides. Use one or two background colours across the deck, and vary section-opener backgrounds deliberately.
- Balance each slide: avoid both walls of top-aligned text and near-empty slides.
- Parallelism: section headers look alike; recurring elements sit in the same position on every slide.
- Decide the system up front and say it out loud: one layout per slide class (title, section header, image, data).
- Smooth transitions between slides; clean, professional look; one or two typefaces used consistently.
- **Images:** look at each one (`Read` it) before placing it. Full-bleed photos can fill (cover); screenshots and diagrams must fit (contain) and are rarely overlaid. Put transparent or letterboxed images on a contrasting ground. For text over photos, copy the brand's own technique (card, protection gradient, blur).
- No emoji and no self-drawn illustration unless asked. Use the brand's icons and the user's images; where imagery is missing, use a labelled placeholder and ask.
- No filler: no placeholder sections, decorative stats or padding copy. Ask before adding material the user didn't supply.
- Avoid slop tells: accent-border cards, "key takeaway" boxes, loud gradients. See `references/craft/anti-ai-slop.md`.

## Titles

Read alone, the titles should tell the whole story, like a book's table of contents.

- Pick **one** style and use it for every slide: short topic titles in title case ("Market Research", "Team Structure"), or short declarative action titles ("Asia is our largest market", "Eastern Europe grows fastest").
- A title introduces its slide. It isn't the speaker's punchline. Avoid the AI tells: verdict-style or melodramatic titles, manufactured tension ("It's not X. It's Y."), commands, heavy reframing, faux insight, "The magic moment".

## Plan, then build

1. Ask for audience, brand and duration if unknown.
2. Write the full title sequence in one grammatical style into `scratchpad.md`. Read only the titles back; if the flow doesn't hold, revise.
3. Write the `:root` scale.
4. Build slide by slide, giving each its own layout and copy pass. Every slide should make sense on its own.

## Verify

Render slides to PNG with headless Chrome and `Read` them; give the user the absolute path. Render a single slide by opening an export copy with `noscale` on the stage and a `#N` hash, at an exact 1920×1080 window (recipe and viewport caveats in `references/claude-design/export-as-pptx-screenshots.md` and `references/craft/headless-rendering.md`). Also catch console errors (`--enable-logging=stderr --v=0`).

Judge the renders as slides, not web pages:

- Content in the top two thirds with open space below is correct slide composition. Don't "fix" `align-items: flex-start` to `center` out of web habit.
- Font sizes match the `--type-*` scale, frame padding matches `--pad-*`, titles parallel from slide to slide, no coloured-edge cards or summary call-out boxes, no text below 24px, nothing overflows.

## Exports

- PDF: `references/claude-design/save-as-pdf.md` (the stage already prints one slide per page).
- PowerPoint: `references/claude-design/export-as-pptx-editable.md` or `references/claude-design/export-as-pptx-screenshots.md`.
