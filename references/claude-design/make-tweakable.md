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

Keep every default in one JSON block between markers, so the values can be read back and frozen later:

```js
const TWEAK_DEFAULTS = /*EDITMODE-BEGIN*/{
  "accent": "#c2552d",
  "layout": "split",
  "showPromo": true,
  "headline": "Pay in one step"
}/*EDITMODE-END*/;
```

The block must be valid JSON (double-quoted keys and strings).

**With the starter.** `cp starter-components/tweaks-panel.jsx` into the project and paste its contents into an inline `<script type="text/babel">` placed after React and Babel and before the app script (Babel cannot fetch `src` files from `file://`). It provides `useTweaks(defaults)` returning `[values, setTweak]`, the `TweaksPanel` shell, and controls `TweakSection`, `TweakRow`, `TweakSlider`, `TweakToggle`, `TweakRadio`, `TweakSelect`, `TweakText`, `TweakNumber`, `TweakColor`, `TweakButton`. Build a custom control inside the panel when none of these fit.

The starter expects an outer editor to open it and to store edits, and a page opened from disk has neither. Add both yourself:

```jsx
const STORE = 'tweaks:checkout';
const saved = JSON.parse(localStorage.getItem(STORE) || '{}');
const START = { ...TWEAK_DEFAULTS, ...saved };

// setTweak fires a 'tweakchange' event with the changed keys; keep them.
window.addEventListener('tweakchange', (e) => {
  const prev = JSON.parse(localStorage.getItem(STORE) || '{}');
  localStorage.setItem(STORE, JSON.stringify({ ...prev, ...e.detail }));
});

// The panel opens on a window message. Open it with "t" or ?tweaks in the URL.
const openTweaks = () => window.postMessage({ type: '__activate_edit_mode' }, '*');
document.addEventListener('keydown', (e) => {
  if (e.key === 't' && !e.target.closest('input, textarea, select')) openTweaks();
});
if (new URLSearchParams(location.search).has('tweaks')) setTimeout(openTweaks, 0);

function App() {
  const [t, setTweak] = useTweaks(START);
  return (
    <main style={{ '--accent': t.accent }} data-layout={t.layout}>
      <h1>{t.headline}</h1>
      {t.showPromo && <PromoBanner />}
      <TweaksPanel>
        <TweakColor label="Accent" value={t.accent}
          options={['#c2552d', '#2b5fb8', '#227a52', '#6b4fd6']}
          onChange={(v) => setTweak('accent', v)} />
        <TweakRadio label="Layout" value={t.layout} options={['split', 'stacked']}
          onChange={(v) => setTweak('layout', v)} />
        <TweakToggle label="Promo banner" value={t.showPromo}
          onChange={(v) => setTweak('showPromo', v)} />
        <TweakText label="Headline" value={t.headline}
          onChange={(v) => setTweak('headline', v)} />
      </TweaksPanel>
    </main>
  );
}
```

Drive styling through CSS custom properties and data attributes as above, so one value change restyles everything that depends on it.

**Without the starter** (folder absent, or a page without React): build the pill and panel by hand following `references/authoring/tweaks-protocol.md`: same EDITMODE block, values applied as CSS custom properties, persisted to `localStorage`, hidden when off.

## Hand-over

- Tell the user how to open the panel (the key and the `?tweaks` URL) and list each control in one line.
- When the user settles on values, those become the new defaults: update the EDITMODE block, and record them in the preview contract (`references/authoring/preview-contract.md`, "Tokens").
