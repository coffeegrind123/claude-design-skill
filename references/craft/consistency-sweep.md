# Consistency sweep

The small values drift as screens are built one at a time: a 15px body here and 14px there, a
button in caps on one page and roman on the next, an image inset in one card and edge to edge in
another. Each one is invisible alone; together they read as "something feels off" without anyone
being able to name it. The sweep finds them by measuring the rendered pages and fixes them by
snapping each outlier to the value its role uses most.

**Layouts and approved decisions stay.** The sweep moves sizes, weights, corners, paddings, label
treatments and button styles; it never re-arranges a screen or reopens a choice the user made.

## When

- After a screen is approved and before the next one starts, across every screen built so far.
- Whenever the user says something "feels off", "inconsistent" or "doesn't match" without naming it.
- Before a handoff, and after any change to the shared stylesheet.

## 1. List the states

A sweep only sees what is rendered. List every screen file plus the query variants that open
its other tabs, sub-views, dialogs and states (`Page.html?tab=settings`, `?state=empty`). Text in
hidden tabs is measured anyway (computed styles exist for it); controls, boxes, corners and art
are only measured when shown.

## 2. Measure

```sh
node <skill>/scripts/consistency-sweep.mjs "Home.html" "Browse.html" "Browse.html?tab=saved" "Settings.html"
node <skill>/scripts/consistency-sweep.mjs --width 390 …the same list…
```

The report has six sections:

| Section | What it means |
|---|---|
| Same part, different style | One role (parent class + the element's classes) renders with several styles, on different screens or within one. The strongest signal. |
| Snap candidates | A font size, control height or radius used at most 6 times next to a neighbour used three times as often. |
| Fractional sizes | Font sizes that aren't whole pixels: `em` or `%` maths, so the same part renders at a different size inside each parent. |
| Corners that don't nest | An element close to its container's corner whose radius isn't the container's radius minus the gap (minimum 6px). |
| Art at the top of cards | Some cards run their image edge to edge, others inset it with its own margin and corners. |
| Labels on art | Text over images is sometimes a pill with a background and sometimes plain shadowed text. |

Findings are prompts to look, not verdicts. Pressed and selected states, a hero against a
regular tile, and a dense table against a roomy one may differ on purpose.

## 2b. Measure the details and every control

The role sweep compares text and boxes. Two more passes catch what it misses, and most of the
drift lives there: single buttons, fields and labels that are a few pixels or one weight off.

```sh
# targets: [{"id":"home-390","file":"Home.html?tab=x","w":390}, ...]  every state at 1440 AND 390
node <skill>/scripts/detail-audit.mjs  /tmp/da screens "$(cat targets.json)" --scale 12,13,14,17,20,24,32
node <skill>/scripts/control-audit.mjs /tmp/ca screens "$(cat targets.json)" screens/styles.css
```

- **detail-audit** checks each state for: the browser's default scrollbar (it measures the gutter,
  so a styled `::-webkit-scrollbar` counts), a frosted surface inside another, labels off the
  centre of equal-width buttons, text cut with "…", text sticking out of its panel, a page that
  scrolls sideways, row-end buttons and headings off their neighbours' edge, three button styles
  in one group, icons on text buttons, sizes off the type scale, phone tap targets under 32px (a
  control inside a `<label>` counts the label), invisible controls taking room, and overlapping
  text. It skips what is meant to overlap or clip: fixed and sticky layers, content clipped by a
  scroller, carousels (`--carousel`), placeholders behind art (`--placeholder`), and anything in
  `--ignore` (logos, the variant HUD). Pass `--panel`, `--tabs`, `--btn`, `--menu`, `--icon` when
  the project's class names differ from the defaults.
- **control-audit** lists every control (buttons, links styled as buttons, fields, dropdowns,
  chips, badges, tags, switches) on every state **and in every hidden dialog** (each opened in
  turn), groups them by kind (tag + the classes the shared stylesheet defines + the parent's),
  and lists each look of a kind: height, side padding, corner, text size / weight / case, border,
  width when icon-only. Phone and desktop are compared separately. `all.json` has every control
  with its local classes and fill; group it by family (lit pill, outlined pill, flat rectangle,
  icon) to catch a **local one-off that imitates a system part** with different numbers (a
  hand-made join bar beside the system's main button), and **pairs that should match** (a field
  and the button beside it, a message box and its Send).

Same-kind differences are rarely all the drift: also compare across kinds that play one role on
different screens (every main action button, every message box, every small dropdown).

## 2c. Show the findings as live versions

Don't describe a finding and ask; show it. `components/pick-versions.html` is the review page:
each finding drawn once per version in frames that load the project's real stylesheets ("Now"
first, then the snaps, the recommended one marked), click to pick, and a JSON of the picks at
the end for the user to paste back. Build each frame from the system's own classes, add a small
"where" caption per sample, and draw phone-only findings at 390. Render the page and check that
every version actually differs (a version's CSS loses to a more specific system rule unless you
raise it). Apply the JSON, re-run both audits, and log the picks in `DESIGN.md` Decisions; a pick
that contradicts an approved decision is kept out and named to the user.

## 3. Decide each finding

For each one, pick one of three outcomes:

- **Snap.** Use the value the role uses most (by count across all screens). If two values tie,
  use the one already in the design system's scale.
- **Name a separate role.** If the difference is intended (hero vs tile, dense vs regular), give
  it its own name in the system so the next sweep doesn't flag it, and say why in one line.
- **Fix a bug.** Some findings are bugs, not taste (see the traps below).

Then check by eye what the script can't see:

- **Same-role buttons look the same.** Same height means same type treatment (caps or roman), on
  every screen. A page's header actions look alike across pages.
- **Equal actions get equal weight.** Two actions the product treats as peers (Play and Host,
  Save and Publish) use the same component and size. A secondary next to a primary reads as
  "less important" even when that isn't meant.
- **The same component in a smaller container is scaled, not restyled.** Add a size step (a
  hero button's look at a smaller height and type size) rather than switching to a different
  button kind.
- **One action, one place.** An action repeated in the page header and in the content (two "New
  item" buttons) gets one home.
- **Counts and meta in headers use one treatment** (a muted "3 of 20" or a badge, not both), and
  one position.
- **Panels of the same kind share their header padding and title size.**

## 4. Fix at the source

Change the shared stylesheet or tokens first; touch a screen file only for its local parts. When
two screens carry the same local part (an overlay on images, a card head), move it into the shared
stylesheet so it can't drift again. Every radius should be a token, never a literal pixel value
in a screen file.

## 5. Re-run and render

Re-run the sweep until only differences you named as separate roles remain, then render the
screens (`scripts/render-widths.sh`) and look: a snapped value can still sit wrong in its layout.

## 6. Record it

In `DESIGN.md`:

- **Typography:** a short list of roles and their size and weight (card title 14 bold, row name
  14 semibold, meta 12, panel title 17, small tile 24, large tile 32…), so the next screen starts
  from the roles rather than from pixels.
- **Shapes and Rules:** the corner rule (inner = outer minus the gap, minimum 6), how art meets the
  card edge, how labels sit on art, where counts go.
- **Decisions:** a dated entry listing each snap as `from → to` with the counts that decided it,
  and every bug found on the way.

## Traps found in practice

- **`em` font sizes on shared parts.** A tag set at `.92em` rendered at three sizes on three
  screens. Shared parts get whole-pixel sizes.
- **A broad reset beating a component.** A rule like `.row .cell > * { display:block }` outranks
  `.meta { display:flex }`, so every meta line inside a row silently loses its gaps. When spacing
  vanishes in one context only, compare the computed `display` of the component there and elsewhere.
- **Class-name collisions.** A new size modifier named `.md` matched an existing local `.md`
  (a tile), and the button rendered as a large circle. Search the stylesheets for a name before
  using it.
- **Unescaped text in mock data.** A name containing `<<` swallowed the markup after it in one
  layout only. Escape anything a person typed (names, chat, titles) before building markup.
- **Inset art.** One panel put its image 8px inside the card with its own corners while every
  other card ran art edge to edge. Pick one rule for art at the top of cards.
- **Pills on art next to plain text on art.** One treatment for labels over images.
- **Thumbnails with the container's radius.** A 12px thumbnail inside a 12px row with 8px padding
  looks wrong; it wants about 6px (12 − 8, minimum 6).
- **Duplicate ids.** A new element reused an id the page already had (a table
  body), so the script wired the wrong element. The sweep lists duplicate ids.
- **`position: static` on a box with absolutely positioned art.** Turning off
  `sticky` with `static` releases the children, and the art covers the nearest
  positioned ancestor (a whole panel). Use `position: relative`.
- **`100vw` in a fixed element's offset.** It includes the scrollbar while the
  centred content doesn't, so a dock "on the content edge" lands half a
  scrollbar off. Use `100%` (a fixed element's containing block excludes it).
- **A column-filled grid used for row-by-row reading.** It can't leave a hole
  under a top cell, so short groups come out scrambled. Place cells explicitly.
- **Control heights off by a few pixels** (36 next to 34, 41 next to 44, a 34px select beside
  40px ones). Same role, same height.

## Limits of the script

- Role keys are the parent's first class plus the element's tag and first three classes; bare
  inline tags without classes are skipped, so styling that lives only on plain tags is missed.
- It compares; it doesn't know the design system's scale. Run `design-drift.mjs` for off-system
  values.
- It measures one viewport per run; run it at phone width too.
- Hidden dialogs and tabs are measured only by `control-audit` (dialogs) and the text pass;
  list query states for the rest.
