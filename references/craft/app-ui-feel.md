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
* **The Fix:** The signed number in the status colour (`+181`, `−38` with a real minus sign): plain coloured text inside grids, rows and over art; a tinted chip only on a standalone KPI tile, with a small sparkline of the period where the data exists. A static figure gets neither.

### 3. Icons on Every Button
* **The Smell:** Every menu item, text button and list row carries a leading icon: a trophy before "Competitive", a gear before "Settings", a bag before "Shop".
* **Why it happens:** Icons look like effort. Each one is defensible alone; together they become noise and repeat the label.
* **The Fix:** Check the genre's convention before adding icons (for games, pull a spread of real menus with the Game UI Database skill). Most product and game menus put icons only on icon-only utility buttons (with an accessible label), on a phone's bottom tab bar (icon over label), and as status glyphs in data. Text buttons and menu rows stay text. Use one real icon set (Phosphor, Lucide, Heroicons), never hand-drawn SVG icons.

### 4. Web Hover Physics in an App or Game Menu
* **The Smell:** Rows that slide sideways on hover, cards that float up 4px, buttons that bounce, everything at 300–500ms ease-out.
* **Why it happens:** These are web landing-page defaults.
* **The Fix:** Match the medium. Game and app menus snap: 120–160ms state changes, a highlight fill that sweeps in from the edge, an accent bar that grows, art zooming inside a fixed frame, a press that compresses (`scale(.985)`). Text and frames stay where they are. See "Menu motion" below.
* **Item renders never move.** A product picture (a weapon skin, a character, a hat, a sticker) must not scale, tilt or nudge on hover: users read it as jitter. Tint the card's border instead. Scene art behind text (a map, a level, a backdrop) may zoom slowly inside its frame; the item on a store or locker card may not.

### 5. Flat Fills Everywhere
* **The Smell:** Every surface is one solid colour with a 1px border, the primary button is a flat rectangle, the background is one colour. Users say it "feels flat" or "cheap".
* **The Fix:** The layering recipe in `depth-and-layering.md`: backdrop, frost, top highlights, two-part shadows, a lit primary button, recessed wells, grain.

### 6. Pills for Every Status
* **The Smell:** Every state wears a rounded chip: WON / LOST, SAVED, DONE, THIS DEVICE, PICKED FOR YOU, and a profile's badges as a wrap of coloured pills.
* **Why it happens:** A chip is the default web way to mark state. Game UIs almost never use it: across 24 games' profile and career screens, badges were pills in none.
* **The Fix:** Status words are coloured text (`ok`, `bad`, accent). Achievements and badges are art in a grid or a few chosen ones on the profile card; without art they are text (the name, the tier word in its colour, what earned it). Keep chips for filters.

### 7. Stock Glyphs Standing In for Art
* **The Smell:** Medals made of an icon-font glyph in a coloured disc, a device row with a laptop glyph, a mission row with a target glyph.
* **Why it happens:** No real art exists, so an icon fills the slot. Users read it as clip art.
* **The Fix:** Use the product's real art (renders, map pictures, weapon sprites) or none: a strong text treatment beats a generic glyph.

### 8. A Box Around Every Number
* **The Smell:** Eight stat tiles, each with its own border and background, inside a panel that already has a border.
* **The Fix:** One open grid inside the panel: eyebrow label, the number, a caption, hairlines between cells (9 of 11 career screens surveyed). Boxed KPI tiles only stand alone.

### 9. A Coloured Strip Marking the Selected Item
* **The Smell:** The selected row of a side list (or a card) marked by a 3px accent bar on its left edge.
* **Why it happens:** A stock "active" pattern; reviewers flag it as machine-made.
* **The Fix:** A raised fill (a step lighter surface with a top highlight) and accent-coloured text.

## Counts and labels on art

- Live counts on a picture tile (players, servers, maps) sit in one corner, the
  same corner on every tile, with their top edges on one line across
  neighbouring tiles. Number over a small label; a change as coloured text.
- Make them readable with a dark shade falling from that corner (a radial
  gradient behind the text) and a stronger text shadow, not with a pill. A
  frosted panel is the alternative when the art is busy.

## Notices and toasts

- An operator announcement is a strip docked under the app's top bar, sticky
  with it, until the person closes it; several page with "1 of n". Not a corner
  card that covers content.
- Transient toasts hang centred from the bottom of the bar (or of the strip),
  flat top, rounded bottom, a short drop. Expose the strip's height as a CSS
  variable so toasts and sticky side panels sit under it, and keep it current
  with a `ResizeObserver`: a height read at first paint is wrong once web fonts
  load.

## Profile and career pages (games)

From 140 Game UI Database screens of about 30 games (career, profile card, match
history, challenges, account):
- **Name block**: the player's name beside an avatar at about 1.7 x body size, in
  the player's own capitals, with one line under it (a title or level progress).
  The name is not the page's display title.
- **Level**: a number in a thin ring with a progress arc, or a plain bar with
  this level and the next at its ends and x / y. Emblem art is for competitive
  rank; no filled shapes around a career level.
- **Stats**: split into sections picked from a list at the left (overview,
  weapons, maps, ranked, history); favourites as art tiles first; match history
  as rows with the result word in colour and the map's art at the row's end.
- **Challenges**: one period at a time from a list at the left with its timer;
  a row is title, thin bar, x / y, and the reward as a number in its own block
  at the right end.
- **Account**: a settings list (label and explanation left, control right).
  Sign-out confirms. Redeem-code usually sits beside the store.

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

## Landing and discover pages (a store front, a level browser, a home)

- **Mixed sizes set the order of attention.** Lead with one large tile (2x2 in a
  4-column grid), a wide 2-column tile beside it and singles, then a row of
  smaller singles. Each tile is art plus a small accent label, a display title,
  one line and one fact in a corner. Rows of identical small tiles all the way
  down read as a catalogue dump.
- **Count the accent marks in one screen.** A carousel's arrow, page segments
  and "See all" link, repeated on ten rows, put thirty accent marks in a column
  against the page's one primary button. On pages with many rows: quiet labels
  (panel-heading size, not display size), "See all" in ink, arrows only while
  the row is hovered, no page segments.
- **An item appears once per page.** Rows built from overlapping filters (top
  rated, a tag, newest) repeat the same items; skip what an earlier row already
  showed, except the user's own list (favourites, owned).
- **A few rows, then categories as cards.** After two or three rows, show the
  remaining categories as a grid of art cards with their counts, and let a
  short last row stretch rather than leave a hole.
- **A random pick is a real action** in content browsers ("surprise me",
  "random map"); give it a tile, not a buried button.
- **Name rows after what they hold.** A time word the product doesn't have
  ("this season") reads as a bug; say what the rule is ("new releases").

## Headings and nesting

- **One display heading at the top of a page.** What sits right under it is a
  label or a status line (small caps, a live dot, a count), never a second
  display title: two stacked titles read as a mistake.
- **Never put a card inside a card or panel.** A list of cards sits open on the
  page under a label; a framed card in a framed panel doubles every edge. Rows
  inside a panel are fine.

## Which action is primary

- **Find the page's job first.** If the page exists to start something (host a
  game, create a room), that action is the accent button everywhere on it: the
  hero, the cards, the detail page. The other action (join, browse) is
  secondary.
- **Don't advertise what the whole page already does.** A promo card for the
  page's main action, set beside the one section that does something different
  (the only list of live sessions), repeats the page and squeezes that section.
  Give the different thing the prominence instead.
- **Check the sibling pages.** Before deciding emphasis, look at how the
  product's other pages present their main action and match that grammar.

## The primary action on a long form or setup screen

A full-width bar floating at the bottom, in the same tone as the panels, reads
as one more panel and gets missed. In games the start action is either a large
accent button anchored to a corner of the screen (not inside a panel), or the
last item of a summary of the choices (mode, map, rules: each with its value),
kept in view beside the settings. When the summary can't stay in view (narrow
screens), fall back to the anchored button.

## Selection uses one treatment

- **On/off filters are checkboxes with a label** ("Hide full", "Hide empty"):
  server browsers draw them as a quiet box and text, the accent only in the
  tick. A lit pill for each checked filter is the only accent-coloured
  selection on the page and reads as a row of primary buttons.
- **Look at the job before restyling a kind.** One chip class often does
  several jobs (on/off filters, multi-select tags, single-select tiers, preset
  actions); a checkbox suits only the first. Mark the job (`data-toggle`) and
  style by it.
- **Selected items share one look**: a pressed segment, a pressed chip and a
  picked row use the same raised neutral fill, at the same height as their
  neighbours.

## Alignment beside tabs

- **A side panel next to a tabbed column starts level with the content**, not
  with the tab row: the panel's top edge lines up with the first card under the
  tabs. Anything that lives in the tab row's height on the panel's side (a
  balance, a count) sits in that row, its edge on the page edge.

## Wide rows of data

- **Columns size to their content, not to equal fractions.** A history row
  stretched across a wide panel on `repeat(n, 1fr)` scatters the score, the
  stats and the change hundreds of pixels apart and strands the picture at the
  far end from its name. Cap the row's width, size the columns to content, and
  keep a row's picture next to the text it illustrates (or make it the row's
  background).

## Charts that say how to read them

- **Lead with the takeaway in words**: "Played on 42 of the last 91 days, 55h
  in all", "Most often on Sundays, 21:00 to 22:00". A chart without that
  sentence makes the reader decode it first.
- **Units everywhere**: on each value, or in a legend that names real ranges
  ("under 30 min", "1 to 2 h"). A "Less … More" legend explains nothing.
- **Label the axes and the dates**: weekday and month labels on a calendar,
  hours on a time-of-day axis, a week's date under each column.
- **Time played reads best as bars with the value written on them** (time per
  mode, per day, per hero in game career screens); heatmaps of days or hours
  are rare there and need hovering to read. Mark the largest bar in ink.

## A label marks the exception

- On a grid of cards (a library, a list of downloads), label only what needs
  attention: downloading, failed, partly usable. A label on every card for the
  normal state is noise. Put a top shade behind a label set on a picture.

## Tables give way before the main action

- **A narrow screen drops columns, it does not scroll the main action away.**
  Decide the order columns leave in (tags and year first, then rating), and
  keep the name and the action group to the end.
- **The action group is one right-aligned, no-wrap cluster** (favourite, the
  secondary action, the primary one), so the primary button sits at the same
  x in every row and rows keep one height.
- **A grid column holding a table must be allowed to shrink**:
  `grid-template-columns:minmax(0,1fr)` and `min-width:0` on the children.
  Otherwise the table's natural width widens the column and pushes the
  filters and toolbars above it off screen; check it at tablet widths.

## One look per mechanism

- **One tick** for every checkbox, radio and confirmed mark: one drawn mark on
  one solid fill. A duotone icon inside a filled control draws its 20% second
  layer as a murky shape behind the tick, and an unticked box must be empty.
- **One pager**: Prev, the range ("49–96 of 1,664"), Next, wherever a list
  pages. Numbered page pills in a well, arrow-only pagers and a third style
  elsewhere read as three products.

## Checklist

| Check | Pass | Red flag |
| :--- | :--- | :--- |
| Icons on text | Icons only on icon-only buttons, the phone tab bar and status glyphs, per the genre's references | A leading icon on every menu item and text button |
| Separators | Facts separated by layout (gap, chips, glyphs) | `a · b · c` meta lines, ▲/▼ trend glyphs |
| Depth | Surfaces layered: highlight, shadow, frost over a backdrop (`depth-and-layering.md`) | One flat fill with a hairline border on everything |
| Status | Coloured words; badges as art or text | Pills for every state, glyph medals |
| Numbers | One open grid in a panel | A box around every number |
| Selection | One raised neutral look for every selected item; on/off filters as checkboxes | Accent-filled chips beside grey segments |
| Alignment | A side panel's top on the first card under the tabs | A side panel's top on the tab row |
| Selection | A raised fill | A coloured strip on the selected item's edge |
| Motion fit | Hover and press feel native to the medium | Rows sliding, cards floating up, 400ms easing in a menu |
| Carousels | Peek, edge arrows toward more content, page segments; nothing when the row fits | Arrows in the header only, a fade to transparent, furniture on rows that fit |
| Primary action | Accent button anchored to a corner, or the end of a summary kept in view | A full-width floating bar in the panels' tone |
| Page's job | The page's main action is the accent everywhere on it; the different section gets the space | The secondary action in accent on every card; a promo card for what the page already does |
| Landing pages | One large tile, a wide one, singles; quiet row labels; each item once | Identical rows all the way down, ~30 accent marks per screen, the same item in three rows |
| Nesting | One display heading; cards open under a label | A second display title under the page title; a card inside a panel |
| Item hover | The card's border tints; the item render stays still | Item pictures that scale or tilt on hover |
| Charts | A takeaway sentence, units, labelled axes; bars with values for time | A heatmap with "Less … More" and no dates |
| Card labels | Only exceptions labelled, over a shade | The normal state on every card |
| Narrow tables | Secondary columns drop; the action cluster stays at one x | The primary button scrolled off to the right |
| Repeated mechanisms | One tick, one pager across screens | A drawn tick here, an icon tick there; three pager styles |
