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

## Engine: timeline.js

For any piece whose main content is the animation, build on `timeline.js`, the timeline engine that ships with the skill. Skip it only for a small animated accent inside a non-animation design, or when the user asks you not to use it.

```bash
cp <skill>/components/timeline.js <project>/timeline.js
```

`<skill>` is this skill's own folder. Read `components/timeline.md` before writing anything. It is plain JavaScript: load it with an ordinary `<script src="timeline.js">`, no React, no Babel, no build step, and it works when the page is opened from disk. Do not load a second animation engine next to it. A project already built on another engine stays on it.

What it gives you: `Timeline.create({ stage, width, height, fps, scenes, render, captions })`, which owns one authored clock `t` in seconds, scales the stage to the window, and adds a transport bar (play/pause, scrubber, time, current scene, speed, loop, captions toggle) with keyboard control. Inside `render(t, api)` you get pure helpers of `t`: `api.tween(a, b, from, to, ease)`, `api.keys([...])`, `api.progress`, `api.between`, `api.local(sceneId)`, `api.random(seed)`, and the `Timeline.Ease` set (cubic, back, expo, springs, `bezier()`, `steps()`). Simple pieces can skip `render` and use markup: `data-tween="opacity 0 1 intro intro+0.8 outCubic"` and `data-at` / `data-until` on elements inside the stage. Every element stays mounted for the whole piece, so it carries across scene boundaries by plain interpolation.

The page shell: one `<div id="stage">` holding every element, positioned absolutely in design pixels and given its own `background` and `color`; then `timeline.js`; then one plain inline `<script>` that calls `Timeline.create`. The scene list lives in that call, each scene as `{ id, dur, desc }` with a one-sentence `desc` (the engine ignores it; it is the outline for you and the user). Times anywhere, markup included, are expressions over that list: `build`, `build.end`, `build+0.4`. So the list is the only place structure is defined.

### Cue-first discipline

1. Write the scene list first; it is the outline. Drive every motion from `t` through scene expressions (`'build'`, `'build+0.6'`). Never from your own clock, wall time or `Math.random` (use `api.random(seed)`).
2. Splitting the drawing code per section is fine, yet every element stays in the stage for the whole piece, positioned in time by its cues. No adding or removing elements per section. An element that crosses a boundary is just a tween whose start and end sit on either side of the cue, for example `api.tween('build-0.4', 'build+0.6', 0, 1)`.
3. Define exactly three motion helpers at the top (say `MOTION = { enter: 'outCubic', draw: 'inOutCubic', pop: 'outBack' }`, each naming a `Timeline.Ease` curve) and use no other easing or transform. One caption element, at most one caption visible at a time: pass `captions` to `Timeline.create` and style `.tl-caption`.
4. Render visible state from `t` only, inside `render` or through `data-tween`. Anything painted from a private timer or `requestAnimationFrame` lags a seek and shows up stale in rendered frames.
5. Hard cuts are content: give a shot `data-at="x" data-until="y"` (or `api.between('x', 'y')` in `render`). Hidden elements use `visibility`, so images and video stay decoded.
6. A looping piece shows its last frame right before its first: make those two frames match.

Section durations are the knobs for retiming. When a section is lengthened or shortened, choreography keyed to scene expressions stretches with it instead of being cut off.

`?t=build+1` opens the page paused at that time, `?clean` hides the transport bar, and under `prefers-reduced-motion` the page shows a still poster frame. The playhead is saved to `localStorage`, so a reload resumes where it was.

For the frame export below, the engine defines `window.seek(t)`, `window.DURATION` and `window.__timeline` (whose `seek` returns a promise that resolves after the frame has painted), and the stage is `#stage`. The recipe works with it unchanged (verified: 180 frames at 1920×1080 → H.264 MP4).

### Hand-rolled alternative

When the user declines the engine, hand-roll the same model: one `render(t)` function that sets every element's state from `t`, a scene table with cumulative cue times, a `requestAnimationFrame` loop that only advances `t` while playing, and a transport bar (play/pause, scrubber, time readout). Expose `window.seek(t)` (pause, then render `t` synchronously) and `window.DURATION` so the renderer below can drive it. Patterns: `references/authoring/animations.md`; library-grade timelines in `references/skills/gsap-timeline/SKILL.md` and `references/skills/gsap-core/SKILL.md`; React-composed video in `references/skills/remotion/SKILL.md`.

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

Capture with a real paint (the CDP screenshot below, or `google-chrome --screenshot`). Tools that re-serialise the DOM (html-to-image and similar) miss transforms, filters, video and canvas content, and can return a blank frame. General headless rules: `references/craft/headless-rendering.md`.

## Exporting a video

Render frames with headless Chrome over the DevTools protocol (Node 22, no npm packages), stepping the clock with a seek per frame, then assemble with ffmpeg.

```js
// render-frames.mjs <page.html> <outDir> <seconds> [fps=30] [selector=#stage] [outWidth]
// env SEEK: JS run per frame with `t` (seconds) in scope; default "window.seek(t)".
// env WAIT: ms to let scripts, fonts and fetched data settle after load; default 2000.
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const [page, out, secs, fps = 30, sel = '#stage', outW] = process.argv.slice(2);
const SEEK = process.env.SEEK ?? 'window.seek(t)';
const PORT = 9333;
mkdirSync(out, { recursive: true });
// Fresh profile per run: components keep state in localStorage (playhead, tweaks), which must not leak between exports.
const profile = mkdtempSync(join(tmpdir(), 'frames-'));
const chrome = spawn('google-chrome', ['--headless=new', '--no-sandbox', '--hide-scrollbars', `--user-data-dir=${profile}`,
  '--enable-unsafe-swiftshader', '--use-angle=swiftshader', `--remote-debugging-port=${PORT}`, '--window-size=2200,1400', 'about:blank'],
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
await sleep(300); rmSync(profile, { recursive: true, force: true });
```

```bash
node render-frames.mjs Piece.html frames 12 30 '#stage' 1920
ffmpeg -framerate 30 -i frames/f%05d.png -c:v libx264 -pix_fmt yuv420p -crf 18 Piece.mp4
```

- With `timeline.js` the defaults are right: selector `#stage`, `SEEK` = `window.seek(t)`, `<seconds>` = the total of the scene durations (`window.DURATION`). To wait for each painted frame explicitly, run with `SEEK='return window.__timeline.seek(t)'`. The transport bar sits outside `#stage` (the stage is letterboxed above it), so it never appears in the frames and needs no `?clean`.
- For the filmstrip, run the same script with a `SEEK` that maps the frame index onto your list of boundary times, or simply render at a low fps.
- `outWidth` sets the output resolution (1920 for 1080p 16:9, 1080 for 9:16). Even pixel dimensions are required by `yuv420p`.
- Embedded `<video>` with audio: frames carry no sound. Mux the audio track in with ffmpeg afterwards (`-i frames... -i audio.m4a -shortest`), trimmed to the same in and out points the page uses.
- No ffmpeg on the machine: say so and deliver the PNG sequence (zipped) plus the command. When the `browser` MCP is connected, its screencast tools are an alternative for a quick real-time capture, but stepped frames are the reliable path for a smooth file.

Deliver the absolute paths of the HTML and the MP4.
