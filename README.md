# claude-design — a design skill for Claude Code

`claude-design` turns Claude Code into a designer that works with you as
its manager. Give it a brief and it produces polished visual work as
self-contained HTML in your project: hi-fi screens, interactive
prototypes, wireframes, slide decks, documents, fliers, HTML emails,
animations and video, 3D objects, maps and game UIs. It asks before it
builds, shows you an early draft, keeps what you approve, and remembers
your design system between sessions.

## Install

The repo root is the skill, so clone it straight into your skills folder:

```bash
mkdir -p ~/.claude/skills
git clone --depth 1 https://github.com/coffeegrind123/claude-design-skill.git ~/.claude/skills/claude-design
```

Restart Claude Code; the skill shows up in `/skills`. Update with
`git -C ~/.claude/skills/claude-design pull`.

**Optional tools** the skill uses when present: Google Chrome (renders and
checks designs, prints PDFs, captures video frames), Node 18+ (scripts
and the DESIGN.md CLI through `npx`), `python-pptx` (PowerPoint export),
`ffmpeg` (video), and the `browser` MCP server with `Xvfb` (game-UI
reference search).

## Use

Describe what you want; the skill triggers on design briefs:

```
design an iOS signup flow for a bikesharing app, blue + orange palette
build a 12-slide pitch deck for our seed round, editorial-serif theme
wireframe an admin dashboard, sidebar + dense layout
make this landing page tweakable — accent color, type scale, density
turn this report into a printable two-page PDF
mock a sci-fi RPG inventory HUD — pull references from gameuidatabase first
```

What it does:

0. **Loads your design memory.** If the project has `DESIGN.md` and
   `PRODUCT.md`, it reads them first and doesn't re-ask what they answer.
1. **Asks** a focused round of questions: starting point (codebase,
   design system, screenshots), aesthetic when nothing is given,
   variations, priorities.
2. **Gathers context** from your code, design system or screenshots.
3. **Reads the guide** for the kind of work (deck, doc, prototype, …).
4. **Shows an early draft** with its assumptions and placeholders,
   rendered into the conversation. Once you approve, the direction is
   frozen and the design system is written to `DESIGN.md` / `PRODUCT.md`.
5. **Builds** into that same file (`Landing Page.html`,
   `Pitch Deck v2.html`), presenting alternatives as labelled rounds
   (`1a`, `1b`, `2a`…) you can point at.
6. **Verifies**: console errors, a rendered check, the LLM UI Smells audit,
   a drift check against `DESIGN.md`, and an independent review on
   non-trivial work.
7. **Hands over** the file path and what changed in the design memory.

Designs are plain HTML files that open from disk. Exports run locally:
PowerPoint (editable or pixel-exact), PDF, a single offline HTML file
(ES modules and import maps included), MP4 video from animations, and
GLB/OBJ from 3D scenes.

## Design memory

The work doesn't end with the file. The system behind it lives in your
project, so the next session builds on it instead of starting over:

- **`DESIGN.md`** in [Google's DESIGN.md format][dmd]: tokens (colours,
  type, spacing, radii, components) plus the reasoning behind them, a
  dated **Decisions** log (what you chose, what you rejected, and why) and
  an **Artifacts** index of the designs built and which file holds the
  reference version of each component. Linted with `npx @google/design.md`.
- **`PRODUCT.md`**: who it's for, the job, platform, constraints, voice,
  assets.
- **`scripts/design-drift.mjs`** lists every colour, font, radius and
  type size in a design that isn't in the system, plus broken links
  inside `DESIGN.md`:

  ```bash
  node ~/.claude/skills/claude-design/scripts/design-drift.mjs --design DESIGN.md "designs/Landing Page.html"
  ```

- **`scripts/consistency-sweep.mjs`** loads every screen in headless
  Chrome and lists the small things that should match but don't: one
  part styled differently across screens, near-duplicate sizes, `em`
  sizes, corners that don't nest, inset vs edge-to-edge art, pill vs
  plain labels on art. The procedure is
  `references/craft/consistency-sweep.md`:

  ```bash
  node ~/.claude/skills/claude-design/scripts/consistency-sweep.mjs "Home.html" "Browse.html?tab=saved"
  ```

- The first time it creates `DESIGN.md`, the skill offers to add one line
  to your project's `CLAUDE.md` so sessions without the skill loaded also
  read the files.

The same files work with other tools that read DESIGN.md.

## What's inside

| Path | Contents |
|---|---|
| `SKILL.md` | the workflow, rules and design direction |
| `references/claude-design/` | 22 workflow guides: hi-fi design, live variants, options, wireframe, frontend design, interactive prototype, make tweakable, Claude API in prototypes, deck, doc, flier, HTML email, animated video, 3D object, maps, web research, create design system, PPTX (editable / screenshots), PDF, standalone HTML, handoff |
| `components/` | original web components, plain JS, no build step, work from `file://`: `<ios-frame>` / `<android-frame>` / `<macos-window>` / `<browser-window>`, `<deck-stage>`, `<doc-page>`, `<tweaks-panel>`, `<image-slot>`, `timeline.js`, `<three-d-stage>`, `variant-cycle.js`. Index: `components/README.md` |
| `references/authoring/` | design memory, preview contract, decks, animation, tweaks, React + Babel, calling Claude from a page, tool mapping |
| `references/README.md` | the router: brief → guide, recipe, template and craft docs |
| `scripts/` | `design-drift.mjs`, `consistency-sweep.mjs`, `render-widths.sh`, `vendor.ts` (library refresh) |

**The library** (`references/`, about 3,600 files, mirroring each
upstream's own layout so relative links resolve):

- **143 workflow skills** (`references/skills/<name>/`, with their scripts
  and assets): 139 from [nexu-io/open-design][od] (`frontend-design`,
  `login-flow`, `data-report`, `poster-hero`, `brand-guidelines`, the
  `deck-*`, `gsap-*` and `frame-*` families, `remotion`, `threejs`,
  `shader-dev`, `d3-visualization`, `shadcn-ui`, `motion-design`,
  `ui-animation`, `web-clone`, …; paid-API media skills excluded), plus
  tasteskill 2.5 from [Leonxlnx/taste-skill][taste],
  [impeccable][imp] (critique, audit, polish) and two local recipes.
- **115 design templates** (`references/design-templates/`), each with a
  recipe and usually a finished `example.html`: dashboards, pricing,
  waitlist and SaaS landings, mobile apps, wireframes, kanban, invoices,
  reports, 53 deck templates, and the html-ppt deck library (36 themes,
  31 layouts).
- **28 design systems** (`references/design-systems/`) with `DESIGN.md`
  and drop-in `tokens.css`, `tailwind-v4.css` and `design-tokens.json`:
  apple, stripe, figma, vercel, notion, linear-app, github, openai,
  framer, raycast, supabase, airbnb, shopify, brutalism, glassmorphism,
  editorial, and more.
- **Craft docs** (`references/craft/`): anti-AI-slop, the
  [LLM UI Smells][smells] audit, accessibility, colour, typography,
  animation, forms, laws of UX, RTL, state coverage, headless rendering,
  and a taste layer (design read and dials, redesign audit, output
  completeness).
- **The DESIGN.md spec** and examples (`references/design-md/`).
- **Game-UI references** (`references/game-ui/`): searches
  gameuidatabase.com and downloads real screenshots to ground HUD,
  inventory and menu designs. Needs the `browser` MCP server.

## Refreshing the library

`scripts/vendor.ts` (run with [bun](https://bun.sh)) rebuilds the vendored
parts of `references/` from local checkouts:

```bash
R=/tmp/vendor-src; mkdir -p $R && cd $R
git clone --depth 1 https://github.com/nexu-io/open-design.git
git clone --depth 1 https://github.com/google-labs-code/design.md.git
git clone --depth 1 https://github.com/Leonxlnx/taste-skill.git
git clone --depth 1 https://github.com/pbakaus/impeccable.git
mkdir -p llm-ui-smells && gh api gists/bb865b2799d3f86d55fde62d7911afbb \
  --jq '.files["LLM_UI_SMELLS.md"].content' > llm-ui-smells/LLM_UI_SMELLS.md
cd - && OPEN_DESIGN_SRC=$R/open-design DESIGN_MD_SRC=$R/design.md \
  TASTE_SKILL_SRC=$R/taste-skill IMPECCABLE_SRC=$R/impeccable \
  UI_SMELLS_SRC=$R/llm-ui-smells bun run scripts/vendor.ts
```

It rewrites `skills/`, `design-templates/`, `design-systems/`, `craft/`,
`docs/`, `design-md/` and `game-ui/` (from
`~/.claude/skills/gameuidatabase`, or `GAME_UI_SRC`). Hand-written files
are kept: the local craft docs and recipes it snapshots, and
`references/claude-design/`, `references/authoring/` and
`references/README.md`, which it never touches. Afterwards:

- run a relative-link check over `references/` (the known misses are
  upstream's own links into Open Design's app);
- diff `skills/_INDEX.md` and `design-templates/_INDEX.md` and update the
  counts in `SKILL.md`, this README and `NOTICE`;
- check new upstream skills for `${CLAUDE_SKILL_DIR}` paths, which need
  rewriting when nested (see impeccable in `vendor.ts`).

## License & attribution

The skill's own files (`SKILL.md`, `references/claude-design/`,
`references/authoring/`, `components/`, `scripts/`) are original work.
Vendored content keeps its upstream license:

- [nexu-io/open-design][od]: Apache 2.0
- [google-labs-code/design.md][dmd]: Apache 2.0
- [pbakaus/impeccable][imp]: Apache 2.0, with its `LICENSE` and `NOTICE.md`
- [Leonxlnx/taste-skill][taste]: MIT (© 2026 Leonxlnx)
- [LLM UI Smells][smells] (birep): vendored verbatim; the gist states no
  license
- the gameuidatabase skill: drives gameuidatabase.com (Edd Coates'
  archive), whose images are not redistributed

`NOTICE` has the full attribution, pinned upstream commits and the
per-file source map.

[od]: https://github.com/nexu-io/open-design
[dmd]: https://github.com/google-labs-code/design.md
[taste]: https://github.com/Leonxlnx/taste-skill
[imp]: https://github.com/pbakaus/impeccable
[smells]: https://gist.github.com/birep/bb865b2799d3f86d55fde62d7911afbb
