# Preview contract — show the demo, freeze it, build to it

The failure this prevents: you build an interactive demo or direction
preview, the user likes it, and the final artifact comes out different
(other spacing, a different hero, interactions missing, the chosen tweak
values lost). Or the demo was written to disk and never shown, so the user
approved nothing. Once a preview is approved it is the spec. The final
extends it; it does not reinterpret it.

## When a preview is required

Make one before the full build for:

- hi-fi work with no existing design system to match exactly,
- landing / marketing / portfolio pages,
- multi-screen prototypes, decks over ~5 slides, and variant sets,
- any request for "options", "directions", "variants" or live tweaks.

Skip it for a one-shot small mock, or when the user said "just build it".
Say you are skipping it.

A preview is a real HTML file in the project
(`<Name> preview.html`, or `<Name> directions.html` for 2–3 options side
by side). It covers the hero / first screen, one representative content
section, the type scale, the palette, and every interaction the final will
have (hover, press, open/close, tab switch, animation), working, not
described.

## 1. Show it, every time

A preview the user never saw is not approved. For every preview:

1. Give the absolute path, so the user can open it.
2. Render it to PNG (`references/craft/headless-rendering.md`; 1440 wide
   for web, the real canvas for fixed-size work, plus 390 wide when the
   final is responsive) and `Read` the PNG so it appears in the
   conversation. For 2–3 directions, render each.
3. List its interactions in one line each, so the user knows what to try.
4. Ask with `AskUserQuestion`: approve, pick a direction, or what to
   change. Don't start the full build until there is an answer.

If you cannot render (no Chrome), say so plainly, give the path, and ask
the user to open it and answer. Don't describe it as if you had seen it.

Revisions to the preview go through the same loop: new file (`v2`),
render, `Read`, ask.

## 2. Freeze it

On approval, write `<Name> contract.md` next to the preview. Every value
is copied from the preview's code, not paraphrased:

- **Source** — the approved preview's file name (and version).
- **Tokens** — not here: they go into the project's `DESIGN.md`
  (`design-memory.md` §3), which outlives this file. Copy every CSS
  custom property with its exact value (colours, font families and
  weights, the type scale, spacing, radii, shadows, durations and
  easings) into its front matter. If the preview had a tweaks panel, the
  values the user settled on (read its `localStorage` or ask) are the
  values that go in. The contract names the DESIGN.md version it used
  (the date of the latest Decisions entry).
- **Layout** — per section: grid / columns, alignment, max widths,
  breakpoints, what sits where.
- **Components** — each one in the preview with its states (default,
  hover, active, focus, disabled, open).
- **Interactions** — each one that works in the preview, with trigger and
  result. The final must keep all of them.
- **Copy** — headings and labels the user approved, verbatim.
- **Open** — what the preview did not cover and how the final will treat
  it (same tokens and component patterns; anything new in kind gets
  asked about).

## 3. Build from its code

- Start the final from the preview file: copy its `<style>` (tokens,
  base, components) and scripts in, then add the remaining screens and
  sections. Do not re-type the CSS from memory: drift comes from
  rewriting.
- New sections reuse the contract's tokens and existing components. A new
  colour, font, radius or component kind is a contract change: ask first.
- Keep the class names and structure of carried-over parts, so the
  comparison below is meaningful.
- The user's later requests that change the look update the contract too
  (note the change and the date), so the contract always matches what was
  agreed.

## 4. Check adherence before handing over

1. Render the preview and the final at the same viewport sizes and `Read`
   both, section by section for the parts the preview covered.
2. Check token drift: `scripts/design-drift.mjs --design DESIGN.md <final>`
   (`design-memory.md` §5). Any colour or font outside the system is a
   bug unless DESIGN.md records the change.
3. Exercise every interaction listed in the contract in the final (the
   browser MCP tools or a headless script); each must still work.
4. Report the result in the end-of-turn summary: "matches the approved
   preview" or the specific deviations and why. Never claim a match you
   did not render.
