# App UI feel: smells and motion that make product and game UI read as web or as machine-made

Skill-local companion to `llm-ui-smells.md` (which is vendored from an external
source and regenerated) and `animation-discipline.md`. Each item here came from
real user feedback on drafts of a dark, game-style product UI. Check them before
showing any app, launcher, dashboard or game front end.

## Smells
### 1. Punctuation as Layout (Dot Separators)
* **The Smell:** Facts strung together with middle dots or bullets: `harbor · 18/32 · 24 ms`, `Guest · sign in`, `Linux · Windows · Android`, `Free · No download · Instant`.
* **Why it happens:** It is the cheapest way to put several values on one line, and model-written copy uses it everywhere, so users now read it as machine-made.
* **The Fix:** Give each fact its own element and let layout separate them: `display:flex; gap` with a small leading glyph per fact (map pin, people, signal), a tag chip for identifiers, two lines for name and status, a link row with gap for lists of links. Only use punctuation inside running sentences.

### 2. Glyph Arrows for Change (▲181 ▼38)
* **The Smell:** Trend shown as a text triangle glued to a number, coloured red or green.
* **Why it happens:** It's a one-character way to say "up". It looks like a 2005 stock ticker.
* **The Fix:** A delta chip (`+181` on a tinted pill of the status colour, `−38` with a real minus sign) and, where the data exists, a small sparkline of the period coloured by trend. A static figure gets neither.

### 3. Icons on Every Button
* **The Smell:** Every menu item, text button and list row carries a leading icon: a trophy before "Competitive", a gear before "Settings", a bag before "Shop".
* **Why it happens:** Icons look like effort. Each one is defensible alone; together they become noise and repeat the label.
* **The Fix:** Check the genre's convention before adding icons (for games, pull a spread of real menus with the Game UI Database skill). Most product and game menus put icons only on icon-only utility buttons (with an accessible label), on a phone's bottom tab bar (icon over label), and as status glyphs in data. Text buttons and menu rows stay text. Use one real icon set (Phosphor, Lucide, Heroicons), never hand-drawn SVG icons.

### 4. Web Hover Physics in an App or Game Menu
* **The Smell:** Rows that slide sideways on hover, cards that float up 4px, buttons that bounce, everything at 300–500ms ease-out.
* **Why it happens:** These are web landing-page defaults.
* **The Fix:** Match the medium. Game and app menus snap: 120–160ms state changes, a highlight fill that sweeps in from the edge, an accent bar that grows, art zooming inside a fixed frame, a press that compresses (`scale(.985)`). Text and frames stay where they are. See "Menu motion" below.

### 5. Flat Fills Everywhere
* **The Smell:** Every surface is one solid colour with a 1px border, the primary button is a flat rectangle, the background is one colour. Users say it "feels flat" or "cheap".
* **The Fix:** The layering recipe in `depth-and-layering.md`: backdrop, frost, top highlights, two-part shadows, a lit primary button, recessed wells, grain.

## Menu motion (games, launchers, app shells)

Menus in games and native apps feel immediate. Web-style hover choreography
(rows sliding sideways, cards lifting, slow ease-out) feels wrong there, and
users notice it even when they can't name it.

- **Durations:** state changes 120–160ms, panel changes around 220ms,
  entrances around 340ms. Curve `cubic-bezier(.2,.8,.2,1)`.
- **Hover on list items:** a highlight fill that sweeps in from the leading
  edge (animate `background-size` of a gradient from 0% to 100%) plus a 3px
  accent bar that grows from its centre (`transform: scaleY(0→1)`). The text
  doesn't move.
- **Hover on tiles:** the frame stays put; the border tints toward the accent,
  a soft accent glow appears, and the art inside zooms about 6% over ~600ms.
- **Press:** `scale(.985)` and a slight darken, about 80ms. Primary buttons
  brighten (`filter: brightness(1.07)`) on hover instead of moving.
- **Selection:** the selected item keeps the hover treatment (fill, bar).
- **Entrance:** groups rise 8px and fade in, staggered about 38ms per item,
  once per page load. Cap the stagger at about 12 items.
- **Reduced motion:** all of it off under `prefers-reduced-motion: reduce`.

## Carousels (rows of tiles that scroll sideways)

A row of tiles that holds more than fits must say so in the row itself. Small
arrows in the row's header are easy to miss.

- **Show only when needed.** A row that fits shows no carousel furniture at all.
- **Peek:** size the tiles so about a third of the next one shows at the edge.
- **Edge dim, not erase:** mask the edge with more content to about 60% over
  ~48px. A fade to transparent hides the peeking tile, which is the cue.
- **Arrows on the row's edges:** large (about 48px) round buttons centred
  vertically over the tiles, only toward the side with more. Give them the
  primary accent when they sit over imagery; a neutral glass button disappears
  into the art. Hide them on touch screens (`pointer: coarse`), which swipe.
- **Page segments** under the row (the current one longer and accent), clickable.
- **Mouse drag** scrolls the row. The click that ends a drag must not open the
  tile under the pointer: stamp the time the drag ended and ignore clicks
  within ~300ms. A one-shot "eat the next click" listener can stay armed and
  swallow the user's next real click.
- **One init, callable again.** Re-measure (peek, arrows, segments) when the
  row moves to another column, changes width, or was set up while hidden;
  don't add listeners a second time.
- **Two-row slides** ("two on top, two below") in a column-flow grid: place each
  tile explicitly (`grid-area: row / column`). Reordering the list can't leave a
  hole under a top tile, so a short last slide scrambles.

## The primary action on a long form or setup screen

A full-width bar floating at the bottom, in the same tone as the panels, reads
as one more panel and gets missed. In games the start action is either a large
accent button anchored to a corner of the screen (not inside a panel), or the
last item of a summary of the choices (mode, map, rules: each with its value),
kept in view beside the settings. When the summary can't stay in view (narrow
screens), fall back to the anchored button.

## Checklist

| Check | Pass | Red flag |
| :--- | :--- | :--- |
| Icons on text | Icons only on icon-only buttons, the phone tab bar and status glyphs, per the genre's references | A leading icon on every menu item and text button |
| Separators | Facts separated by layout (gap, chips, glyphs) | `a · b · c` meta lines, ▲/▼ trend glyphs |
| Depth | Surfaces layered: highlight, shadow, frost over a backdrop (`depth-and-layering.md`) | One flat fill with a hairline border on everything |
| Motion fit | Hover and press feel native to the medium | Rows sliding, cards floating up, 400ms easing in a menu |
| Carousels | Peek, edge arrows toward more content, page segments; nothing when the row fits | Arrows in the header only, a fade to transparent, furniture on rows that fit |
| Primary action | Accent button anchored to a corner, or the end of a summary kept in view | A full-width floating bar in the panels' tone |
