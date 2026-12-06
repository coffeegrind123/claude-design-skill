# design.md CLI

The `npx @google/design.md` CLI (bins: `design.md`, `designmd`) validates and
transforms DESIGN.md files. Source: github.com/google-labs-code/design.md.
No install needed: `npx` fetches it. Every command takes a path or `-` for stdin
and emits JSON by default.

## Commands

```bash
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
```

On Windows/PowerShell the `.md` in the bin name collides with the Markdown file
association; use `npx -p @google/design.md designmd lint DESIGN.md` instead.
`npm error ENOVERSIONS` means npm is not querying the public registry
(`npm config get registry` should be `https://registry.npmjs.org/`).

## Lint rules

`broken-ref` (error), `missing-primary`, `contrast-ratio`, `orphaned-tokens`,
`missing-typography`, `section-order`, `unknown-key`, `token-like-ignored`
(warnings), `token-summary`, `missing-sections`, `omitted-rules` (info). An
`omitted:` frontmatter mapping suppresses expected missing-section warnings.

## When to use in this skill

- `lint` a DESIGN.md you (or the user) authored before generating UI from it:
  catches broken `{token}` references and AA contrast failures early.
- `export ... --format css-tailwind` to turn a DESIGN.md into ready-to-paste
  Tailwind v4 `@theme` CSS for the artifact's `<style>`.
- `diff` two revisions when iterating a design system to confirm no regressions.
- See `spec.md` for the full format (grouped tokens, motion tokens, the Voice &
  Content section, external `@`-references) and `examples/` for canonical
  DESIGN.md + design_tokens.json + tailwind.config.js triples.
