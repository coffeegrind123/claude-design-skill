# Claude Design — standalone skill (for stock Claude Code)

A standalone copy of the **Claude Design** skill that ships built-in with
[openclaude](https://github.com/coffeegrind123/openclaude). Drop this
folder into `~/.claude/skills/claude-design/` if you're running stock
Claude Code and want the same workflow.

Anthropic Labs released **Claude Design** ([claude.ai/design](https://claude.ai/design))
on 2026-04-17 — a vision-model-driven HTML design tool that turns a brief
into polished visual work (slides, prototypes, mockups, landing pages,
animations, decks, game UIs). The hosted product ships with proprietary tools
(a live preview editor, its own component format, a background verifier,
export dialogs). This skill ports the product's current design process and
its 21 workflow guides onto Claude Code's native tools, so the model
produces the same kinds of artifacts as plain HTML files in your working
directory, without the hosted environment.

## What's bundled

**The core** is `SKILL.md` plus `references/claude-design/`: the hosted
product's process (ask, gather design context, show an early draft with
assumptions, present options as labelled rounds, build, verify) and 21
workflow guides rewritten for Claude Code: hi-fi design, options,
wireframe, frontend design, interactive prototype, make tweakable, Claude
API in prototypes, make a deck, make a doc, flier, HTML email, animated
video, 3D object, maps, web research, create design system, editable and
screenshot PPTX export, PDF export, standalone HTML, and handoff.
`references/authoring/toolset-mapping.md` maps every hosted tool and format
to its Claude Code equivalent.

**Components** (`components/`): the skill's own web components, written
for this repo and tested from `file://` and http in headless Chrome:
`<ios-frame>` / `<android-frame>` / `<macos-window>` / `<browser-window>`
device frames, `<deck-stage>` (decks: scaling, keys, rail, speaker notes,
one page per slide in print), `<doc-page>` (printable documents, Letter /
A4 / custom sizes), `<tweaks-panel>`, `<image-slot>` (drop-to-fill
placeholders that persist), `timeline.js` (deterministic animation clock
with frame export to video) and `<three-d-stage>` (three.js viewer with
GLB / OBJ download). Plain JavaScript, no build step. Index:
`components/README.md`.

**Design memory**: the skill saves the design system it works with into
the user's project as `DESIGN.md` (Google's format, linted with
`npx @google/design.md`) plus `PRODUCT.md`, with a dated decisions log and
an index of the designs built, and checks every artifact for drift with
`scripts/design-drift.mjs`. Later sessions load both files first and stay
consistent (`references/authoring/design-memory.md`).

**The library**: `references/` (3,600 files, about 87 MB) mirrors its upstreams' own folder
layout, so relative links inside vendored files resolve.
`references/README.md` is the router: brief → guide, recipe, template and craft docs.

- **143 workflow skills** under `references/skills/<name>/` — each a
  `SKILL.md` plus whatever scripts, references and assets it ships.
  From [`nexu-io/open-design`][od] (139): `frontend-design`,
  `web-artifacts-builder`, `login-flow`, `resume-modern`, `data-report`,
  `poster-hero`, `brand-guidelines`, `slides` / `ppt-keynote` / `deck-*`,
  `remotion`, `threejs`, `shader-dev`, `d3-visualization`, `shadcn-ui`, the
  `gsap-*` and `frame-*` families, `motion-design`, `ui-animation`,
  `web-clone`, `emil-design-eng`, and more. Excluded: paid-API
  generative-media skills (`fal-*`, `venice-*`, `replicate`, `minimax-*`,
  `imagen`, `imagegen`, `sora`, `speech`, `pixelbin-media`,
  `nanobanana-ppt`, `gif-sticker-maker`, `ai-music-album`) and the
  app-internal `od-next-media-inputs`. Plus **`taste-skill`** (tasteskill
  2.5, straight from [`Leonxlnx/taste-skill`][taste], replacing Open
  Design's older copy), **`impeccable`** (from [`pbakaus/impeccable`][imp]),
  and the skill-local `image-to-code` / `imagegen-frontend`.
  `_INDEX.md` lists all with sources.
- **115 design templates** under `references/design-templates/<name>/` —
  Open Design's rendering catalogue in full: 50 prototypes (dashboards,
  pricing / waitlist / SaaS landings, mobile apps, the `wireframe-*` set,
  kanban, invoices, reports), 53 decks (incl. the `html-ppt-*` family),
  and image / video / audio templates. Each has a `SKILL.md` and usually a
  baked `example.html`. Includes `html-ppt` itself: the `<deck-stage>`
  runtime, 36 themes, 31 single-page layouts, full decks, and 6 authoring
  docs. `_INDEX.md` groups them by mode.
- **28 design systems** under `references/design-systems/<name>/` —
  `DESIGN.md`, `USAGE.md`, `tokens.css`, `tailwind-v4.css`,
  `design-tokens.json`, `components.html`, `preview/`: `apple`, `stripe`,
  `figma`, `vercel`, `notion`, `linear-app`, `github`, `openai`, `framer`,
  `raycast`, `claude`, `supabase`, `airbnb`, `shopify`, `atelier-zero`,
  `warm-editorial`, `brutalism`, `neobrutalism`, `bento`, `minimal`,
  `neumorphism`, `glassmorphism`, `retro`, `editorial`, `modern`, `paper`,
  `default`, `kami`. Machine translations of `DESIGN.md` are left out.
- **17 craft docs** under `references/craft/` — 11 from Open Design
  (`anti-ai-slop.md`, accessibility, animation discipline, color, form
  validation, laws of UX, RTL/bidi, state coverage, three typography docs);
  `llm-ui-smells.md`, the [LLM UI Smells][smells] audit; and the
  skill-local `headless-rendering.md` plus the taste layer
  (`taste-dials.md`, `redesign-audit.md`, `output-completeness.md`,
  `anti-ai-slop-taste.md`, from taste-skill v1).
- **The `google-labs-code/design.md` format** under `references/design-md/`
  — `spec.md`, 3 canonical `examples/`, and a `cli.md` cheat-sheet for
  `npx @google/design.md`.
- **`references/docs/skills-protocol.md`** — Open Design's `SKILL.md` /
  `od:` frontmatter protocol, which the templates link to.
- **Integrated game-UI pipeline** under `references/game-ui/` — the
  `gameuidatabase` skill in full, for grounding game-HUD / inventory /
  menu mocks in real reference screenshots from gameuidatabase.com.

## Install

Clone this repo straight into your skills directory (its `SKILL.md` lives at
the repo root, so it installs as a skill directly):

```bash
mkdir -p ~/.claude/skills
git clone --depth 1 https://github.com/coffeegrind123/claude-design-skill.git ~/.claude/skills/claude-design
```

To update later, `git -C ~/.claude/skills/claude-design pull`. If you prefer not
to keep the `.git` directory, download a tarball and extract it to the same path
instead.

Restart your Claude Code session. The skill should appear in `/skills`.

## Use

Type natural-language design briefs — the skill auto-discovers via
Claude Code's skill description matching:

```
design an iOS signup flow for a bikesharing app, blue + orange palette
build a 12-slide pitch deck for our seed round, editorial-serif theme
create 5 interactive shader wallpapers that react to mouse position
wireframe an admin dashboard, sidebar + dense layout
make this landing page tweakable — accent color, type scale, density
mock a sci-fi RPG inventory HUD — pull references from gameuidatabase first
```

Or invoke explicitly via `/skills`.

The model:

0. Loads the project's `DESIGN.md` and `PRODUCT.md` when they exist, and
   doesn't re-ask what they answer.
1. Asks a focused round of questions with `AskUserQuestion` (starting
   point, aesthetic when nothing is attached, variations, priorities).
2. Gathers design context from your codebase, design system or screenshots.
3. Reads the guide for the kind of work (`references/claude-design/`).
4. Writes an early draft with its assumptions and placeholders, renders it
   so you see it in the conversation, and freezes it once you approve:
   the approved system is written to `DESIGN.md` / `PRODUCT.md`.
5. Builds the design into that file (`Landing Page.html`, `Pitch Deck v2.html`),
   presenting alternatives as labelled rounds (`1a`, `1b`, `2a`…).
6. Verifies: console errors, a render, the LLM UI Smells audit, a drift
   check against `DESIGN.md`, and a `Task` reviewer on non-trivial work.
7. Gives you the path and says what changed in the design memory.

## Caveats vs. the hosted Claude Design product

- No live preview pane or direct-manipulation editor: designs are plain
  HTML you open in a browser. The model renders PNGs with headless Chrome
  to show its work in the conversation.
- No hosted component format: everything is self-contained HTML.
- Exports run locally: PPTX through `python-pptx`, PDF through headless
  Chrome, standalone HTML through a bundled inliner script, video through
  frame capture plus `ffmpeg`.
- No background verifier: the model checks console errors, renders, and
  spawns a `Task` reviewer.
- No Figma file mounts: give exported PNG/SVG or a codebase instead.
- Nested library skills are read as references, so their frontmatter hooks
  (tasteskill's finish gate) don't run; install that skill on its own if you
  want the hook.
  Frontmatter hooks in nested skills (tasteskill's finish gate) don't run
  from there; install that skill on its own if you want the hook.
- The **game-UI reference pipeline** (`references/game-ui/`) drives the
  Cloudflare-gated gameuidatabase.com, so it needs a real browser (the
  `browser` MCP server) plus `Xvfb` and `curl`/`wget` — included in the
  skill's `allowed-tools`. Without a browser MCP server configured, the
  build/mock steps still work; only the reference-pulling step is unavailable.

## Refreshing against upstream

`scripts/vendor.ts` (run with [`bun`](https://bun.sh)) clones nothing itself.
Point it at local checkouts and it rebuilds `references/`:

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

It wipes and rebuilds `skills/`, `design-templates/`, `design-systems/`,
`craft/`, `docs/`, `design-md/` and `game-ui/` (from
`~/.claude/skills/gameuidatabase`, or `GAME_UI_SRC`). Skill-local files are
snapshotted and restored: `CRAFT_PRESERVE` (headless rendering + the taste
layer) and `SKILLS_PRESERVE` (`image-to-code`, `imagegen-frontend`).
`references/authoring/` is never touched. Other knobs at the top of the
script: `SKILL_EXCLUDE`, `DESIGN_SYSTEMS`.

After a re-vendor:

- Run a relative-link check over `references/`; the known misses are
  upstream's own (links into Open Design's app source and unvendored docs).
- Diff `skills/_INDEX.md` and `design-templates/_INDEX.md` and refresh the
  counts and example names in `SKILL.md`, this README and `NOTICE`.
- impeccable's `${CLAUDE_SKILL_DIR}` paths are rewritten to its nested
  folder; check new upstream skills for the same pattern.
- The taste layer is hand-authored and cannot be regenerated. It derives
  from taste-skill v1 (now `skills/taste-skill-v1`); tasteskill 2.5 dropped
  the three dials.

## License & attribution

This skill bundles content adapted from these upstream sources:

1. **Claude Design** (Anthropic Labs) — the product's design process and its
   workflow guides, rewritten in our own words for Claude Code
   (`SKILL.md`, `references/claude-design/`). No Anthropic text or code is
   redistributed. The components in `components/` are original code
   written for this repo.
2. **Open Design** ([nexu-io/open-design][od]) — Apache 2.0 open-source
   replica of Claude Design. Most of the `references/` tree is vendored here.
3. **design.md** ([google-labs-code/design.md][dmd]) — Apache 2.0. The
   DESIGN.md format spec + canonical examples under `references/design-md/`.
4. **gameuidatabase skill** — integrated in full under `references/game-ui/`
   for building/mocking game UIs from real reference screenshots.
5. **taste-skill** ([Leonxlnx/taste-skill][taste]) — MIT (© 2026
   Leonxlnx). tasteskill 2.5 is vendored in full as
   `references/skills/taste-skill/`; the skill-local taste layer is adapted
   from its v1 line.
6. **impeccable** ([pbakaus/impeccable][imp]) — Apache 2.0. Vendored in full
   as `references/skills/impeccable/` with its `LICENSE` and `NOTICE.md`.
7. **LLM UI Smells** ([gist][smells], birep) — vendored verbatim as
   `references/craft/llm-ui-smells.md`. The gist states no license.

See `NOTICE` for full attribution and the per-file source map.

[od]: https://github.com/nexu-io/open-design
[dmd]: https://github.com/google-labs-code/design.md
[taste]: https://github.com/Leonxlnx/taste-skill
[imp]: https://github.com/pbakaus/impeccable
[smells]: https://gist.github.com/birep/bb865b2799d3f86d55fde62d7911afbb
