# device-frames.js

Four custom elements that draw device and window chrome in CSS around your
content: `<ios-frame>`, `<android-frame>`, `<macos-window>`,
`<browser-window>`. Plain JavaScript, no dependencies, no build step. Works
from `file://` and http.

```html
<style>ios-frame:not(:defined), browser-window:not(:defined) { visibility: hidden; }</style>

<ios-frame scale="0.75">
  <main style="padding:16px">Your screen</main>
</ios-frame>

<browser-window url="https://example.com/pricing" tab-title="Pricing" width="1200" height="760">
  <main>Your page</main>
</browser-window>

<script src="device-frames.js"></script>
```

Content goes in the default slot and sits inside a real scroll container
(`el.contentElement` returns it). Size attributes are in CSS pixels of the
*screen/window*, before `scale`; the element's layout box is the scaled size,
so scaled frames line up in flex and grid layouts.

## `<ios-frame>` and `<android-frame>`

| Attribute | Default | Effect |
|---|---|---|
| `width`, `height` | 390×844 (iOS), 412×915 (Android) | Screen size; the bezel is added around it |
| `scale` | `1` | Uniform scale of the whole device |
| `dark` | off | Dark screen, status bar and keyboard |
| `keyboard` | off | On-screen keyboard above the home indicator / nav bar |
| `fullbleed` | off | Content runs under the status bar and home indicator |
| `time` | `9:41` / `10:24` | Status-bar clock text |
| `battery` | `100` | 0–100; red at 20 or below |
| `nav="buttons"` | gesture bar | Android only: three-button navigation |

iOS draws a Dynamic-Island-style pill, side buttons and a home indicator.
Android draws a punch-hole camera and gesture handle. Status icons (signal,
wifi, battery) are inline SVG and CSS.

The keyboard is functional: tapping a key types into the focused `<input>`,
`<textarea>` or `contenteditable` inside the frame (shift is one-shot,
backspace deletes, return inserts a newline or submits the form). Each tap
first fires a cancelable `frame-key` event (`detail.key`); call
`preventDefault()` to handle keys yourself.

CSS custom properties (set on the element): `--frame-bezel`, `--frame-edge`,
`--frame-screen`, `--frame-fg`, `--frame-status-fg`, `--frame-home`,
`--frame-shadow`, `--frame-kb-bg`, `--frame-key`, `--frame-key-mod`,
`--frame-key-fg`, `--frame-font`; iOS `--frame-island`, Android
`--frame-accent`. Parts: `device`, `bezel`, `screen`, `status-bar`,
`content`, `keyboard`, `home-indicator` / `nav-bar`.

## `<macos-window>`

| Attribute | Default | Effect |
|---|---|---|
| `width`, `height` | 900×600 | Window size; live, re-read on change |
| `scale` | `1` | Uniform scale |
| `title` | empty | Title-bar text (note: `title` also gives a native hover tooltip; `window-title` sets the text without one) |
| `dark` | off | Dark appearance |
| `resizable` | off | Bottom-right grip; dragging updates `width`/`height` and fires `window-resize` |
| `sidebar-width` | `200` | Width of the sidebar column |

Slots: default (content), `sidebar` (a full-height source-list column; the
traffic lights sit over it), `toolbar` (right side of the title bar).

Properties: `--window-bg`, `--window-fg`, `--window-titlebar`,
`--window-title-fg`, `--window-border`, `--window-outline`, `--window-sidebar`,
`--window-close`, `--window-minimize`, `--window-zoom`, `--window-font`.

## `<browser-window>`

| Attribute | Default | Effect |
|---|---|---|
| `url` | `example.com` | Address bar; host shown strong, path dimmed; lock unless `http://` |
| `tab-title` | the host | Active tab label |
| `tabs` | none | Comma list of extra inactive tabs |
| `favicon` | grey square | Image URL for the active tab icon |
| `width`, `height`, `scale`, `dark`, `resizable` | 1200×760 | As for `macos-window` |

Properties: `--browser-tabstrip`, `--browser-toolbar`, `--browser-url`,
`--browser-fg`, `--browser-dim`, `--browser-border`, `--browser-hover`, plus
the `--window-*` set.

## Verified (Chrome 158 headless, `file://` and http)

- All four render with no console errors from either origin (CLI
  `--screenshot` and Playwright).
- Light and dark variants, keyboard on both phones, Android button nav,
  macOS sidebar slot, browser tabs and URL split.
- Keyboard typed into a focused input: `hel` + `l` `o` ⌫ ⇧`p` → `hellP`.
- Content scrolls: `contentElement.scrollTop = 400` stuck with 1399px of
  content in a 756px viewport.
- Resize grip: dragging 100×50px changed a 640×380 window to 740×430.
