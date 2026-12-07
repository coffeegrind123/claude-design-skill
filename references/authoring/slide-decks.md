# Slide decks

Follow `references/claude-design/make-a-deck.md`. The deck shell is the
`<deck-stage>` web component from the skill's `components/deck-stage.js`
(scaling, keyboard navigation, slide counter, thumbnail rail, speaker
notes, one page per slide in print; each slide a direct child
`<section>`; reference in `components/deck-stage.md`). The html-ppt
library's `references/design-templates/html-ppt/assets/runtime.js` is a
different contract (`.deck > section.slide`, viewport-sized slides, `#/N`
deep links, `<aside class="notes">`); use it only with the html-ppt
themes and templates built for it.

For decks and multi-screen prototypes, add `data-screen-label="01
Title"`, `data-screen-label="02 Agenda"`, etc. on each slide / screen
root. **Slide numbers are 1-indexed** (see Gotchas in SKILL.md).

**Speaker notes** — only add when the user explicitly asks. With speaker
notes you can put less text on slides and lean on impactful visuals.
Format:

```html
<script type="application/json" id="speaker-notes">
[
  "Slide 1 notes — full conversational script",
  "Slide 2 notes",
  ...
]
</script>
```

The deck shell wires up `window.postMessage({slideIndexChanged: N})`
on init and on every change, so an external presenter mode (in another
window, frame, or tab) can sync.

See also the deck library docs under `references/design-templates/html-ppt/references/`
(`themes.md`, `layouts.md`, `animations.md`, `presenter-mode.md`,
`full-decks.md`, `authoring-guide.md`).
