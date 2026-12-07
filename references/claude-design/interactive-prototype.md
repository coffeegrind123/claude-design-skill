# Interactive prototype

**When to use:** the user wants something that behaves like a working app (clickable flows, real state, validation), not a static mock.

## What "interactive" means here

The prototype should feel like the real product in use:

- **Realistic state.** React `useState` / `useEffect` (or `useReducer` for larger flows) holding real data: items can be added, removed, edited, filtered, and the UI reflects it everywhere it should.
- **Hover, press and focus states** on everything clickable.
- **Click interactions** that do something: open menus and dialogs, switch tabs, toggle settings, select rows.
- **Form validation** with inline messages, disabled-until-valid submits and a success state (`references/craft/form-validation.md`).
- **Animated transitions** between screens and states, kept short and purposeful (`references/craft/animation-discipline.md`).
- **Multi-step navigation** (onboarding, checkout, wizards) with back, progress and the ability to reach every step.
- **The unhappy paths:** empty, loading, error and long-content states (`references/craft/state-coverage.md`). Fake latency with `setTimeout` where loading matters.

## How to build it

- One self-contained HTML file using React 18 + Babel standalone with the pinned tags in `references/authoring/react-babel.md`. It must run when opened from disk.
- Seed believable sample data in a constant at the top of the script; avoid "Item 1, Item 2".
- Persist state that the user would expect to survive a reload (`localStorage`), and offer a small reset control.
- Device or window chrome: `cp <skill>/components/device-frames.js <project>/` (`<skill>` is this skill's folder) and load it with a plain `<script src="device-frames.js">`, not Babel. It defines `<ios-frame>`, `<android-frame>`, `<macos-window>` and `<browser-window>`; put the React root inside one (`<ios-frame><div id="root"></div></ios-frame>`) and render into it as usual. The frame's content area scrolls; `keyboard` shows a working on-screen keyboard, `dark` a dark variant. Attributes and styling hooks: `components/device-frames.md`.
- If the user wants live controls for variants, add a tweaks panel (`references/claude-design/make-tweakable.md`). If the prototype needs to call a model, see `references/claude-design/claude-api-in-prototypes.md`.
- Follow the process in `references/claude-design/hi-fi-design.md`: design context first, an approved preview before the full build (`references/authoring/preview-contract.md`).

## Verify the interactions, not just the render

A screenshot proves the first screen paints. Also:

1. Read the console output from headless Chrome (`references/craft/headless-rendering.md`) and fix every error.
2. Walk each flow with the `browser` MCP tools (`navigate` to the `file://` path, `click`, `type_text`, `screenshot`) or a headless script, and confirm each step reaches its next state.
3. Show the user the path and the key screens as PNGs, and list the interactions to try, one line each.
