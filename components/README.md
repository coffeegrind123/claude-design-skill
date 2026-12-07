# Components

Ready-made building blocks that ship with the skill. Each is one plain
JavaScript file (custom elements or a small global), with no dependencies,
no React, no Babel and no build step. All of them work when the page is
opened straight from disk (`file://`) as well as over http.

They are original code written for this repository, MIT-licensed (the
notice is at the top of each file). They are not copies of Claude Design's
own components; the tag names follow the same conventions so the workflow
guides read the same way.

## Using one in a project

Copy the file next to the HTML that uses it, then load it with an ordinary
script tag:

```sh
cp <skill>/components/deck-stage.js <project>/
```

```html
<script src="deck-stage.js"></script>
```

`<skill>` is this skill's own folder. Copy, don't link: the deliverable
should keep working when the project folder is moved or zipped. Edit the
project's copy if a page needs a change; leave the originals here as they
are. To hide an element until its script has defined it, add
`<tag>:not(:defined) { visibility: hidden; }` to the page's CSS.

## Index

| File | Provides | Purpose | Used by | Docs |
|---|---|---|---|---|
| `deck-stage.js` | `<deck-stage>` | Slide deck shell: fixed canvas scaled to fit, keyboard and swipe navigation, slide rail, `#N` deep links, speaker-notes window, one slide per printed page. `noscale` for export copies. | `make-a-deck`, `save-as-pdf`, `export-as-pptx-screenshots`, `export-as-pptx-editable`, `hi-fi-design` | [deck-stage.md](deck-stage.md) |
| `doc-page.js` | `<doc-page>` | Printable document shell: paper sheets on screen, page box, margins, break rules and repeating header and footer in print. Flowing, explicit-page and fit-to-sheet modes. | `make-a-doc`, `flier`, `save-as-pdf` | [doc-page.md](doc-page.md) |
| `image-slot.js` | `<image-slot>` | Image placeholder the viewer fills by dropping or picking a file; the image is downscaled and saved in `localStorage` with its framing. `locked` for final deliverables. | `hi-fi-design` | [image-slot.md](image-slot.md) |
| `three-d-stage.js` | `<three-d-stage>` | three.js viewer: lighting, ground shadow, orbit controls, auto-framing, and OBJ + MTL / GLB download. Needs the pinned import map from `references/claude-design/3d-object.md`. | `3d-object` | [three-d-stage.md](three-d-stage.md) |
| `tweaks-panel.js` | `<tweaks-panel>` with `<tweak-color>`, `<tweak-range>`, `<tweak-select>`, `<tweak-toggle>`, `<tweak-text>` | Live design controls, hidden until `t` or `?tweaks`. Values go to CSS custom properties or `data-*` attributes on `<html>`, persist in `localStorage`, and fire `tweakchange`. | `make-tweakable`, `hi-fi-design`, `interactive-prototype` | [tweaks-panel.md](tweaks-panel.md) |
| `variant-cycle.js` | `VariantCycle` global | Keyboard cycling of design variants: each key steps an axis (font set, palette, imagery, density) written to `<html data-*>`, one key steps through layout files. Persists across files, URL parameters override for headless renders, on-screen label, `?` legend. | `live-variants`, `hi-fi-design`, `options`, `frontend-design` | [variant-cycle.md](variant-cycle.md) |
| `pick-versions.html` | a page template | Review page for sweep findings: each drawn live once per version from the project's stylesheets, click to pick, JSON of the picks at the end. | consistency sweep | `references/craft/consistency-sweep.md` §2c |
| `timeline.js` | `Timeline` global | Animation engine: one authored clock, scenes as data, tweens and easing, transport bar, captions, and the `window.seek` / `window.__timeline` hook for frame export. | `animated-video` | [timeline.md](timeline.md) |
| `device-frames.js` | `<ios-frame>`, `<android-frame>`, `<macos-window>`, `<browser-window>` | Device and window chrome drawn in CSS around any content, with a scrolling content area, dark variants and a working on-screen keyboard on the phones. | `interactive-prototype`, `hi-fi-design` | [device-frames.md](device-frames.md) |

Guides are in `references/claude-design/` (for example
`references/claude-design/make-a-deck.md`).

## Testing

Each component's `.md` ends with what was verified and how (Chrome
headless, `file://` and http). WebGL in headless Chrome
(`three-d-stage.js`) needs `--enable-unsafe-swiftshader --use-angle=swiftshader`.
