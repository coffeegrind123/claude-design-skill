# Create a design system

**When to use:** the user asks for a design system, UI kit, brand kit or
token set for a company or product, usually from a codebase, a GitHub repo,
brand guidelines, decks or exported design files.

A design system here is a folder other design sessions (and later
implementation work) can build against: real brand assets, low-level
foundations (type, colour, spacing, radii, shadows, borders), reusable UI
primitives, and full-screen UI kits that recreate the actual product. Its
spine is a `DESIGN.md` in the google-labs-code format
(`references/design-md/spec.md`), so any agent or tool that reads that format
can use it. For finished examples of the folder shape, see
`references/design-systems/` (`_INDEX.md` lists them; `stripe/` and
`linear-app/` are good complete ones).

## Where it lives

When the system belongs to the project you're working in, its `DESIGN.md`
goes at the **project root**: that's where later sessions look for it
(`references/authoring/design-memory.md`). Put the rest of the folder
under `design-system/` and point to it from DESIGN.md prose with external
references (`@design-system/components/forms/button.html`);
`scripts/design-drift.mjs` (in this skill's folder) checks them for broken
links, since the published design.md CLI doesn't yet. Log the system's
creation under DESIGN.md's `## Decisions`, and offer the `CLAUDE.md`
pointer line (design-memory §7). A system made for another company or
project keeps the standalone `<brand>-design-system/` folder below.

## Folder layout

Use this unless the source codebase or brand has its own convention:

```
<brand>-design-system/
  DESIGN.md          # tokens (YAML) + rationale; the format spec's sections
  readme.md          # context, sources, content + visual foundations, iconography, index
  SKILL.md           # makes the folder usable as a Claude Code skill (see end)
  styles.css         # entry stylesheet: @import lines only, never rules
  tokens/            # colors.css, typography.css, spacing.css, fonts.css ...
  components/<group>/  # reusable primitives (forms/, feedback/, navigation/ ...)
  ui_kits/<product>/   # click-through recreations of real product screens
  guidelines/        # small foundation specimen pages
  slides/            # only if a slide template was provided
  assets/            # logos, icons, illustrations, imagery, fonts
  preview/index.html # one page that shows every specimen and component card
```

Conventions that matter:

- **`styles.css` is the single entry point.** Consumers link only it. It
  holds nothing but `@import` lines that reach every token file and every
  `@font-face` file. Anything in that import closure ships; anything outside
  it does not.
- **Tokens are CSS custom properties on `:root`** (or one theme selector
  such as `[data-theme="dark"]`). Write both raw values (`--gray-900`,
  `--font-display`) and semantic aliases that point at them
  (`--text-primary`, `--surface-raised`). The same values go into
  `DESIGN.md`'s YAML so the two never drift; when they differ, fix one.
- **Fonts:** copy the real webfont files into `assets/fonts/` and declare
  them with `@font-face` in a token file (`tokens/fonts.css`).

## Before you start: confirm access

List every source the user gave (local paths, GitHub URLs, decks, image
exports, guideline PDFs) and check you can actually read each one:

- Local folders and files: the normal file tools.
- GitHub: `gh api repos/OWNER/REPO/git/trees/REF?recursive=1 --jq '.tree[].path'`
  to see what exists (filter with `grep` for `\.(css|scss)$`, `Button\.tsx$`,
  etc.), `gh api repos/OWNER/REPO/contents/PATH?ref=REF --jq .content | base64 -d`
  to read a file, or `gh repo clone OWNER/REPO <scratch dir> -- --depth 1`
  when you will read a lot. Parse pasted URLs as
  `github.com/OWNER/REPO/(tree|blob)/REF/PATH`; for a bare repo URL use the
  default branch (`gh repo view OWNER/REPO --json defaultBranchRef`).
  A 404 on a repo the user expects to reach usually means `gh` lacks access:
  say so and ask.
- Figma or other design-tool links can't be opened here. Ask for exported
  frames (PNG/SVG), the exported variables/styles, or the codebase that
  implements them.

**If a source the user named is unreachable, stop and ask before building
anything.** Don't produce a design system from part of the material. The same
holds mid-run: if reads start failing, stop and report exactly what you did
and didn't read. Never fill gaps with guessed component names, structures or
values.

Write down where you built from: in `readme.md`, list every source with its
full link or path, and for repos the branch and the commit you read
(`git rev-parse HEAD` in the clone, or
`gh api repos/OWNER/REPO/commits/REF --jq .sha`). Note which screens came
from which source files. A later refresh can then diff from that commit
(`gh api repos/OWNER/REPO/compare/OLD...REF --jq '.files[].filename'`) and
rebuild only what changed.

## Workflow

Put each step on the todo list (`TodoWrite`) and work through it without
stopping unless a source becomes unreachable.

1. **Explore.** Read every source to learn the company, its products and
   surfaces (app, marketing site, docs, mobile ...). Find real product copy,
   the core screens, and any existing token or theme definitions.
2. **Start `readme.md`** with that context and the source list above. Don't
   assume the reader can open the sources; record them anyway.
3. **Decks.** If slide decks were provided, extract their text and images
   (`python-pptx` via `Bash` for `.pptx`; render PDFs to PNG) and write the
   useful parts to disk.
4. **Tokens.** From the code or exports, write `tokens/*.css` (raw values
   plus semantic aliases), copy fonts in and write the `@font-face` rules,
   then write `styles.css` as `@import` lines only.
5. **`DESIGN.md`.** Write the same tokens as YAML front matter (or
   interleaved `yaml` blocks) and the format's prose sections in the spec's
   order: Overview, Colors, Typography, Layout, Elevation & Depth, Shapes,
   Motion, Voice & Content, Components, Do's and Don'ts. Then run
   `npx @google/design.md lint DESIGN.md` (`references/design-md/cli.md`)
   and fix every `broken-ref` error and every contrast warning that applies
   to real text pairings. Re-run lint whenever tokens change.
6. **Content fundamentals** (section in `readme.md`): how copy is written.
   Voice and tone, casing (title vs sentence), first or second person, how
   buttons and errors are phrased, whether emoji appear, the overall feel.
   Quote real examples from the source.
7. **Visual foundations** (section in `readme.md`). Answer all of these,
   from evidence: palette and how it is used; type families and scale;
   spacing rhythm; backgrounds (photography, full-bleed, illustration,
   patterns, textures, gradients); motion (easing curves, fades, springs,
   or none); hover treatment (opacity, darken, lighten); press treatment
   (colour shift, scale-down); borders; shadow system (inner/outer, levels);
   overlays on imagery (protection gradients vs solid capsules); fixed or
   sticky elements and other layout rules; where transparency and blur are
   used; the colour cast of imagery (warm, cool, mono, grain); corner radii;
   what a card looks like (shadow, radius, border). Add anything else the
   brand does consistently.
8. **Missing fonts.** If the real font files aren't available, use the
   closest Google Fonts match, tell the user which substitution you made,
   and ask for the real files.
9. **Specimen pages** in `guidelines/`, built as you go. Many small pages
   beat a few dense ones: aim for roughly 700 px wide and about 150 px tall
   (400 px at most), one sub-concept each. Separate primary, neutral and
   semantic colours; display, body and mono type; spacing tokens and spacing
   in use; radii; shadows; and so on. A normal foundation set is 12–20 or
   more. No titles or chrome inside them, only the swatches or specimens.
   Each links `styles.css` by relative path so it shows the real tokens.
10. **Assets and iconography.** Copy logos, icons, background images, one or
    two generic full-bleed images and every generic illustration you find
    into `assets/`. Copy files programmatically; don't open SVGs to read
    them (it wastes context), just copy and reference them. Then add an
    **Iconography** section to `readme.md`: which icon set or font, SVG vs
    PNG vs sprite, stroke weight and fill style, whether emoji or Unicode
    glyphs stand in as icons. For icons, prefer in order: the codebase's own
    icon files; the same set from a CDN (Lucide, Heroicons ...); the nearest
    CDN set with matching stroke and fill, flagged as a substitution.
11. **Components** (section below).
12. **UI kits**, one todo item per product or surface (section below).
    Render and check each visually.
13. **Slides**, only if a slide template was provided: one HTML file per
    slide type (title, comparison, big quote ...) in `slides/`, copying the
    provided deck's style and using the real assets. Don't invent slides
    when no template was given. See `references/authoring/slide-decks.md`.
14. **`preview/index.html`:** one page that shows every specimen, component
    card, UI kit and slide (iframes or links, grouped as Type, Colors,
    Spacing, Brand, Components, then one group per product). Render it to
    PNG (`references/craft/headless-rendering.md`) and look at it.
15. **Index** in `readme.md`: a manifest of the folder, the component list,
    the UI kits.
16. **`SKILL.md`** (end of this file).
17. **Finish** without a recap of what you made. State the caveats (what
    you couldn't do, what you're unsure of, every substitution), and end
    with a clear, bold request for the user's corrections so the next pass
    can get it exactly right.

## The logo rule

If the sources contain no logo, don't make one. Wherever a mark
would appear, set the brand name as plain text, and record the gap in
`readme.md`. Never draw,
rebuild or approximate a real company's logo from memory, even when the
brand seems obvious from fonts or sample content, and never attach a company
identity the user didn't supply. Don't draw your own icons or illustrations
or generate images either; copy what exists.

## Components

These are the brand's reusable primitives.

- **The source's inventory is the list.** When a component library exists
  (in the codebase, or in exported design files), build exactly the
  families it defines. Don't add the usual extras (Toast, Avatar, Tabs ...)
  because design systems tend to have them; an invented component is one
  people will trust and designers won't recognise. If you truly need an
  addition (say, an Icon wrapper), record it in `readme.md` in an
  "Intentional additions" list, with one line saying why.
- **When nothing in the sources defines components** (guidelines-only or
  from-scratch work) author a standard set sized to the brand: Button and
  IconButton; Input, Select, Checkbox, Radio and Switch; Card, Badge and
  Tag; Tabs; Dialog, Toast and Tooltip.
- **Enumerate first.** Write the full inventory into the todo list before
  building, then build all of it. No stopping at a "core subset". If you
  can't finish, say exactly which families remain and ask whether to go on.
- Group by concern (`forms/`, `feedback/`, `navigation/`; a single `core/`
  is fine when small).
- **One component per file**, `<Name>.jsx`, PascalCase, a plain function
  using React only and styling only through the CSS custom properties: no
  CSS-in-JS, no npm packages. There is no bundler here, so end each file
  with `Object.assign(window, { Name })` so other Babel scripts can use it
  (the `window` re-export rule in SKILL.md's Gotchas;
  `references/authoring/react-babel.md` has the pinned script tags).
- Beside it, `<Name>.d.ts` with the props interface (the contract an
  implementer will port), and `<Name>.prompt.md`: one sentence on what it
  is and when to use it, a short JSX usage example, then notable variants
  and props.
- **One card page per directory** (e.g. `buttons.card.html`): links
  `styles.css`, loads React + Babel, loads each `.jsx` in the directory with
  `<script type="text/babel" src>`, and renders the states densely:
  variants, sizes, disabled, with icon, loading, error. Scannable, not a
  single default instance. Check it renders from disk with no console
  errors.

## UI kits

High-fidelity, clickable recreations of whole product surfaces: screens,
not primitives. Functionality can be faked; visuals must match exactly.

- Work out the core products (one or several: app, marketing site, docs,
  mobile). For each, plan three steps: study its code and screens; build 3–5
  core screens with working click-through; then compare against the source
  and refine once or twice.
- Each kit is `ui_kits/<product>/` with `README.md`, `index.html` and small,
  well-factored JSX files for its parts (sidebar, composer, file panel,
  hero, header, footer, article, player, settings, login ...).
- Kits compose the primitives above; never re-implement Button inside a kit.
- `index.html` should look like a typical view of the product and be
  interactive: a chat product lets you sign in, start a chat and send a
  (fake) message.
- Copy the look, not the implementation: simple, mostly cosmetic versions of
  the real components.
- Cover every component family the source has. Repeated content may be
  shortened (three rows standing for thirty), but no family is skipped.
- **Recreate, don't redesign.** If a screen or state isn't in the source,
  leave it out, or leave a clearly labelled blank.

## Fidelity rules

- **Code beats screenshots.** Screenshots lose most of the detail; use them
  for overall direction and take values from code (or exported variables)
  whenever possible. Rebuild from screenshots alone only when nothing else
  exists, and say so.
- **The source wins over convention.** When its values differ from the
  library it resembles (shadcn, MUI ...), keep the source's. Copy exact
  paddings, radii, font sizes, line-heights and letter-spacing as measured;
  don't round them onto a spacing grid or a framework's defaults. 5px stays 5px.
- **Don't shortcut iconography** in kits and slides: copy the real assets,
  no hand-drawn SVG approximations or emoji stand-ins.
- Unless the source clearly has them, avoid: blue-to-purple gradients,
  emoji cards, and rounded cards whose only accent is a coloured left
  border.

## SKILL.md for the folder

Finish by writing a `SKILL.md` at the folder root so the user can drop the
folder into `~/.claude/skills/` (or a project's `.claude/skills/`) and use it
directly. Write it fresh, along these lines:

```markdown
---
name: <brand>-design
description: Branded interfaces and assets for <Brand>, for production code or quick prototypes and mocks. Holds the brand's DESIGN.md, tokens, fonts, assets, components and UI kits.
---

Start with readme.md and DESIGN.md, then look through the rest of this folder.

For visual artifacts (mocks, slides, throwaway prototypes): copy the assets
you need and build static HTML that links styles.css.
For production code: use the tokens, components and rules here as the
reference for the brand.

If invoked with no task, ask what the user wants to make, ask a few
clarifying questions, then work as an expert designer producing HTML
artifacts or production code as the need requires.
```

Give the user the folder's absolute path. If they want to share it, zip it
with `Bash` (`cd <parent> && zip -r <brand>-design-system.zip <folder>`) and
give that path too.
