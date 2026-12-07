# Make it tweakable

**When to use:** the user asks for live controls, variants they can flip between, or "make X adjustable"; or a design presents its options as one prototype with a switcher (`references/claude-design/hi-fi-design.md`, "Variations").

## What to expose

- If the user named what should be tweakable, expose exactly that.
- Otherwise pick a few high-impact values: a key colour or palette, a layout variant, a feature on/off, the headline copy. Three is usually right; one is not worth a panel, five starts to clutter (`references/authoring/tweaks-protocol.md`).
- Colours: offer 3–4 curated swatches or whole 2–5 colour palettes, never a free colour picker.
- Choices of 2–3 short options: a segmented control. Longer or more numerous options: a select.

## How it looks

- A small, quiet floating panel (bottom-right by default), styled to stay out of the design's way.
- **When tweaks are off, the panel is gone entirely**, not collapsed to a tab. The design must look finished without it.
- Changing a control updates the page immediately, with no reload.

## Building it

Use `<tweaks-panel>`, which ships with the skill:

```bash
cp <skill>/components/tweaks-panel.js <project>/tweaks-panel.js
```

`<skill>` is this skill's own folder; the full API is in `components/tweaks-panel.md`. It is plain JavaScript, loaded with an ordinary `<script src>`, so it works from disk in any page, React or not.

What the panel already does, so don't build it: it stays hidden until `t` is pressed (or the page is opened with `?tweaks`), so the design looks final by default; it applies each value as it changes; it saves only the values that differ from the defaults to `localStorage` and restores them on load, before the panel is opened; it has Reset, drag-to-move, and a native control per type (`<tweak-color>` swatches or palettes, `<tweak-select>` as a segmented control for up to three short options and a select above that, `<tweak-range>`, `<tweak-toggle>`, `<tweak-text>`).

How a value reaches the design depends on the control's `name`:
- a name starting with `--` becomes a CSS custom property on `:root`;
- any other name becomes a `data-*` attribute on `<html>` (`showPromo` → `data-show-promo`; a toggle adds or removes the bare attribute).

So drive styling through custom properties and `[data-…]` selectors, and one value change restyles everything that depends on it.

Keep every default in one JSON block between markers, keyed by the control names, and hand it to the panel, so the values can be read back and frozen later:

```html
<tweaks-panel storage-key="checkout">
  <tweak-color  name="--accent" label="Accent" options="#c2552d,#2b5fb8,#227a52,#6b4fd6"></tweak-color>
  <tweak-select name="layout" options="split,stacked"></tweak-select>
  <tweak-toggle name="showPromo" label="Promo banner"></tweak-toggle>
  <tweak-text   name="headline"></tweak-text>
</tweaks-panel>
<script src="tweaks-panel.js"></script>
<script>
  const TWEAK_DEFAULTS = /*EDITMODE-BEGIN*/{
    "--accent": "#c2552d",
    "layout": "split",
    "showPromo": true,
    "headline": "Pay in one step"
  }/*EDITMODE-END*/;
  document.querySelector('tweaks-panel').defaults = TWEAK_DEFAULTS;

  // Copy text has no CSS hook: put it into the page on every change.
  addEventListener('tweakchange', (e) => {
    document.querySelector('h1').textContent = e.detail.values.headline;
  });
</script>
<style>
  .cta { background: var(--accent); }
  html[data-layout="stacked"] .checkout { grid-template-columns: 1fr; }
  html:not([data-show-promo]) .promo { display: none; }
</style>
```

The block must be valid JSON (double-quoted keys and strings). Saved choices win over it; Reset returns to it.

What is left for you:
- Pick the controls and give each colour control `options` (swatches or `#bg/#fg/#accent` palettes). Without `options`, `<tweak-color>` falls back to a free colour picker, which this guide rules out.
- Wire anything CSS can't reach (copy text, a chart's data, a React prop) from the `tweakchange` event, whose `detail.values` holds every current value. It fires once at start-up (`reason: 'init'`, after the page's `load` event) and on every change, so one listener covers both.
- Give the panel a `storage-key` unique to the page when several pages share a path.
- In a React page, put `<tweaks-panel>` in the static HTML outside the React root and read values with the small `useTweakValues()` hook in `components/tweaks-panel.md`, which listens for `tweakchange` and calls `setTweak`.
- Build a custom control only when none of the five types fits; set its value with `panel.setTweak(name, value)` so it persists like the others.

## Hand-over

- Tell the user how to open the panel (`t`, or the `?tweaks` URL) and list each control in one line.
- When the user settles on values, those become the new defaults: read them back (`panel.getTweaks()`, or the `tweaks:<storage-key>` entry in `localStorage`), update the EDITMODE block, and record them in the preview contract (`references/authoring/preview-contract.md`, "Tokens").
