# Live variants: let the user cycle, don't make them describe

**When to use:** whenever the user has to choose a font, palette, imagery
treatment, density or layout direction. This is the default way to present
directions for hi-fi screens. It replaces asking "which font?" or "which colour?"
in chat, and it usually replaces static option cards (`options.md`) for
whole-screen directions.

## Why

Users judge type and colour in context, on the real screen, at real size. Asked
in the abstract, they pick from names they can't picture, or they say "I dislike
the font" and then wait for a round trip. Given a key that swaps the font on the
actual page, they find what they like in seconds and tell you the name. One
real session went like this: the user asked for a key to cycle fonts, then
palettes, then layouts, one request at a time. Build all three from the start.

## Build it

1. **One stylesheet, variant sets as tokens.** Every axis is a set of CSS custom
   properties under `html[data-<axis>="<value>"]`; the first set also sits on
   `:root` as the default. Components read only tokens, never literal colours
   or fonts, so every axis restyles everything.
2. **Axes to offer by default** (3–6 options each, drawn with the random picker
   from `frontend-design.md`, then filtered for taste):
   - `font`: display/body pairings. Include a display treatment per set:
     weight, case, italic, tracking, and a size scale (`--d-scale`) so wide and
     narrow faces compare fairly.
   - `theme`: palettes. Each is a full neutral ramp plus one accent, with the
     same token names. Vary hue and temperature of the neutrals as well as the
     accent; tinted neutrals are often what the user is reacting to.
   - an imagery axis when photos or art sit behind UI: `natural` vs `toned`.
     Default to natural (see `craft/depth-and-layering.md`).
   - optional: `density`, `radius` (the user may want rounder or sharper),
     `depth` (flat vs layered).
3. **Layouts as sibling files.** Two or three genuinely different layouts of
   the same screen (for example a dense list menu, a tile grid, and a
   single-spotlight menu), each its own file sharing the stylesheet. The pages
   axis steps through them while fonts and palette stay fixed.
4. **Wire the keys** with `components/variant-cycle.js` (copy it into the
   project): `F` fonts, `C` colours, `B` imagery, `M` layouts, `?` legend.
   Put a quiet key hint on the page itself (a footer `kbd` row), so the user
   doesn't have to remember.
5. **Same content in every variant.** Real copy and data from the product, so
   the only difference is the axis being compared.

## Show it

- Render a matrix headlessly with URL parameters (`?font=x&theme=y`), one or
  two combinations per layout, plus the width sweep
  (`scripts/render-widths.sh`) for the strongest one. `Read` the sheets into
  the conversation.
- Give the paths and the keys in one line: "F cycles 6 fonts, C 5 palettes, B
  the art treatment, M the 3 layouts."
- Ask only what the keys can't answer (scope, content, constraints). Don't ask
  the user to pick a font from a list of names.
- **"Implement all"** means every option you described goes on the key, the
  ones you didn't recommend included. **"Combine these two"** means a new
  option that takes the best part of each, placed first on the key so it shows
  on load; keep the originals cycling for comparison.
- An axis can live on one screen (a layout choice for one tab). Several axes
  can be open at once; keep a table of them (key, screen, options, default) in
  the handoff so the next session can close them.

## Freeze it

When the user names a choice ("exo 2 italic caps", "carbon and lime", "1b"):

- Move it to the front of its axis (the default) and label it "(chosen)", so
  every file shows it on load. Keep the other options cycling until the whole
  direction is approved; the user may still compare.
- Record it immediately in `DESIGN.md` Decisions, along with what was rejected
  and why. The rejections stop later sessions from offering them again.
- Once the direction is approved, build the remaining screens from a system
  stylesheet with only the chosen tokens. The variant files stay as the record.

## Common feedback, applied before it is given

Build these into the first draft (details in the craft files):

- Depth, not flat fills: layered surfaces, top highlights, two-part shadows, a
  lit primary button, light grain (`craft/depth-and-layering.md`).
- Moderate rounding by default (12–20px surfaces, pill buttons) unless the
  brand is sharp; offer a `radius` axis when unsure.
- No dot separators, no ▲/▼ deltas, no icons on text buttons, real icon set
  only (`craft/app-ui-feel.md`).
- Motion that fits the genre (`craft/app-ui-feel.md`, "Menu motion").
- Every layout checked at 390, 600, 820, 1024 and 1440 before showing
  (`craft/headless-rendering.md`, "Width sweep").
