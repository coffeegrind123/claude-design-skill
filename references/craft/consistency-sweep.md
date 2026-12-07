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
