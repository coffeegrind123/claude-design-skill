#!/usr/bin/env bun
/*
 * Re-vendor the upstream design sources into this standalone skill's references/ tree.
 *
 * Sources (each a local checkout; paths overridable by env var):
 *   OPEN_DESIGN_SRC  nexu-io/open-design (Apache 2.0)        skills/, design-templates/,
 *                                                            design-systems/, craft/, docs/
 *   DESIGN_MD_SRC    google-labs-code/design.md (Apache 2.0) docs/spec.md + examples/
 *   TASTE_SKILL_SRC  Leonxlnx/taste-skill (MIT)              skills/taste-skill/
 *   IMPECCABLE_SRC   pbakaus/impeccable (Apache 2.0)         plugin/skills/impeccable/
 *   UI_SMELLS_SRC    gist birep/bb865b27 "LLM UI Smells"     LLM_UI_SMELLS.md
 *   GAME_UI_SRC      the local gameuidatabase skill          whole folder
 *
 * Layout mirrors upstream so relative links inside vendored files resolve:
 *
 *   references/
 *     skills/<name>/SKILL.md (+ side files)   open-design skills/, taste-skill, impeccable, locals
 *     design-templates/<name>/...             open-design design-templates/ (full, incl. html-ppt)
 *     design-systems/<name>/...               curated subset of open-design design-systems/
 *     docs/skills-protocol.md                 linked as ../../docs/ from templates
 *     craft/*.md                              open-design craft/ + skill-local docs
 *     design-md/                              design.md spec, examples, authored cli.md
 *     game-ui/                                gameuidatabase skill
 *     authoring/                              hand-authored, never touched here
 *     claude-design/                          hand-adapted Claude Design guides, never touched here
 *     README.md                               hand-written router, never touched here
 *
 * Skill-local files (not upstream) are snapshotted before the wipe and restored after:
 * craft/{headless-rendering,taste-*,...}.md and skills/{image-to-code,imagegen-frontend}/.
 */

import {
  copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync,
} from 'node:fs'
import { dirname, join } from 'node:path'

const OD = process.env.OPEN_DESIGN_SRC || '/tmp/open-design-ref'
const DESIGN_MD_SRC = process.env.DESIGN_MD_SRC || '/tmp/design-md-ref'
const TASTE_SRC = process.env.TASTE_SKILL_SRC || '/tmp/taste-skill-ref'
const IMPECCABLE_SRC = process.env.IMPECCABLE_SRC || '/tmp/impeccable-ref'
const UI_SMELLS_SRC = process.env.UI_SMELLS_SRC || '/tmp/llm-ui-smells-ref'
const GAME_UI_SRC = process.env.GAME_UI_SRC || join(process.env.HOME || '', '.claude/skills/gameuidatabase')
const REPO_ROOT = process.env.SKILL_REPO || join(import.meta.dir, '..')
const REF = join(REPO_ROOT, 'references')

// Pinned so a re-vendor records exactly what it pulled (NOTICE cites it).
const UI_SMELLS_GIST = 'https://gist.github.com/birep/bb865b2799d3f86d55fde62d7911afbb'

// google-labs-code/design.md canonical examples.
const DESIGN_MD_EXAMPLES = ['atmospheric-glass', 'paws-and-paths', 'totality-festival']

// External paid-API generative-media skills (no Claude Code native mapping), plus skills
// that only work inside the Open Design app itself.
const SKILL_EXCLUDE = new Set<string>([
  'fal-3d', 'fal-generate', 'fal-image-edit', 'fal-kling-o3', 'fal-lip-sync', 'fal-realtime',
  'fal-restore', 'fal-train', 'fal-tryon', 'fal-upscale', 'fal-video-edit', 'fal-vision',
  'venice-audio-music', 'venice-audio-speech', 'venice-image-edit', 'venice-image-generate', 'venice-video',
  'replicate', 'minimax-docx', 'minimax-pdf', 'imagen', 'imagegen', 'sora', 'speech',
  'pixelbin-media', 'nanobanana-ppt', 'gif-sticker-maker', 'ai-music-album',
  'od-next-media-inputs',
])

// open-design ships an older copy of taste-skill; the newer one comes from Leonxlnx directly.
const SKILLS_FROM_OTHER_SOURCES = new Set<string>(['taste-skill', 'impeccable'])

// Skill-local recipe folders (adapted from Leonxlnx/taste-skill, MIT), preserved across the wipe.
const SKILLS_PRESERVE = ['image-to-code', 'imagegen-frontend']

// Skill-local craft docs, preserved across the wipe.
const CRAFT_PRESERVE = [
  'headless-rendering.md',
  'taste-dials.md', 'redesign-audit.md', 'output-completeness.md', 'anti-ai-slop-taste.md',
  'depth-and-layering.md', 'app-ui-feel.md',
]

// Curated design-systems subset. kami and atelier-zero are linked from design-templates.
const DESIGN_SYSTEMS = [
  'apple', 'stripe', 'figma', 'vercel', 'notion', 'linear-app', 'github', 'openai', 'framer', 'raycast',
  'claude', 'supabase', 'airbnb', 'shopify', 'atelier-zero', 'warm-editorial', 'brutalism', 'neobrutalism',
  'bento', 'minimal', 'neumorphism', 'glassmorphism', 'retro', 'editorial', 'modern', 'paper', 'default',
  'kami',
]

// Never vendored, whatever the source.
const SKIP_NAMES = new Set(['.git', 'node_modules', '__pycache__', '.DS_Store'])

// design-systems ship 17 machine translations of DESIGN.md each; the English one is canonical.
const TRANSLATED_DESIGN_MD = /^DESIGN-[a-z]{2}(-[a-z]{2})?\.md$/

for (const [label, p] of [['Open Design', OD], ['skill repo', REPO_ROOT]] as const) {
  if (!existsSync(p)) {
    console.error(`${label} missing at ${p}.`)
    process.exit(1)
  }
}

const rmrf = (p: string) => rmSync(p, { recursive: true, force: true })
const mkdirp = (p: string) => mkdirSync(p, { recursive: true })

function copyFile(s: string, d: string) {
  mkdirp(dirname(d))
  copyFileSync(s, d)
}

// Copies a tree, following symlinks to their content. Returns the number of files written.
function copyTree(src: string, dest: string, skip?: (name: string) => boolean): number {
  let n = 0
  for (const name of readdirSync(src)) {
    if (SKIP_NAMES.has(name)) {
      continue
    }
    if (skip?.(name)) {
      continue
    }

    const s = join(src, name)
    const d = join(dest, name)
    if (statSync(s).isDirectory()) {
      n += copyTree(s, d, skip)
      continue
    }

    copyFile(s, d)
    n++
  }
  return n
}

function countFiles(d: string): number {
  let n = 0
  for (const e of readdirSync(d, { withFileTypes: true })) {
    n += e.isDirectory() ? countFiles(join(d, e.name)) : 1
  }
  return n
}

// Snapshot of a tree as path -> bytes, so skill-local files survive the wipe.
function snapshot(root: string): Map<string, Buffer> {
  const out = new Map<string, Buffer>()
  if (!existsSync(root)) {
    return out
  }

  const walk = (dir: string, rel: string) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const r = rel ? `${rel}/${e.name}` : e.name
      if (e.isDirectory()) {
        walk(join(dir, e.name), r)
        continue
      }
      out.set(r, readFileSync(join(dir, e.name)))
    }
  }
  walk(root, '')
  return out
}

function restore(root: string, snap: Map<string, Buffer>) {
  for (const [rel, buf] of snap) {
    mkdirp(dirname(join(root, rel)))
    writeFileSync(join(root, rel), buf)
  }
}

// Reads `description:` from YAML frontmatter, folded/literal blocks included, as one line.
function frontmatterField(md: string, field: string): string {
  const fm = md.match(/^---\n([\s\S]*?)\n---/)
  if (!fm) {
    return ''
  }

  const lines = fm[1].split('\n')
  const i = lines.findIndex(l => l.startsWith(`${field}:`))
  if (i < 0) {
    return ''
  }

  const inline = lines[i].slice(field.length + 1).trim()
  if (inline && !/^[|>][-+]?$/.test(inline)) {
    return inline.replace(/^["']|["']$/g, '')
  }

  const block: string[] = []
  for (const l of lines.slice(i + 1)) {
    if (!/^\s+/.test(l)) {
      break
    }
    block.push(l.trim())
  }
  return block.join(' ')
}

function odMode(md: string): string {
  return md.match(/^\s+mode:\s*["']?([a-z-]+)/m)?.[1] ?? ''
}

const clip = (s: string, n = 220) => (s.length > n ? `${s.slice(0, n - 1)}…` : s)

// ---------------------------------------------------------------------------
// Snapshot skill-local files, migrating the pre-2026-12 flat layout (skills/<name>.md).

const craftLocal = new Map<string, Buffer>()
for (const f of CRAFT_PRESERVE) {
  const p = join(REF, 'craft', f)
  if (existsSync(p)) {
    craftLocal.set(f, readFileSync(p))
  }
}

const skillsLocal = new Map<string, Map<string, Buffer>>()
for (const name of SKILLS_PRESERVE) {
  const dir = join(REF, 'skills', name)
  const flat = join(REF, 'skills', `${name}.md`)
  if (existsSync(join(dir, 'SKILL.md'))) {
    skillsLocal.set(name, snapshot(dir))
  } else if (existsSync(flat)) {
    skillsLocal.set(name, new Map([['SKILL.md', readFileSync(flat)]]))
  }
}

console.log('Wiping vendored trees...')
for (const d of ['skills', 'craft', 'design-systems', 'design-templates', 'docs', 'html-ppt']) {
  rmrf(join(REF, d))
}
mkdirp(join(REF, 'skills'))
mkdirp(join(REF, 'craft'))

// ---------------------------------------------------------------------------
// Skills: open-design, then taste-skill and impeccable from their own repos, then locals.

console.log('Vendoring skills/ ...')
const skillSource = new Map<string, string>()
let skillFiles = 0
let excluded = 0
for (const name of readdirSync(join(OD, 'skills')).sort()) {
  if (!existsSync(join(OD, 'skills', name, 'SKILL.md'))) {
    continue
  }
  if (SKILL_EXCLUDE.has(name)) {
    excluded++
    continue
  }
  if (SKILLS_FROM_OTHER_SOURCES.has(name)) {
    continue
  }

  skillFiles += copyTree(join(OD, 'skills', name), join(REF, 'skills', name))
  skillSource.set(name, 'open-design')
}
console.log(`  ${skillSource.size} open-design skills, ${skillFiles} files (${excluded} excluded)`)

const tasteDir = join(TASTE_SRC, 'skills/taste-skill')
if (existsSync(join(tasteDir, 'SKILL.md'))) {
  const n = copyTree(tasteDir, join(REF, 'skills/taste-skill'))
  copyFile(join(TASTE_SRC, 'LICENSE'), join(REF, 'skills/taste-skill/LICENSE'))
  skillSource.set('taste-skill', 'Leonxlnx/taste-skill')
  console.log(`  taste-skill from Leonxlnx/taste-skill: ${n} files`)
} else {
  console.warn(`  taste-skill source missing at ${tasteDir}; skipping`)
}

// impeccable's plugin build addresses its launcher as "${CLAUDE_SKILL_DIR}/scripts/...".
// Nested here, CLAUDE_SKILL_DIR is this skill's root, so point it at the nested folder.
const impDir = join(IMPECCABLE_SRC, 'plugin/skills/impeccable')
if (existsSync(join(impDir, 'SKILL.md'))) {
  const dest = join(REF, 'skills/impeccable')
  const n = copyTree(impDir, dest)
  copyFile(join(IMPECCABLE_SRC, 'LICENSE'), join(dest, 'LICENSE'))
  copyFile(join(IMPECCABLE_SRC, 'NOTICE.md'), join(dest, 'NOTICE.md'))

  let rewritten = 0
  const nested = '${CLAUDE_SKILL_DIR}/references/skills/impeccable'
  const walk = (dir: string) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const p = join(dir, e.name)
      if (e.isDirectory()) {
        walk(p)
        continue
      }
      if (!e.name.endsWith('.md')) {
        continue
      }

      const md = readFileSync(p, 'utf8')
      const out = md.replaceAll('${CLAUDE_SKILL_DIR}', nested)
      if (out !== md) {
        writeFileSync(p, out)
        rewritten++
      }
    }
  }
  walk(dest)
  skillSource.set('impeccable', 'pbakaus/impeccable')
  console.log(`  impeccable from pbakaus/impeccable: ${n} files, CLAUDE_SKILL_DIR rewritten in ${rewritten}`)
} else {
  console.warn(`  impeccable source missing at ${impDir}; skipping`)
}

for (const [name, snap] of skillsLocal) {
  restore(join(REF, 'skills', name), snap)
  skillSource.set(name, 'local')
  console.log(`  preserved local skill: ${name}/`)
}

const skillIdx = [
  '# Skills index', '',
  'Each entry is a recipe folder: read `<name>/SKILL.md` before starting that kind of work.',
  'Side files (`references/`, `scripts/`, `assets/`, `example.html`) sit beside it and are',
  'linked relative to that folder. Source in brackets when it is not open-design.', '',
]
for (const name of [...skillSource.keys()].sort()) {
  const md = readFileSync(join(REF, 'skills', name, 'SKILL.md'), 'utf8')
  const src = skillSource.get(name)
  const tag = src === 'open-design' ? '' : ` [${src}]`
  skillIdx.push(`- **${name}**${tag} — ${clip(frontmatterField(md, 'description'))}`)
}
writeFileSync(join(REF, 'skills/_INDEX.md'), skillIdx.join('\n') + '\n')

// ---------------------------------------------------------------------------
// Design templates: full mirror (html-ppt included; its runtime, themes and layouts live there).

console.log('Vendoring design-templates/ ...')
const templates: string[] = []
const tplFiles = copyTree(join(OD, 'design-templates'), join(REF, 'design-templates'))
for (const name of readdirSync(join(OD, 'design-templates')).sort()) {
  if (existsSync(join(OD, 'design-templates', name, 'SKILL.md'))) {
    templates.push(name)
  }
}

const byMode = new Map<string, string[]>()
for (const name of templates) {
  const md = readFileSync(join(REF, 'design-templates', name, 'SKILL.md'), 'utf8')
  const mode = odMode(md) || 'other'
  const line = `- **${name}** — ${clip(frontmatterField(md, 'description'))}`
  byMode.set(mode, [...(byMode.get(mode) ?? []), line])
}
const tplIdx = [
  '# Design templates index', '',
  'Rendering templates from open-design: each folder has a `SKILL.md` recipe and usually a',
  'baked `example.html` showing the finished output. Read the recipe, open the example, then',
  'build. `od:` frontmatter is explained in `../docs/skills-protocol.md`. Grouped by `od.mode`.', '',
]
for (const mode of [...byMode.keys()].sort()) {
  tplIdx.push(`## ${mode} (${byMode.get(mode)!.length})`, '', ...byMode.get(mode)!, '')
}
writeFileSync(join(REF, 'design-templates/_INDEX.md'), tplIdx.join('\n'))
console.log(`  ${templates.length} templates, ${tplFiles} files`)

// docs/skills-protocol.md: design templates link it as ../../docs/skills-protocol.md.
copyFile(join(OD, 'docs/skills-protocol.md'), join(REF, 'docs/skills-protocol.md'))

// ---------------------------------------------------------------------------
// Design systems (curated, whole folders minus machine translations).

console.log('Vendoring design-systems/ (curated) ...')
const systems: string[] = []
let dsFiles = 0
for (const name of DESIGN_SYSTEMS) {
  const src = join(OD, 'design-systems', name)
  if (!existsSync(join(src, 'DESIGN.md'))) {
    console.warn(`  skipping ${name}: no DESIGN.md`)
    continue
  }
  dsFiles += copyTree(src, join(REF, 'design-systems', name), n => TRANSLATED_DESIGN_MD.test(n))
  systems.push(name)
}
const dsIdx = [
  '# Design systems index', '',
  'Each folder is a complete brand or aesthetic: `DESIGN.md` (theme, colour, type, components,',
  'layout), `USAGE.md`, ready tokens (`tokens.css`, `tailwind-v4.css`, `design-tokens.json`),',
  'and `components.html` / `preview/` renders. Use one as a starting point when the user has',
  'no design system of their own.', '',
]
for (const name of systems) {
  dsIdx.push(`- **${name}** — \`./${name}/DESIGN.md\``)
}
writeFileSync(join(REF, 'design-systems/_INDEX.md'), dsIdx.join('\n') + '\n')
console.log(`  ${systems.length} design systems, ${dsFiles} files`)

// ---------------------------------------------------------------------------
// Craft: upstream, skill-local, and the LLM UI smells gist.

console.log('Vendoring craft/ ...')
let craftN = 0
for (const name of readdirSync(join(OD, 'craft')).sort()) {
  if (!name.endsWith('.md')) {
    continue
  }
  copyFile(join(OD, 'craft', name), join(REF, 'craft', name))
  craftN++
}
for (const [f, buf] of craftLocal) {
  writeFileSync(join(REF, 'craft', f), buf)
}

let smells = false
const smellsSrc = join(UI_SMELLS_SRC, 'LLM_UI_SMELLS.md')
if (existsSync(smellsSrc)) {
  const header = [
    `<!-- Vendored verbatim from ${UI_SMELLS_GIST} (LLM_UI_SMELLS.md).`,
    '     Written as an audit reference for agents. No license is stated on the gist. -->', '', '',
  ].join('\n')
  writeFileSync(join(REF, 'craft/llm-ui-smells.md'), header + readFileSync(smellsSrc, 'utf8'))
  smells = true
} else {
  console.warn(`  LLM UI smells source missing at ${smellsSrc}; skipping`)
}

// Upstream's craft/README.md doesn't know our local docs; append them.
const craftReadme = join(REF, 'craft/README.md')
if (existsSync(craftReadme)) {
  const section = [
    '',
    '## Skill-local docs (not from open-design)',
    '',
    'Preserved across re-vendors by `scripts/vendor.ts`:',
    '',
    '- `headless-rendering.md` — the Chromium render-then-crop pipeline for fixed-pixel PNGs, and the',
    '  width sweep (`scripts/render-widths.sh`) with the responsive traps to check.',
    '- `depth-and-layering.md` — the layering recipe for "it feels flat": backdrop, frost, highlights,',
    '  two-part shadows, lit primary, recessed wells, grain; cool neutrals and default rounding.',
    '- `app-ui-feel.md` — smells that make app and game UI read as web or machine-made (dot separators,',
    '  glyph deltas, icons on text buttons, web hover physics, flat fills) and menu motion.',
    '- `taste-dials.md` — the Design Read (brief inference) + the three dials',
    '  (`DESIGN_VARIANCE` / `MOTION_INTENSITY` / `VISUAL_DENSITY`). Adapted from',
    '  Leonxlnx/taste-skill (MIT).',
    '- `redesign-audit.md` — audit-first redesign protocol + diagnose-and-fix catalog.',
    '- `output-completeness.md` — anti-truncation / no-placeholder enforcement.',
    '- `anti-ai-slop-taste.md` — extended slop-tell catalog + the em-dash ban, extending',
    '  `anti-ai-slop.md`.',
    ...(smells
      ? [`- \`llm-ui-smells.md\` — the "LLM UI Smells" audit (${UI_SMELLS_GIST}): eight smells`,
         '  (eyebrows, context leakage, fake telemetry, purple monoculture, card inception,',
         '  emoji decoration, performative copy, the "tasteful AI" trap) and a ship checklist.']
      : []),
    '',
  ].join('\n')
  writeFileSync(craftReadme, readFileSync(craftReadme, 'utf8') + section)
}
console.log(`  ${craftN} upstream + ${craftLocal.size} local${smells ? ' + llm-ui-smells' : ''}`)

// ---------------------------------------------------------------------------
// google-labs-code/design.md: spec + examples + authored CLI cheat sheet.

let dmFiles = 0
if (existsSync(DESIGN_MD_SRC)) {
  console.log('Vendoring design-md/ ...')
  rmrf(join(REF, 'design-md'))
  mkdirp(join(REF, 'design-md/examples'))
  copyFile(join(DESIGN_MD_SRC, 'docs/spec.md'), join(REF, 'design-md/spec.md'))
  dmFiles++

  for (const ex of DESIGN_MD_EXAMPLES) {
    const exDir = join(DESIGN_MD_SRC, 'examples', ex)
    if (!existsSync(exDir)) {
      console.warn(`  skipping example ${ex}: missing`)
      continue
    }
    for (const f of ['DESIGN.md', 'README.md', 'design_tokens.json', 'tailwind.config.js']) {
      if (existsSync(join(exDir, f))) {
        copyFile(join(exDir, f), join(REF, 'design-md/examples', ex, f))
        dmFiles++
      }
    }
  }

  const cli = `# design.md CLI

The \`npx @google/design.md\` CLI (bins: \`design.md\`, \`designmd\`) validates and
transforms DESIGN.md files. Source: github.com/google-labs-code/design.md.
No install needed: \`npx\` fetches it. Every command takes a path or \`-\` for stdin
and emits JSON by default.

## Commands

\`\`\`bash
# Validate structure, broken token and @-references, and WCAG contrast.
npx @google/design.md lint DESIGN.md [--format json|text]

# Compare two DESIGN.md files; reports token + prose changes and a regression flag.
npx @google/design.md diff DESIGN.md DESIGN-v2.md [--format json|text]

# Export tokens:
#   css-tailwind  -> Tailwind v4 CSS @theme
#   json-tailwind -> Tailwind v3 theme.extend JSON  (alias: tailwind)
#   dtcg          -> W3C Design Tokens (DTCG)
npx @google/design.md export --format css-tailwind DESIGN.md

# Print the DESIGN.md format spec (or just the active lint-rules table).
npx @google/design.md spec [--rules] [--rules-only] [--format markdown|json]
\`\`\`

On Windows/PowerShell the \`.md\` in the bin name collides with the Markdown file
association; use \`npx -p @google/design.md designmd lint DESIGN.md\` instead.
\`npm error ENOVERSIONS\` means npm is not querying the public registry
(\`npm config get registry\` should be \`https://registry.npmjs.org/\`).

## Lint rules

\`broken-ref\` (error), \`missing-primary\`, \`contrast-ratio\`, \`orphaned-tokens\`,
\`missing-typography\`, \`section-order\`, \`unknown-key\`, \`token-like-ignored\`
(warnings), \`token-summary\`, \`missing-sections\`, \`omitted-rules\` (info). An
\`omitted:\` frontmatter mapping suppresses expected missing-section warnings.

## When to use in this skill

- \`lint\` a DESIGN.md you (or the user) authored before generating UI from it:
  catches broken \`{token}\` references and AA contrast failures early.
- \`export ... --format css-tailwind\` to turn a DESIGN.md into ready-to-paste
  Tailwind v4 \`@theme\` CSS for the artifact's \`<style>\`.
- \`diff\` two revisions when iterating a design system to confirm no regressions.
- See \`spec.md\` for the full format (grouped tokens, motion tokens, the Voice &
  Content section, external \`@\`-references) and \`examples/\` for canonical
  DESIGN.md + design_tokens.json + tailwind.config.js triples.
`
  writeFileSync(join(REF, 'design-md/cli.md'), cli)
  dmFiles++
  console.log(`  ${dmFiles} files`)
} else {
  console.warn(`design.md source missing at ${DESIGN_MD_SRC}; skipping design-md/`)
}

// ---------------------------------------------------------------------------
// gameuidatabase skill, integrated in full.

let guiFiles = 0
if (existsSync(GAME_UI_SRC)) {
  console.log('Integrating game-ui/ ...')
  rmrf(join(REF, 'game-ui'))
  guiFiles = copyTree(GAME_UI_SRC, join(REF, 'game-ui'))
  console.log(`  ${guiFiles} files`)
} else {
  console.warn(`gameuidatabase source missing at ${GAME_UI_SRC}; skipping game-ui/`)
}

// ---------------------------------------------------------------------------

console.log('\nSummary:')
console.log(`  skills:            ${skillSource.size}`)
console.log(`  design templates:  ${templates.length}`)
console.log(`  design systems:    ${systems.length}`)
console.log(`  craft docs:        ${countFiles(join(REF, 'craft')) - 1} (+ README)`)
console.log(`  design-md files:   ${dmFiles}`)
console.log(`  game-ui files:     ${guiFiles}`)
console.log(`  total ref files:   ${countFiles(REF)}`)
