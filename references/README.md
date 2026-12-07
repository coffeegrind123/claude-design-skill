# references/ — map and router

Everything here is read on demand. Start from the task, open the one or two
files it points to, and follow their links. Paths are relative to this
folder. Each catalogue has its own full index:

| Folder | What it is | Full index |
|---|---|---|
| `claude-design/` | the 21 core workflow guides (adapted from the Claude Design product): **check here first** | the table in `../SKILL.md` step 3 |
| `skills/<name>/` | 143 workflow recipes: how to do a kind of work (`SKILL.md` + its scripts, references, assets) | `skills/_INDEX.md` |
| `design-templates/<name>/` | 115 rendering templates: a recipe plus a finished `example.html` to match | `design-templates/_INDEX.md` (by mode) |
| `design-systems/<name>/` | 28 complete visual systems with drop-in tokens | `design-systems/_INDEX.md` |
| `craft/` | discipline docs: slop, accessibility, color, type, motion, rendering | `craft/README.md` |
| `authoring/` | this skill's own technique notes (React+Babel, decks, tweaks, previews) | below |
| `design-md/` | the DESIGN.md format spec, examples, CLI | `design-md/cli.md` |
| `game-ui/` | the gameuidatabase reference pipeline | `game-ui/SKILL.md` |
| `../components/` | the skill's own web components: device frames, deck stage, doc page, tweaks panel, image slot, timeline, 3D stage | `../components/README.md` |
| `authoring/design-memory.md` | how DESIGN.md and PRODUCT.md keep later sessions consistent | — |
| `docs/skills-protocol.md` | what the `od:` frontmatter in skills and templates means | — |

**Skill or template?** A *template* is a known artifact shape with a baked
example (pricing page, dashboard, a deck style): open `example.html` and
build toward it. A *skill* is a method (animation craft, critique, image-led
build, Figma work). Many briefs use one of each: a template for the shape,
skills for the craft.

## Every job

1. `claude-design/hi-fi-design.md` for any hi-fi work, and
   `claude-design/options.md` when presenting alternatives.
2. `authoring/preview-contract.md` — preview, show, freeze, build to it, verify.
3. `craft/anti-ai-slop.md` + `craft/anti-ai-slop-taste.md` — before building.
4. `craft/llm-ui-smells.md` — the audit before handing over.
5. `craft/output-completeness.md` — whenever there's a count of deliverables.

## By task

| The brief | Read first | Then, as needed |
|---|---|---|
| Choosing a font, palette, imagery or layout direction | `claude-design/live-variants.md` (+ `components/variant-cycle.js`) | `craft/depth-and-layering.md`, `craft/headless-rendering.md` (width sweep) |
| Landing / marketing / company site | `claude-design/frontend-design.md`, `craft/taste-dials.md` | `skills/taste-skill/` (full site pipeline), `design-templates/saas-landing/`, `pricing-page/`, `waitlist-page/`, `skills/frontend-design/`, `skills/copywriting/` |
| Redesign / polish an existing UI | `craft/redesign-audit.md` | `skills/impeccable/` (`reference/critique.md`, `audit.md`, `polish.md`, `quieter.md`, `bolder.md`), `skills/redesign-skill/` |
| App UI / dashboard / admin | `claude-design/interactive-prototype.md`, `design-templates/dashboard/` | `live-dashboard/`, `kanban-board/`, `github-dashboard/`, `skills/shadcn-ui/`, `craft/state-coverage.md`, `craft/form-validation.md` |
| Mobile screens / onboarding | `../components/device-frames.md`, `design-templates/mobile-app/` | `mobile-onboarding/`, `wireframe-mobile-flow/`, `skills/apple-hig/`, `skills/platform-design/`, `skills/swiftui-design/` |
| Wireframes / low-fi | `claude-design/wireframe.md`, `design-templates/wireframe-sketch/` | `wireframe-greybox/`, `wireframe-annotated/`, `wireframe-mobile-flow/` |
| Login / auth flow | `skills/login-flow/` | `craft/form-validation.md` |
| Slide deck | `claude-design/make-a-deck.md`, `authoring/slide-decks.md` | `design-templates/html-ppt/` (runtime, 36 themes, 31 layouts, `references/`), the `html-ppt-*` and `*-deck` templates, `skills/deck-*`, `skills/slides/`, `skills/ppt-keynote/` |
| PPTX file | `claude-design/export-as-pptx-editable.md` / `export-as-pptx-screenshots.md` | `skills/pptx/`, `skills/pptx-generator/`, `skills/pptx-html-fidelity-audit/` |
| Animation / motion piece | `claude-design/animated-video.md`, `authoring/animations.md` | `skills/motion-design/`, `skills/animate/`, `skills/ui-animation/`, `skills/gsap-*`, `skills/frame-*`, `skills/remotion/`, `skills/video-hyperframes/`, `craft/animation-discipline.md`, `skills/review-animations/` |
| Shader / generative / 3D | `claude-design/3d-object.md`, `skills/shader-dev/` | `skills/threejs/`, `skills/algorithmic-art/`, `design-templates/webgl-experience/` |
| Data report / charts | `skills/data-report/` | `skills/d3-visualization/`, `skills/frame-data-chart-nyt/`, `design-templates/finance-report/` |
| Poster / flier / social card / OG image | `claude-design/flier.md`, `skills/poster-hero/` | `skills/card-twitter/`, `skills/social-*-card/`, `design-templates/social-carousel/`, `craft/headless-rendering.md` (fixed-pixel PNG) |
| Document / report / resume | `claude-design/make-a-doc.md`, `skills/release-notes-one-pager/` | `skills/resume-modern/`, `skills/doc/`, `skills/article-magazine/`, `design-templates/blog-post/`, `docs-page/` |
| Brand / identity | `skills/brandkit/` | `skills/brand-guidelines/`, `skills/brand-extract/`, `skills/theme-factory/` |
| Design system / tokens | `claude-design/create-design-system.md`, `design-md/spec.md` | `skills/reference-design-contract/`, `skills/design-md/`, `design-systems/<name>/` |
| From a screenshot or image | `skills/image-to-code/` | `skills/image-to-code-skill/`, `skills/imagegen-frontend/`, `skills/web-clone/` |
| Figma | `skills/figma-use/` | the other `skills/figma-*` |
| HTML email | `claude-design/html-email.md` | — |
| Map / geography graphic | `claude-design/maps-geography.md` | — |
| Research-backed content | `claude-design/web-research.md` | — |
| PDF / single offline file | `claude-design/save-as-pdf.md`, `save-as-standalone-html.md` | `craft/headless-rendering.md` |
| Hand off to implementation | `claude-design/handoff-to-claude-code.md` | — |
| Game UI (HUD, inventory, menus, launchers) | `game-ui/SKILL.md` (Workflow F: verify a convention) | `claude-design/live-variants.md`, `craft/depth-and-layering.md`, `craft/app-ui-feel.md` (menu motion), `craft/headless-rendering.md` |
| Live tweak controls | `claude-design/make-tweakable.md`, `authoring/tweaks-protocol.md` | `design-templates/tweaks/` |
| React prototype | `authoring/react-babel.md` | `skills/web-artifacts-builder/` |
| Runtime AI copy in an artifact | `claude-design/claude-api-in-prototypes.md` | `authoring/calling-claude.md` |
| No brand to start from | `design-systems/_INDEX.md` | `craft/color.md`, `craft/typography.md` |

## Nested skills

Inside a skill folder, `<skill>`, `<skill-base-dir>` and `${CLAUDE_SKILL_DIR}`
mean that skill's own folder (impeccable's paths are already rewritten).
Hooks declared in a nested skill's frontmatter don't run from here. Some
vendored skills are peripheral to design work (media downloaders, PR review,
Slack GIFs); the indexes list them, but the table above is the path for
design briefs.
