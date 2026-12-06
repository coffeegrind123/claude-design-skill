# Wireframes and storyboards

**When to use:** the user wants to explore ideas quickly, map the possibilities for a screen or flow, or sketch before committing to a direction.

## Process

1. **Interview first.** Use `AskUserQuestion` to pin down what is being explored: the screen or flow, who uses it, the key task, the content that must appear, and which questions the wireframes should help answer (layout? navigation model? step order?). One round is usually enough.
2. **Go wide.** For each idea, sketch 3–5 approaches that differ in structure, not just styling: different layouts, different navigation models, different orderings of steps. Breadth matters more than finish at this stage.
3. **Lay them out as an options page** (`references/claude-design/options.md`): one turn per round, ids `1a`, `1b`…, newest round on top.
4. **Show, then ask.** Absolute path, render to PNG (`references/craft/headless-rendering.md`), `Read` it, then ask with `AskUserQuestion` which ids to pursue, combine or drop.
5. **Iterate** with new turns above the old ones. Once a direction settles, move to `references/claude-design/hi-fi-design.md`, which uses the chosen wireframe as its starting point.

## Look and feel

Keep attention on structure and flow:

- Simple shapes: boxes, lines, circles. Crossed boxes or labelled rectangles for images.
- Placeholder copy: short real-sounding labels for navigation and buttons, grey bars or "lorem" for body text.
- Mostly black and white, with at most one accent colour used to mark the key action or annotations.
- A sketchy, hand-made feel: a handwritten but legible font for headings and labels (for example Caveat, Kalam or Patrick Hand from Google Fonts, with `cursive` and a system font as fallback for offline viewing), slightly irregular borders (`border-radius` with uneven values, or a light SVG filter for wobble), and a plain readable font for anything longer than a phrase.
- Margin notes and arrows explaining intent are welcome; they are part of the wireframe.

## Storyboards

For a flow (onboarding, checkout, a multi-step task), draw each approach as a horizontal strip of small frames in order, one frame per step, with a numbered caption under each saying what the user does and what changes. Each strip is one option on the options page, so `2b` names a whole flow. Keep frames the same size so strips compare at a glance.
