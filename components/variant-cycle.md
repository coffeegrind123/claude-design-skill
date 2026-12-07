# variant-cycle.js

`VariantCycle`: keyboard cycling through design variants, for exploring fonts,
palettes, imagery treatments and whole layouts in place. Plain JavaScript, no
dependency, works from `file://` and http.

The point: instead of asking "which font?" in chat, or showing static option
cards, the user looks at the real page and presses a key. Each press restyles the
page, and a small label at the bottom names the current option. The user's
choice survives page changes, so one key can step between layout files while
the font and palette stay put.

```html
<script src="variant-cycle.js"></script>
<script>
  VariantCycle.init({
    storageKey: 'landing',                       // shared by every file of the exploration
    axes: [
      { key: 'f', name: 'font',  label: 'Font',    options: [['grotesk', 'Grotesk'], ['serif', 'Serif + sans'], ['mono', 'Mono display']] },
      { key: 'c', name: 'theme', label: 'Palette', options: [['ink', 'Ink + yellow'], ['slate', 'Slate + red'], ['carbon', 'Carbon + lime']] },
      { key: 'b', name: 'art',   label: 'Imagery', options: [['natural', 'Natural'], ['toned', 'Toned to palette']] }
    ],
    pages: { key: 'm', label: 'Layout', list: [['a-split.html', 'A Split'], ['b-tiles.html', 'B Tiles'], ['c-spotlight.html', 'C Spotlight']] }
  });
</script>

<style>
  :root, html[data-font="grotesk"] { --display: "Space Grotesk"; --ui: "Space Grotesk"; }
  html[data-font="serif"]          { --display: "Newsreader";    --ui: "Public Sans"; }
  :root, html[data-theme="ink"]    { --bg: oklch(0.15 0.008 265); --accent: oklch(0.88 0.17 95); }
  html[data-theme="slate"]         { --bg: oklch(0.155 0.01 245);  --accent: oklch(0.64 0.21 24); }
  html[data-art="toned"] .art::before { content: ""; position: absolute; inset: 0; background: var(--tone); mix-blend-mode: color; }
</style>
```

Load it in `<head>` so `data-*` is set before first paint.

## Keys

| Key | Does |
|---|---|
| an axis key (`f`, `c`, ...) | next option on that axis; the label shows `n/total` and the name |
| Shift + key | previous option |
| the pages key (`m`) | opens the next file in `pages.list`, keeping the query string; the label appears on arrival |
| `?` | shows the key legend |

Keys are ignored while an input, select, textarea or contenteditable has focus,
and with Ctrl, Cmd or Alt held.

## State

- `<html data-<axis>="<value>">` for every axis. CSS keys off those attributes.
- `localStorage['variant-cycle:<storageKey>']` holds the current choices as JSON,
  so all files with the same `storageKey` agree.
- URL parameters override storage: `page.html?font=serif&theme=slate`. Use them
  to render every combination headlessly.
- The first option of each axis is the default. To freeze a choice, move it to
  the front of its list (and mark it "(chosen)" in its label).
- `variantchange` fires on `<html>` with the current choices in `detail`.
- `init` returns `{ get(name), set(name, value) }`.

## Pairing with font sets

Font candidates differ in width and case. Give each set its own display
treatment so the comparison is fair:

```css
html[data-font="exo"] { --display: "Exo 2"; --d-w: 800; --d-case: uppercase; --d-style: italic; --d-scale: .92; }
.d { font-family: var(--display); font-weight: var(--d-w); text-transform: var(--d-case); font-style: var(--d-style); }
h1.d { font-size: calc(56px * var(--d-scale)); }
```

## Verified

Chrome headless (`--headless=new`) from `file://`: defaults applied before
paint, `?font=` overrides storage, Shift steps backwards, the choice persists
across reloads, and the label renders.
