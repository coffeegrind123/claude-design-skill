# Starter components: standalone usage

`starter-components/` (at the skill root) holds ten ready-made building
blocks from Claude Design: four web components and six React/JSX files.
The folder is **local-only and gitignored**, so it may be absent. Check
before relying on it:

```sh
ls starter-components/ 2>/dev/null
cp starter-components/<file> <project>/      # copy next to the HTML that uses it
```

Never edit the originals; copy the file into the project and edit the copy
if needed. Every component below has a FALLBACK for when the folder is
missing.

They were written for a hosted editor that wraps the page in an iframe.
Standalone (a plain file opened in a browser), the hosted parts become
**host-only features (no effect standalone)**. Messages the components post
"to the parent" go to the page itself when there is no parent, so nothing
breaks; nothing receives them either. Measured behaviour is below.

## How the measurements were made

Each component got a minimal harness page, rendered in Chrome 158 headless
(CLI screenshots plus Playwright for keys, clicks and drops), over both
`http://localhost` (`python3 -m http.server`) and `file://`.

| Kind | `file://` | `http://` |
|---|---|---|
| Web components (`<script src="x.js">`) | works | works |
| JSX (`<script type="text/babel" src="x.jsx">`) | **fails** | works |

Babel standalone loads `src=` JSX with an XHR, and Chrome blocks XHR from
`file://`:

```
Access to XMLHttpRequest at 'file:///.../ios-frame.jsx' from origin 'null'
has been blocked by CORS policy ...
Uncaught ReferenceError: IOSDevice is not defined
```

For a JSX deliverable the user will open from disk, do one of:
- serve it (`python3 -m http.server`, then open `http://localhost:8000/x.html`), or
- **inline** the component: paste the `.jsx` body into an inline
  `<script type="text/babel">` block placed before your app's block.
  Inline Babel blocks need no fetch, so `file://` works.

All JSX components need these three tags, from
`references/authoring/react-babel.md`, before any `text/babel` script:

```html
<script src="https://unpkg.com/react@18.3.1/umd/react.development.js" integrity="sha384-hD6/rw4ppMLGNu3tX5cjIb+uRZ7UkRJ6BPkLpg4hAu/6onKUg4lLsHAs9EBPT82L" crossorigin="anonymous"></script>
<script src="https://unpkg.com/react-dom@18.3.1/umd/react-dom.development.js" integrity="sha384-u6aeetuaXnQ38mYT8rp6sbXaQe3NL9t+IBXmnYxwkUI2Hw4bsp2Wvmx4yRQF1uAm" crossorigin="anonymous"></script>
<script src="https://unpkg.com/@babel/standalone@7.29.0/babel.min.js" integrity="sha384-m08KidiNqLdpJqLq95G/LEi8Qvjl/xUYll3QILypMoQ65QorJ9Lvtp2RXYGBFj1y" crossorigin="anonymous"></script>
```

Each JSX file puts its exports on `window`, so later Babel blocks can use
them by bare name.

## Summary

| Component | Standalone | Main caveat |
|---|---|---|
| `deck-stage.js` | yes | Rail edits are in memory only; no built-in fullscreen |
| `doc-page.js` | yes | None found; PDF output verified (Letter and A4) |
| `image-slot.js` | partially | Drops are not saved; hover/reframe controls hidden |
| `three-d-stage.js` | yes | Needs the three.js import map; headless needs SwiftShader |
| `tweaks-panel.jsx` | partially | Panel stays hidden until you open it yourself; no persistence |
| `animations-v3.jsx` | yes (http) | Export-video button does nothing |
| `ios-frame.jsx` | yes (http) | Babel `src` needs a server |
| `android-frame.jsx` | yes (http) | Babel `src` needs a server |
| `macos-window.jsx` | yes (http) | Babel `src` needs a server |
| `browser-window.jsx` | yes (http) | Babel `src` needs a server |

---

## deck-stage.js — slide deck shell

**Purpose.** A `<deck-stage>` custom element. Each direct child element is
one slide, laid out on a fixed design canvas (1920×1080 by default) and
scaled to fit the window with letterboxing. It provides keyboard
navigation, a slide counter overlay, a left thumbnail rail, and print
output with one slide per page.

**When to use.** Any presentation or pitch deck delivered as HTML.

```html
<style>
  deck-stage:not(:defined) { visibility: hidden; }
  deck-stage > section { background: #f6f4ef; color: #1d1b16; padding: 120px; }
</style>
<deck-stage width="1920" height="1080">
  <section data-label="Cover"><h1>Quarterly review</h1></section>
  <section data-label="Numbers"><h2>Revenue up 18%</h2></section>
</deck-stage>
<script src="deck-stage.js"></script>
```

**Measured standalone.**
- Works on `file://` and http, with no external dependencies.
- Arrow keys, Home and End, and number keys change slides. A
  `slidechange` event (detail: `index`, `previousIndex`, `total`, `slide`,
  `reason`) fires on init and on every change.
- A `#N` hash (1-based) on load opens slide N, and navigation keeps the
  hash in step.
- The thumbnail rail **shows by default** standalone, taking about 190px
  on the left. Add the `no-rail` attribute for a clean presentation view;
  it also hides on viewports 640px wide or narrower.
- Rail actions (right-click: Skip / Move / Duplicate / Delete; drag to
  reorder) change the live DOM only. A duplicated slide was gone after a
  reload. Nothing is written to the file.
- Presenting mode, preview mode and speaker-notes sync depend on the host.
  Standalone, use the browser's own fullscreen (F11). The deck has no
  fullscreen key.
- The stage's shadow host sets white text on black. **Give slides an
  explicit `color` and `background`**, or headings render white on a light
  slide (seen in the first harness).
- Don't set `position`, `width` or `height` on slide elements; the
  component positions them.
- Print layout: in print media all slides become visible, one per page.
  Verified: a 3-slide deck printed with headless `--print-to-pdf` as 3
  pages of 1440×810 pt. (Headless print can hang when the machine is low
  on memory; a plain control page hangs the same way, so free memory
  before blaming the page.)

**FALLBACK (folder absent).** Use the html-ppt runtime at
`references/design-templates/html-ppt/assets/runtime.js` (plain JS, no
dependencies). Its contract:
- Markup: a `.deck` wrapper containing `section.slide` children. The
  runtime toggles `.is-active` (and `.is-prev` on earlier slides).
- CSS: link `assets/base.css` (sizes `.deck` and `.slide` to the viewport
  and includes print rules) plus one theme from `assets/themes/`. The
  runtime does no canvas scaling; slides are viewport-sized.
- Keys: arrows, Space, PgUp and PgDn, Home and End. `F` fullscreen, `S`
  presenter window (notes and timer, synced over BroadcastChannel), `N`
  notes drawer, `O` overview grid, `T` theme cycle (reads `data-themes`
  on `<body>`).
- Deep link `#/N`. Speaker notes go in a `.notes` element inside each
  slide. `data-title` names a slide for the overview. Entrance effects use
  `data-anim="fade-up"` and similar (requires
  `assets/animations/animations.css`). `.counter[data-to]` counts up.

```html
<link rel="stylesheet" href="assets/base.css">
<link rel="stylesheet" href="assets/themes/minimal-white.css">
<div class="deck">
  <section class="slide" data-title="Cover"><h1>Quarterly review</h1>
    <div class="notes">Open with the headline number.</div></section>
  <section class="slide" data-title="Numbers"><h2>Revenue up 18%</h2></section>
</div>
<script src="assets/runtime.js"></script>
```

Copy `assets/` next to the deck. `templates/deck.html` is a working
example.

---

## doc-page.js — printable document shell

**Purpose.** A `<doc-page>` element that shows a document on screen as a
paper sheet over a desk background and owns the print CSS (page box,
margins, page breaks, running header and footer).

**When to use.** Reports, memos, letters, résumés, one-pagers, posters,
certificates: anything meant to be printed or saved as PDF.

Two layouts. Pick one per document; don't mix them:

```html
<!-- Flowing: one text flow, the browser paginates at print time -->
<style>doc-page:not(:defined){visibility:hidden}</style>
<doc-page margin="0.75in">
  <div slot="header">Acme · Internal</div>
  <h1>Quarterly memo</h1>
  <p>Body text…</p>
</doc-page>
<script src="doc-page.js"></script>

<!-- Fixed pages: one section.page per sheet, overflow is clipped -->
<doc-page size="a4">
  <section class="page">…page one layout…</section>
  <section class="page">…page two layout…</section>
</doc-page>
<script src="doc-page.js"></script>
```

Attributes: `size` (letter | a4 | legal), `orientation="landscape"`,
`margin` (flowing only), `width`/`height` for an explicit physical size,
`content-width`/`content-height` to scale a fixed design onto the sheet.

**Measured standalone.**
- Works on `file://` and http, with no dependencies and no console errors.
- The flowing doc rendered as a single sheet with its header slot. Fixed
  pages rendered as separate page cards at A4 proportion.
- It injects a few `<meta>` tags so a host can choose paper size at
  export; standalone these do nothing (host-only, no effect standalone).
  The print CSS itself is plain `@page`/`@media print` and works in any
  browser's Print dialog. Verified with headless `--print-to-pdf`:
  flowing documents on Letter, and on A4 with `@page { size: A4 }`.
- Don't write your own `@page` rule, don't set width or height on
  `.page`, and avoid `vh`/`vw` and `position: fixed` in content.

**FALLBACK.** Plain HTML with print CSS:

```html
<style>
  @page { size: letter; margin: 0.75in; }
  body { max-width: 7in; margin: 0 auto; font: 11pt/1.5 Georgia, serif; }
  @media screen { html { background: #eee; } body { background: #fff; padding: 0.75in; margin: 24px auto; box-shadow: 0 2px 12px #0002; } }
  h1, h2, h3 { break-after: avoid; }
  figure, table, pre, .card { break-inside: avoid; }
  p, li { orphans: 3; widows: 3; }
  .page { width: 8.5in; height: 11in; overflow: hidden; break-after: page; }  /* fixed-page layouts */
</style>
```

---

## image-slot.js — image placeholder

**Purpose.** An `<image-slot>` element: a shaped placeholder box (rect,
rounded, circle, pill, or any `clip-path` via `mask`) that shows a `src`
photo or an empty "drop an image" state.

**When to use.** In mockups, decks and pages, wherever an image belongs
but the real asset is not chosen yet.

```html
<image-slot id="hero" style="width:800px;height:450px" shape="rounded" radius="20"
            placeholder="Hero photo"></image-slot>
<image-slot id="avatar" style="width:120px;height:120px" shape="circle"
            src="team/ana.jpg"></image-slot>
<script src="image-slot.js"></script>
```

Without an explicit size the slot fills its parent. In normal flow it
falls back to full width at 3:2. Give each slot a distinct `id`. Unsplash
`src` URLs require a `credit` attribute; without one the slot shows an
error tile instead of the photo.

**Measured standalone: partially.**
- Rendering works on both `file://` and http: empty slots draw a dashed
  box with an icon and caption, `src` images display with `fit`, and
  shapes clip correctly.
- Dropping an image file onto a slot **does show it**, but only in memory.
  Saving drops needs the host, so a reload clears them (host-only, no
  effect standalone).
- The hover and reframe (pan or zoom) controls and the "click to browse"
  hint are hidden, because those controls only appear inside the host.
- On load it fetches a sibling `.image-slots.state.json`. Over http that
  gives a harmless 404. On `file://` it logs:
  `Access to fetch at 'file:///…/.image-slots.state.json' from origin 'null' has been blocked by CORS policy`.
  Harmless, but noisy.
- Takeaway: standalone it is a styled placeholder or framed image, not an
  editor. Ship real images through `src`.

**FALLBACK.** A dashed box with a label:

```html
<div class="img-slot" style="width:800px;height:450px">Hero photo · 16:9</div>
<style>
  .img-slot { display:grid; place-items:center; border:1.5px dashed #9993; border-radius:16px;
              background:#f4f4f4; color:#777; font:13px system-ui; }
  .img-slot.circle { border-radius:50%; }
</style>
```

To show a real image, replace the box with
`<img src=… style="width:…;height:…;object-fit:cover;border-radius:…">`.

---

## three-d-stage.js — 3D object viewer and exporter

**Purpose.** A `<three-d-stage>` element. It creates a three.js renderer
with studio lighting, a soft ground shadow and orbit controls, frames the
camera to your object automatically, and has buttons that download the
object as OBJ+MTL or GLB.

**When to use.** Showing or delivering a 3D model built in code.

Put the pinned import map from
`new/claude-design/skills/3d-object/SKILL.md` in `<head>` (three@0.184.0
with OrbitControls, OBJExporter and GLTFExporter, plus SRI hashes), then:

```html
<style>three-d-stage:not(:defined){visibility:hidden}</style>
<three-d-stage name="mug" autorotate></three-d-stage>
<script src="three-d-stage.js"></script>
<script type="module">
  const stage = document.querySelector('three-d-stage');
  const { THREE } = await stage.ready;
  const mug = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.1, 48),
                              new THREE.MeshStandardMaterial({ color: '#d97757', name: 'glaze' }));
  body.name = 'body';
  mug.add(body);
  stage.setObject(mug);
</script>
```

Attributes: `name` (download file name), `background`, `autorotate`. Model
in meters, y-up, centred on the origin. Keep metalness low (around 0.3),
because there is no environment map to reflect.

**Measured standalone.**
- Works on `file://` and http. The unpkg modules load cross-origin with
  SRI from both, and `THREE.REVISION` reported `184`.
- "Download GLB" produced a real download (`cube.glb`).
- After an export it posts a notification to the parent window; that is
  telemetry only (host-only, no effect standalone).
- **Headless verification pitfall:** with `--disable-gpu` the canvas
  painted only the background colour. The cube appeared once Chrome ran
  with `--enable-unsafe-swiftshader --use-angle=swiftshader`. A control
  page using plain three.js behaved the same way, so this is the headless
  GPU setup, not the component.
- Harmless console warning: `PCFSoftShadowMap has been deprecated`.
- Requires network access for the CDN.

**FALLBACK.** Plain three.js using the same import map: `WebGLRenderer`
(set `antialias`, `shadowMap.enabled`), a `HemisphereLight` plus a
directional key light that casts shadows, a ground plane with
`ShadowMaterial`, and `OrbitControls`. Fit the camera to the
`Box3().setFromObject(model)` bounds and render in a
`requestAnimationFrame` loop. For download, run
`new GLTFExporter().parse(model, buf => save(new Blob([buf])), err => {}, { binary: true })`
and trigger an `<a download="model.glb">` click on an object URL.

---

## tweaks-panel.jsx — live design controls

**Purpose.** The `useTweaks(defaults)` hook plus a floating `TweaksPanel`
with ready-made controls: `TweakSection`, `TweakSlider`, `TweakToggle`,
`TweakRadio`, `TweakSelect`, `TweakText`, `TweakNumber`, `TweakColor`
(swatches or whole palettes), and `TweakButton`.

**When to use.** When the user wants live knobs (colour, size, density,
dark mode) on a prototype.

```html
<script type="text/babel" src="tweaks-panel.jsx"></script>
<script type="text/babel">
  const DEFAULTS = /*EDITMODE-BEGIN*/{"size":32,"accent":"#2A6FDB","dark":false}/*EDITMODE-END*/;
  function App() {
    const [t, setTweak] = useTweaks(DEFAULTS);
    return (
      <main style={{ fontSize: t.size, color: t.accent, background: t.dark ? '#111' : '#fff' }}>
        Hello
        <TweaksPanel>
          <TweakSlider label="Size" value={t.size} min={12} max={64} unit="px" onChange={v => setTweak('size', v)} />
          <TweakColor label="Accent" value={t.accent} options={['#2A6FDB', '#D97757', '#1F8A5B']} onChange={v => setTweak('accent', v)} />
          <TweakToggle label="Dark" value={t.dark} onChange={v => setTweak('dark', v)} />
        </TweaksPanel>
      </main>
    );
  }
  ReactDOM.createRoot(document.getElementById('root')).render(<App />);
  // Standalone there is no host toolbar; open the panel yourself:
  window.postMessage({ type: '__activate_edit_mode' }, '*');
</script>
```

**Measured standalone: partially.**
- Over http the app rendered and the panel code loaded without errors.
- **The panel stays hidden** (it renders nothing) until it receives an
  activate message, which normally comes from the host's toolbar.
  Standalone, nothing sends it. Posting
  `window.postMessage({type:'__activate_edit_mode'}, '*')` from the page
  opened it (verified). Wire that to a key or button if users need to
  toggle it, and post `{type:'__deactivate_edit_mode'}` to close it. The
  panel's own close button hides it as well.
- `setTweak` updates React state live, but writing values back into the
  `EDITMODE` block in the file is host-only (no effect standalone). Values
  reset on reload. Persist them yourself (for example to `localStorage`)
  if they need to stick.
- On `file://` with `src=` it fails (`ReferenceError: useTweaks is not
  defined`). Serve it or inline it.

**FALLBACK.** Follow `references/authoring/tweaks-protocol.md`: a fixed
bottom-right panel that drives CSS custom properties, keeps the
`EDITMODE-BEGIN/END` JSON defaults block, saves to `localStorage`, and
offers about three knobs.

---

## animations-v3.jsx — timeline animation engine

**Purpose.** A React engine for video-like motion. `<CompositionStage>`
holds a fixed-size stage (scaled to fit) with a playback bar (play/pause,
restart, scrubber, time). Your single component reads
`useComposition()` → `{ T, CUES, … }` and draws everything from the
authored time `T`. Helpers: `animate({from,to,start,end,ease})(T)`,
`interpolate`, `Easing.*`, `clamp`, `<Shot from to>` for hard cuts, and
`<Captions items>`.

**When to use.** Motion pieces, animated explainers, logo reveals, and
anything with scenes on a timeline.

```html
<script>window.OM_SCENES = '[{"name":"Intro","dur":2,"desc":"Title fades in"},{"name":"Grow","dur":3,"desc":"Bar extends"}]';</script>
<script>window.OM_PLAYBACK = '{"mode":"loop"}';</script>
<!-- React + ReactDOM + Babel tags here -->
<script type="text/babel" src="animations-v3.jsx"></script>
<script type="text/babel">
  function Piece() {
    const { T, CUES } = useComposition();
    const fade = animate({ from: 0, to: 1, start: CUES.Intro, end: CUES.Intro + 1, ease: Easing.easeOutCubic })(T);
    const w = animate({ from: 0, to: 900, start: CUES.Grow, end: CUES.Grow + 2 })(T);
    return (
      <div style={{ position: 'absolute', inset: 0, background: '#f6f4ef' }}>
        <h1 style={{ opacity: fade, margin: 120, font: '96px Georgia' }}>Launch</h1>
        <div style={{ position: 'absolute', left: 120, top: 520, height: 80, width: w, background: '#d97757' }} />
      </div>
    );
  }
  ReactDOM.createRoot(document.getElementById('root')).render(
    <CompositionStage width={1920} height={1080} scenes={window.OM_SCENES} playback={window.OM_PLAYBACK}>
      <Piece />
    </CompositionStage>);
</script>
```

The scene list is a JSON **string** in a plain inline `<script>` (not
Babel). `CUES.<name>` is the start time of each scene. Compute every
visible value from `T`, never from your own timers or effects.

**Measured standalone.**
- Over http it plays, loops, scrubs and shows captions (verified mid-play
  at 0:03.28 of 0:05.00 with the bar partly grown).
- The **Export video** button is visible but only messages the host
  (host-only, no effect standalone). For a video file, record the screen
  or use a frame-capture pipeline.
- Scene retiming from a host timeline is host-only. Standalone, `dur` in
  the scene list is the timing.
- The playhead position is saved to `localStorage`, so a reload resumes
  where it left off rather than at 0.
- On `file://` with `src=` it fails (`ReferenceError: CompositionStage is
  not defined`). Serve it or inline it.
- The watercolor-related exports need an extra kit script that is not in
  this folder. Ignore them.

**FALLBACK.** A `requestAnimationFrame` timeline as in
`references/authoring/animations.md`: keep `t = (now - start) / 1000`
(modulo the total for looping), derive every property from `t` with small
`lerp`/`ease` helpers and a scene table of `{name, start, dur}`, and add a
play/pause button and an `<input type="range">` scrubber that sets `t`.

---

## Device and window frames

Four JSX files, each exporting a wrapper plus parts. No assets and no
dependencies beyond React. Verified over http; all four fail on `file://`
with `src=` (`ReferenceError: IOSDevice is not defined` and the same for
the others). Serve them or inline them.

| File | Wrapper and main props | Other exports |
|---|---|---|
| `ios-frame.jsx` | `<IOSDevice title dark keyboard>` (iPhone bezel, Dynamic Island, status bar, home indicator) | IOSStatusBar, IOSNavBar, IOSGlassPill, IOSList, IOSListRow, IOSKeyboard |
| `android-frame.jsx` | `<AndroidDevice title large keyboard dark>` (Material 3 phone, punch-hole, gesture bar) | AndroidStatusBar, AndroidAppBar, AndroidListItem, AndroidNavBar, AndroidKeyboard |
| `macos-window.jsx` | `<MacWindow width height title sidebar={<MacSidebar>…</MacSidebar>}>` | MacSidebar, MacSidebarItem (`label`, `selected`), MacSidebarHeader, MacToolbar, MacGlass, MacTrafficLights |
| `browser-window.jsx` | `<ChromeWindow width height url>` (dark Chrome tab strip and URL bar) | ChromeTabBar, ChromeToolbar, ChromeTab, ChromeTrafficLights |

```html
<script type="text/babel" src="ios-frame.jsx"></script>
<script type="text/babel">
  ReactDOM.createRoot(document.getElementById('root')).render(
    <IOSDevice title="Settings"><div style={{ padding: 20 }}>Your screen</div></IOSDevice>);
</script>
```

**When to use.** To present a mobile screen or desktop UI in realistic
chrome (mockups, marketing shots, decks). They have no host features, so
they are fully standalone once served.

**FALLBACK.** A simple CSS bezel:

```html
<div class="phone"><div class="screen">…</div></div>
<style>
  .phone { width: 390px; height: 844px; border-radius: 54px; padding: 12px; background: #111;
           box-shadow: 0 30px 80px #0004; }
  .screen { width: 100%; height: 100%; border-radius: 42px; overflow: hidden; background: #fff; position: relative; }
  .screen::before { content: ""; position: absolute; top: 11px; left: 50%; translate: -50%;
                    width: 120px; height: 34px; border-radius: 20px; background: #000; }
  .window { border-radius: 12px; overflow: hidden; box-shadow: 0 20px 60px #0003; background: #fff; }
  .window > .bar { height: 38px; background: #ececec; display: flex; gap: 8px; align-items: center; padding: 0 14px; }
  .window > .bar i { width: 12px; height: 12px; border-radius: 50%; background: #ff5f57; }
  .window > .bar i:nth-child(2) { background: #febc2e; } .window > .bar i:nth-child(3) { background: #28c840; }
</style>
```

For the window variant use
`<div class="window"><div class="bar"><i></i><i></i><i></i></div>…</div>`,
and put a URL pill in the bar for a browser.
