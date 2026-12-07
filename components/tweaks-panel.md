# tweaks-panel.js

`<tweaks-panel>`: a small floating card of live design controls. Plain
JavaScript, no React or other dependency, works from `file://` and http.
Hidden by default, so the design looks final; press `t` (or open the page
with `?tweaks`) to show it.

```html
<tweaks-panel storage-key="landing">
  <tweak-color  name="--accent" label="Accent" options="#2A6FDB,#D97757,#1F8A5B"></tweak-color>
  <tweak-range  name="--scale" min="0.8" max="1.3" step="0.05" value="1"></tweak-range>
  <tweak-select name="layout" options="split,stacked"></tweak-select>
  <tweak-toggle name="dark"></tweak-toggle>
</tweaks-panel>
<script src="tweaks-panel.js"></script>

<style>
  h1 { color: var(--accent); }
  body { font-size: calc(16px * var(--scale)); }
  html[data-layout="stacked"] .grid { grid-template-columns: 1fr; }
  html[data-dark] body { background: #111; color: #eee; }
</style>
```

## How values apply

- Name starting with `--`: set as a CSS custom property on `:root`
  (range values get their `unit`; toggles become `1`/`0`).
- Any other name: a `data-*` attribute on `<html>` (`layout` →
  `data-layout="stacked"`, camelCase → kebab-case). Toggles add or remove
  the bare attribute (`data-dark`).
- Values persist to `localStorage` (`tweaks:<storage-key>`, default the page
  path); only values that differ from the defaults are stored. They are
  applied as soon as the panel is defined, before it is opened.

## Controls

| Element | Attributes | UI |
|---|---|---|
| `<tweak-color>` | `name`, `label`, `options`, `labels`, `value`, `vars` | Swatches. An option like `#fff/#111/#d97757` is a palette; its colours go to the `vars` list (or `name`, `name-2`, `name-3`). No `options` → native colour picker. |
| `<tweak-range>` | `name`, `label`, `min`, `max`, `step`, `value`, `unit` | Slider with readout |
| `<tweak-select>` | `name`, `label`, `options`, `labels`, `value`, `as` | Segmented control for ≤3 short options, else a `<select>`; `as="select"` / `"segmented"` forces one |
| `<tweak-toggle>` | `name`, `label`, `value="true"` or `checked` | Switch |
| `<tweak-text>` | `name`, `label`, `value` | Text field |

`label` defaults to the humanised name. The default value is `value`, else
the first option, `min`, `false` or `""`. Controls added, removed or edited
later are picked up automatically.

**JSON instead of children**, in a `spec` attribute or a child
`<script type="application/json">`: an array of
`{ "type": "color|range|select|toggle|text", "name": …, … }` with the same
keys (options may be arrays), or `{ "controls": [...], "defaults": {...} }`.

**EDITMODE defaults:** keep the protocol's marker block and hand it over;
saved choices still win, Reset returns to it.

```js
const TWEAK_DEFAULTS = /*EDITMODE-BEGIN*/{"--accent":"#D97757","layout":"split"}/*EDITMODE-END*/;
document.querySelector('tweaks-panel').defaults = TWEAK_DEFAULTS;
```

## Panel attributes and API

- Attributes: `storage-key`, `label` (header text, default "Tweaks"),
  `key` (toggle key, default `t`), `open` (shown).
- `t` toggles unless typing in a field or holding a modifier; Escape inside
  the panel closes it. `?tweaks` in the URL opens it on load. The host
  messages `{type:'__activate_edit_mode'}` / `'__deactivate_edit_mode'`
  posted to the window also open/close it.
- Drag the header to move it (position saved, kept on screen); double-click
  the header to dock it bottom-right again. Reset restores defaults and
  clears saved values.
- Methods: `getTweaks()`, `setTweak(name, value)` (validated against the
  control; unknown names are stored and applied too), `reset()`, `open()`,
  `close()`, `toggle()`; properties `values`, `defaults`, `storageKey`.
- Event `tweakchange` (bubbles to `document` and `window`):
  `detail { values, name, value, reason }`, `reason` one of `init`,
  `change`, `reset`, `defaults`. `init` fires once after the page `load`
  event, so later scripts receive it.
- Styling: `--tweaks-bg`, `--tweaks-fg`, `--tweaks-muted`, `--tweaks-line`,
  `--tweaks-field`, `--tweaks-accent`, `--tweaks-on-accent`, `--tweaks-font`
  (dark values follow `prefers-color-scheme`). Hidden in print.

## Using it from React (no dependency)

Let the panel own the values and listen for `tweakchange`:

```jsx
function useTweakValues() {
  const panel = () => document.querySelector('tweaks-panel');
  const [t, setT] = React.useState(() => panel()?.getTweaks?.() ?? {});
  React.useEffect(() => {
    const on = (e) => setT(e.detail.values);
    window.addEventListener('tweakchange', on);
    return () => window.removeEventListener('tweakchange', on);
  }, []);
  return [t, (name, value) => panel().setTweak(name, value)];
}
```

Put `<tweaks-panel>` in the static HTML (outside the React root) so React
never re-renders it.

## Verified (Chrome headless + Playwright, `file://` and http)

- Hidden by default with no layout box; `t` opens and closes; `?tweaks`
  opens; the activate message opens.
- Accent swatch → `--accent: #D97757`; slider ArrowRight → `--scale: 1.05`;
  segmented `stacked` → `data-layout`; toggle → `data-dark`; palette →
  `--bg`, `--fg`, `--hi`.
- Typing "Hello there" (contains `t`) in a text control kept the panel open.
- `tweakchange` carried the full values object; `init` reached a listener in
  a later inline script.
- Reload: all values and the dragged position restored, panel closed.
- `setTweak('layout','bogus')` rejected with a console warning; Reset
  restored defaults and emptied storage.
- JSON spec in a `<script>` child plus `defaults` = EDITMODE block applied;
  4 options rendered as a `<select>`.
- No console errors on either origin.
