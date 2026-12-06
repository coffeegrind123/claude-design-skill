# Animated video

**When to use:** the user wants a motion piece, explainer video, product walkthrough animation, or any timeline-driven animation delivered as HTML and, usually, as an MP4.

The deliverable is an HTML page that plays a fixed-aspect animation (16:9 or 9:16, decided up front) with play/pause and a scrubber, built so it can be rendered frame by frame into a video file. Use the project's or brand's palette; if there is none, pick one deliberately (`references/craft/color.md`).

## Story first

- Before building anything, work out the arc: what the viewer should take away, the tension, the characters or objects that carry it. Put a short outline (scenes, a sentence each, rough seconds) in front of the user with `AskUserQuestion` before writing code.
- Apply the classic animation principles: anticipation, easing, follow-through, overlap, exaggeration.
- Open each scene with an establishing shot, then move in on the action: a hard cut, a slow Ken Burns push, or a camera that follows a cursor. Prefer showing over captioning; use titles only when they are needed.
- Put things in a setting. An element should sit on a background, inside an app window, on a phone screen; not hang in empty space.
- In a short piece a scene is usually one shot or a few shots in one place. It can also be a "slide": text or graphics that build and get emphasised. Choose the shot per scene: a slow zoom from wide to the detail, quick cuts between two things in tension, tracking a moving cursor or a line on a chart.
- Keep something moving at all times (camera drift, a slow scale, a build, a transition). A fully static frame looks broken, except for a deliberate held beat. Images in particular always pan, zoom, or have something appearing over them.
- Leave reading time. Any text or image needs a few seconds on screen before the next thing replaces it.
- Cursor or pointer walkthroughs: zoom in on the pointer and follow it with a damped camera (Screen Studio style). Get target positions from refs on the real elements (`getBoundingClientRect()` via a ref), never from guessed coordinates.

Animations are a lot of code: build a reusable component per visual element and per section, and expect to iterate on timing.

## Engine: the animations-v3 starter

For any piece whose main content is the animation, start from the continuous-composition engine. Skip it only for a small animated accent inside a non-animation design, or when the user asks you not to use it.

```bash
cp starter-components/animations-v3.jsx <project>/animations-v3.jsx
```

Read its usage block before writing anything. Load it after React and Babel (`references/authoring/react-babel.md`) by pasting its contents into an inline `<script type="text/babel">` ahead of the piece's own script: Babel standalone fetches `src` files with XHR, which Chrome refuses on `file://`. (A `src` reference works only when the page is served, e.g. `python3 -m http.server`.) Do not load an older animations engine next to it: they define the same window globals and the last one loaded wins. A project already built on an older engine stays on it.

What it gives you: `<CompositionStage>`, `useComposition()` returning `{T, CUES, ...}`, `<Shot>`, `<Captions>`, an `Easing` set, and `interpolate()` / `animate()` / `clamp()`. The whole piece is a single element tree rendered from one authored clock, so elements carry across section boundaries by plain interpolation; nothing mounts or unmounts when a section changes.

Follow the authoring contract in the usage block: the scene list and playback mode are JSON string literals in a plain inline `<script>` of the main HTML file (not a Babel script, not a separate `.jsx`), each scene with `name`, `dur` and a one-sentence `desc`, passed unchanged into `<CompositionStage>`, which wraps one component: the entire piece. The engine derives the cue table from that list, so the list is the only place structure is defined.

### Cue-first discipline

1. Write the scene list first; it is the outline. Drive every motion from `T` and `CUES.<Section>` (authored seconds). Never from your own clock or wall time.
2. Splitting each section into its own component is fine, yet all of them stay rendered for the whole piece, positioned in time by their cues. No conditional mounting per section. An element that crosses a boundary is just a tween whose start and end sit on either side of the cue, for example `animate({from: 0, to: 1, start: CUES.Build - 0.4, end: CUES.Build + 0.6})(T)`.
3. Define exactly three motion helpers at the top (say `MOTION = {enter, draw, pop}`, each wrapping an `Easing` curve) and use no other easing or transform. One caption element, at most one caption visible at a time (`<Captions>` does this).
4. Render visible state from `T` only. Anything painted from `useEffect` or a private `requestAnimationFrame` lags a seek and shows up stale in rendered frames.
5. Hard cuts are content: wrap a shot in `<Shot from={CUES.X} to={CUES.Y}>`. Children stay mounted (images and video stay decoded) and are hidden outside the window.
6. A looping piece shows its last frame right before its first: make those two frames match.

Section durations are the knobs for retiming. When a section is lengthened or shortened, choreography keyed to `T` and `CUES` stretches with it instead of being cut off.

### Without the starter

If `starter-components/` is absent (it is local-only) or the user declines it, hand-roll the same model: one `render(t)` function that sets every element's state from `t`, a scene table with cumulative cue times, a `requestAnimationFrame` loop that only advances `t` while playing, and a transport bar (play/pause, scrubber, time readout). Expose `window.seek(t)` (pause, then render `t` synchronously) and `window.DURATION` so the renderer below can drive it. Patterns: `references/authoring/animations.md`; library-grade timelines in `references/skills/gsap-timeline/SKILL.md` and `references/skills/gsap-core/SKILL.md`; React-composed video in `references/skills/remotion/SKILL.md`.

```js
const SCENES = [{ name: 'Open', dur: 3 }, { name: 'Build', dur: 5 }, { name: 'Close', dur: 2 }];
let acc = 0;
const CUES = Object.fromEntries(SCENES.map(s => [s.name, (acc += s.dur) - s.dur]));
window.DURATION = acc;
let t = 0, playing = true, last = performance.now();

function render(t) { /* set every element's style from t, nothing else */ }

window.seek = s => { playing = false; t = Math.min(Math.max(s, 0), DURATION); render(t); };
requestAnimationFrame(function tick(now) {
  if (playing) { t = (t + (now - last) / 1000) % DURATION; render(t); }
  last = now;
  requestAnimationFrame(tick);
});
```

## Watch it, don't sample it

Hand-picked stills hide the bugs that make a piece feel disjointed: pops, jumps and mistimed motion at boundaries. Before calling it done, render a filmstrip: frames at every scene boundary ±0.15 s (boundaries are the running sums of the scene durations) plus one or two mid-scene anchors, then `Read` them in order. Two neighbouring frames that don't match visually are a continuity bug to fix. A contact sheet keeps it to one image:

```bash
python3 -c "
import sys, glob; from PIL import Image
fs = sorted(glob.glob(sys.argv[1] + '/f*.png')); im = [Image.open(f) for f in fs]
w, h = im[0].size; c = 4; s = Image.new('RGB', (w*c, h*((len(im)+c-1)//c)), 'white')
[s.paste(x, ((i%c)*w, (i//c)*h)) for i, x in enumerate(im)]; s.save(sys.argv[2])
" filmstrip/ /abs/path/sheet.png
```

The stage draws inside `<svg><foreignObject>`. Capture tools that re-serialise the DOM (html-to-image and similar) may return it blank or black; a real paint capture (the CDP screenshot below, or `google-chrome --screenshot`) is reliable. General headless rules: `references/craft/headless-rendering.md`.

## Exporting a video

Render frames with headless Chrome over the DevTools protocol (Node 22, no npm packages), stepping the clock with a seek per frame, then assemble with ffmpeg.

```js
// render-frames.mjs <page.html> <outDir> <seconds> [fps=30] [selector=#stage] [outWidth]
// env SEEK: JS run per frame with `t` (seconds) in scope; default "window.seek(t)".
// env WAIT: ms to let Babel, fonts and fetched data settle after load; default 2000.
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const [page, out, secs, fps = 30, sel = '#stage', outW] = process.argv.slice(2);
const SEEK = process.env.SEEK ?? 'window.seek(t)';
const PORT = 9333;
mkdirSync(out, { recursive: true });
const chrome = spawn('google-chrome', ['--headless=new', '--no-sandbox', '--hide-scrollbars',
  '--enable-unsafe-swiftshader', `--remote-debugging-port=${PORT}`, '--window-size=2200,1400', 'about:blank'],
  { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));

let ws;
for (let i = 0; i < 50 && !ws; i++) {
  try {
    const tabs = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json();
    ws = new WebSocket(tabs.find(t => t.type === 'page').webSocketDebuggerUrl);
  } catch { await sleep(200); }
}
await new Promise(r => ws.addEventListener('open', r, { once: true }));
let seq = 0;
const pending = new Map();
ws.addEventListener('message', e => { const m = JSON.parse(e.data); pending.get(m.id)?.(m); pending.delete(m.id); });
const send = (method, params = {}) => new Promise((ok, bad) => {
  const id = ++seq;
  pending.set(id, m => (m.error ? bad(new Error(m.error.message)) : ok(m.result)));
  ws.send(JSON.stringify({ id, method, params }));
});
const js = async expr => {
  const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) { throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text); }
  return r.result.value;
};

await send('Page.enable');
await send('Page.navigate', { url: 'file://' + resolve(page) });
await sleep(Number(process.env.WAIT ?? 2000));
await js('document.fonts.ready.then(() => 1)');
const r = await js(`(() => { const b = document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect();
  return { x: b.x, y: b.y, width: b.width, height: b.height }; })()`);
const clip = { ...r, scale: outW ? outW / r.width : 1 };  // undoes any fit-to-window scaling
const total = Math.round(secs * fps);
for (let f = 0; f < total; f++) {
  await js(`(t => { ${SEEK}; })(${f / fps})`);
  await js('new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))');
  const { data } = await send('Page.captureScreenshot', { format: 'png', clip, captureBeyondViewport: true });
  writeFileSync(`${out}/f${String(f).padStart(5, '0')}.png`, Buffer.from(data, 'base64'));
}
console.log(`${total} frames -> ${out}`);
ws.close();
chrome.kill();
```

```bash
node render-frames.mjs Piece.html frames 12 30 '#stage' 1920     # hand-rolled page
ffmpeg -framerate 30 -i frames/f%05d.png -c:v libx264 -pix_fmt yuv420p -crf 18 Piece.mp4
```

- With the starter, the selector is the stage's `<svg>` and `SEEK` dispatches the stage's seek event on it, with the event name and `detail` shape taken from the usage block; pass `sync: true` so the frame is committed before the capture. Pass the total of the scene durations as `<seconds>`.
- For the filmstrip, run the same script with a `SEEK` that maps the frame index onto your list of boundary times, or simply render at a low fps.
- `outWidth` sets the output resolution (1920 for 1080p 16:9, 1080 for 9:16). Even pixel dimensions are required by `yuv420p`.
- Embedded `<video>` with audio: frames carry no sound. Mux the audio track in with ffmpeg afterwards (`-i frames... -i audio.m4a -shortest`), trimmed to the same in and out points the page uses.
- No ffmpeg on the machine: say so and deliver the PNG sequence (zipped) plus the command. When the `browser` MCP is connected, its screencast tools are an alternative for a quick real-time capture, but stepped frames are the reliable path for a smooth file.

Deliver the absolute paths of the HTML and the MP4.
