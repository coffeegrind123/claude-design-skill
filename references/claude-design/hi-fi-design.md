# Hi-fi design

**When to use:** before starting any polished, high-fidelity design (screens, pages, components, product mocks). Read this first; it sets the process the other guides plug into.

## The process

Put these five steps on the `TodoWrite` list and work through them in order:

1. **Ask.** Run an opening round of `AskUserQuestion` (see "Questions" below).
2. **Collect design context.** Find the UI kit, design system, codebase or screenshots the work must sit in. Copy every component you will reuse and read every relevant example before drawing anything.
3. **Write the preview.** Start the design file with your assumptions, the context you found and your reasoning, written the way a junior designer briefs a manager, with placeholders where the designs will go. Show it to the user right away. This file is the preview of `references/authoring/preview-contract.md`: once approved it is frozen into `<Name> contract.md`, and the final grows from the same file.
4. **Build it out.** Fill the placeholders, then show the user again as soon as something real is on screen. Cover the whole surface: every tab, sub-view, dialog and state of the page or area being designed, reachable in the mock (see SKILL.md step 6). End with a short list of suggested next steps.
5. **Verify and iterate.** Render, check, fix (see "Show and verify").

## Design context comes first

Polished work grows out of an existing product, not a blank page. Building a whole product look from nothing is the last resort and produces generic results.

- Look before asking: `ls` and `Grep` the project for tokens, theme files, component folders, logos, fonts and screenshots. Check `references/design-systems/` for a matching system.
- If nothing turns up, ask for it: a path to their codebase, a GitHub repo (`gh`), screenshots of the current UI, or another project to match. Design-tool files cannot be opened here; ask for PNG/SVG exports instead.
- Some products span more than one system (marketing site plus app, say). Collect all of them.
- Reuse real assets: copy icons, fonts, images and stylesheets the product already ships rather than redrawing them.
- For frames and scaffolding, `cp` from the skill's `components/` folder (`cp <skill>/components/<file> <project>/`; index in `components/README.md`): `device-frames.js` (`<ios-frame>`, `<android-frame>`, `<macos-window>`, `<browser-window>`), `deck-stage.js`, `image-slot.js`, `tweaks-panel.js`. All are plain JavaScript loaded with an ordinary `<script src>`, so they work from `file://`, with or without React.

## The preview is the contract

Step 3 is not a throwaway sketch. It is a real HTML file covering the first screen, one representative section, the type scale, the palette and every interaction the final will have, plus the assumptions written above the placeholders. Follow `references/authoring/preview-contract.md` for when it is required, how to show it, how to freeze it on approval and how to check the final against it. Do not duplicate those rules here; apply them.

## Questions

Asking good questions up front saves whole rebuilds. Use `AskUserQuestion` (up to 4 questions per call, 2–4 options each; spread a full round over 1–3 calls). Cover:

- **Starting point:** which design system, UI kit or codebase this belongs to. If the ask is software and no code is connected, always offer a "point me at your codebase" question; skipping it just means building from scratch.
- **Variations:** whether they want options, along which axes (layout, visuals, interaction, copy), and how divergent.
- **Priorities:** how much flows, copy and visuals each matter.
- **At least four questions specific to the problem** (audience, key action, density, platform, content they already have).

Skip the round for small follow-ups or when the brief already answers everything. Never ask again for what chat already settled. When the question is a reaction ("which nav feels right?"), build the candidates first, render them, then ask.

## Variations

- Aim for three or more options across several dimensions, not three near-copies.
- Mix options that follow the existing patterns faithfully with ones that try new layouts, metaphors, interactions or visual treatments.
- Vary the toolkit: some options lean on colour or advanced CSS, some on iconography, some on neither.
- Order them from conservative to adventurous.
- Remix the brand's visual DNA: scale, fills, texture, rhythm, layering, type treatment.
- The goal is a set of separable ideas the user can combine, not one perfect answer.
- HTML, CSS, SVG and JS can do far more than most users expect. Use that.

**Presenting several options**, pick one form:

- **Live variants on the real screen** (`live-variants.md`, `components/variant-cycle.js`), the default for font, palette, imagery and layout directions: keys cycle each axis, one key steps through layout files.

- **A single responsive prototype at full size, with a tweaks panel** that switches between variants, when the ask is prototype-like, the options are few, or each is a whole screen. See `references/claude-design/make-tweakable.md`.
- **An options page** of anchored option cards, when the ask is design-exploration, the options are many, or each is a fragment. See `references/claude-design/options.md`.

When the user asks for more variations later, add them to the existing file (new screens, a switcher, or a new turn on the options page) rather than scattering new files.

## Placeholders beat bad attempts

When an icon, image, logo or component is missing, draw a clear placeholder (a labelled box, or `<image-slot>` from `components/image-slot.js`, which lets the user drop the real image in and keeps it across reloads in that browser; the file itself doesn't change, so for the deliverable copy the image into the project and set it as `src`, with `locked`) and ask for the real material. A weak imitation looks worse than an honest gap. You cannot generate images; say so if the user seems to expect it, and call any SVG you draw a sketch or diagram.

## Craft rules

- Text the user supplies goes in verbatim. Format it; do not rewrite it unless asked.
- Your own copy: plain, clear and factual. No "this, not that" constructions, piles of em dashes, clipped punchy fragments, stacked emphasis words or talk about why something matters. Plan the story arc first. Present the facts given; do not editorialise.
- Default to whitespace and restraint. Add only what was asked for.
- Unclear feedback gets a clarifying question or a small targeted edit, never a sweeping redesign.
- Fresh sessions converge on the same choices. Use `Bash` (`python3 -c 'import random; ...'`) to draw two or three decisions at random from small hand-picked sets (say five fonts and five accent colours) and design around what comes up.
- Avoid the usual slop: loud gradient backgrounds, emoji outside a brand that uses them, rounded cards with a coloured left border, overused fonts (Inter, Roboto, Arial, Fraunces). Full list: `references/craft/anti-ai-slop.md`.
- Fluid unless the format is fixed: device mocks, decks, print and export-sized assets keep pixel sizes; everything else must reflow down to well under 1000px (`max-width`, `minmax(0,1fr)`, no fixed heights on text boxes).
- Lay out groups of siblings with flex or grid and `gap`, not inline flow and margins. `text-wrap: pretty` and CSS grid are your friends.
- Several instructions in one message: put each on the todo list.
- Once a reasonable plan exists, carry it out; near-equal alternatives are not worth a second debate.

## Show and verify

The user sees nothing you only read or wrote. Each time you present work:

1. Give the absolute path.
2. Render it to PNG with headless Chrome (`references/craft/headless-rendering.md`; 1440 wide for web, plus 390 wide when responsive, the real canvas for fixed-size work) and `Read` the PNG so it appears in the conversation. Capture console errors (`--enable-logging=stderr --v=0`) and fix them first; the user must never open a page that crashes.
3. For anything beyond a trivial edit, launch a `Task` subagent to review the file against `references/craft/` (slop, typography, colour, accessibility, state coverage) and, when a contract exists, against `<Name> contract.md`. Fix what it reports.
4. Say what is still open. Do not call the work finished until the review is clean.

If Chrome is unavailable, say so, give the path, and ask the user to open it. Never describe a render you did not see.
