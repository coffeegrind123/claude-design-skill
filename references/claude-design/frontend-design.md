# Frontend design: aesthetic direction

**When to use:** designing UI that no existing brand or design system governs, so the visual identity is yours to set. If a system applies, follow it instead (`references/claude-design/hi-fi-design.md`).

## Decide the direction before writing code

Answer three questions, briefly, in the preview's assumptions:

- **Purpose:** what problem the interface solves and who uses it.
- **Tone:** pick a strong, specific character. Examples to start from: stark minimal, dense maximalist, retro-futurist, natural and organic, quiet luxury, toy-like and playful, magazine editorial, raw brutalist, geometric art deco, soft pastel, utilitarian industrial. Use them as prompts, then shape a direction that fits this product rather than copying a label.
- **The memorable thing:** the one detail someone will recall after closing the tab.

Commit to that direction and execute it precisely. Restraint and excess can both succeed; what fails is a design with no clear intent.

## Guidelines

- **Type.** Choose faces with character. Skip the defaults (Inter, Roboto, Arial, system stacks as the display face, and the overused Fraunces). Pair a distinctive display face with a well-made text face. See `references/craft/typography.md`.
- **Colour and theme.** One coherent palette held in CSS custom properties. A dominant colour with sharp accents works better than many colours used in equal measure. See `references/craft/color.md`.
- **Motion.** Prefer CSS. Spend the effort on a few big moments: one well-sequenced page load with staggered reveals beats many scattered micro-animations. Respect `prefers-reduced-motion`. See `references/craft/animation-discipline.md`.
- **Composition.** Consider asymmetry, overlap, diagonal movement, elements that break the grid, and either generous empty space or deliberately tight density.
- **Atmosphere.** Give backgrounds depth instead of a flat fill: gradient meshes, grain or noise, geometric patterns, layered transparency, strong shadows, decorative rules and borders. Keep it in service of the tone, and avoid the loud generic gradient (`references/craft/anti-ai-slop.md`).

## Avoid convergence

Vary light and dark themes, type families and overall aesthetic from one piece of work to the next; never settle into a house style. Because each session starts fresh, "original" choices tend to repeat. Draw a few decisions at random with `Bash` from small hand-picked sets (fonts, accent colours, tone) and build around the result. `references/craft/taste-dials.md` and `references/craft/anti-ai-slop-taste.md` give further checks.

## Match effort to the vision

A maximalist direction needs elaborate effects and animation to land. A minimal one needs precision instead: exact spacing, careful type, small details done right. Implementation depth should follow the direction you chose.
