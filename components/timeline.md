# timeline.js: animation engine for timed pieces

Original, MIT-licensed replacement for the animations starter. Plain
JavaScript (one classic `<script>`), no React, no Babel, no build step.
Works from `file://` and http.

**Model.** One authored clock `t` in seconds. Every visible value is a pure
function of `t`, so seeking is exact and frame export is repeatable.
Scenes are data; elements stay mounted for the whole piece and interpolate
across scene boundaries (a tween whose start and end straddle a cue).

## Minimal page

```html
<div id="stage">
  <h1 id="title" data-tween="opacity 0 1 intro intro+0.8 outCubic; y 60 0 intro intro+0.9 outBack">Launch</h1>
  <p data-at="intro+0.6" data-until="outro">Everything from one clock</p>
  <div id="bar"></div>
</div>
<script src="timeline.js"></script>
<script>
  const bar = document.getElementById('bar');
  Timeline.create({
    stage: '#stage', width: 1920, height: 1080, fps: 30,
    scenes: [{ id: 'intro', dur: 2 }, { id: 'build', dur: 2.5 }, { id: 'outro', dur: 1.5 }],
    captions: [{ start: 'build', end: 'build.end', text: 'Elements carry across scenes.' }],
    render(t, api) {
      bar.style.width = api.tween('build', 'build+2', 0, 1600, 'inOutCubic') + 'px';
      bar.style.background = api.tween('build', 'build.end', '#d97757', '#2a6fdb');
    },
  });
</script>
```

Position children of the stage absolutely in design pixels; the stage is
scaled to fit the window (letterboxed above the transport bar). Give the
stage its own `background` and `color`.

## API

`Timeline.create(options)` returns a timeline. Options:

| Option | Default | Meaning |
|---|---|---|
| `stage` | null | Element or selector; sized to `width`×`height`, scaled to fit |
| `width`, `height` | 1920, 1080 | Design canvas |
| `fps` | 30 | Frame step for Shift+arrows, `,` `.`, and export |
| `scenes` | [] | `{id, dur}` (cumulative) or `{id, start, end}` |
| `duration` | end of last scene | Number or time expression |
| `render(t, api)` | null | Draw everything from `t`. Nothing else |
| `captions` | null | `[{start, end, text}]` (time expressions) or a WebVTT string |
| `loop` / `autoplay` | true / true | |
| `transport` | true | false hides the bar (same as `?clean`) |
| `persist` | true | Save position, speed, loop in localStorage |
| `poster` | end of first scene | Frame shown under `prefers-reduced-motion` |
| `fit` | true | Scale the stage to the window |
| `id` | stage id | Storage key suffix when a page has several timelines |

**Time expressions** (anywhere a time is accepted, including markup):
`2.5`, `build` (scene start), `build.end`, `build+0.4`, `build.end-0.3`.
Scene ids must not contain `+`, `-`, `.` or spaces.

**`api` inside `render`** (all pure functions of the current `t`):
`tween(a, b, from, to, ease)`, `keys([[time, value, ease?], ...])`,
`progress(a, b)` (0..1), `between(a, b)`, `local(id)` (seconds since a
scene start), `at(expr)`, `scene` (current id), `t`, `duration`, `fps`,
`reducedMotion`, `ease` (the easing table), `clamp`, `lerp`, `mix`,
`random(seed)` (deterministic; never use `Math.random` in `render`).
Values can be numbers, arrays of numbers, or colours (`#rgb`, `#rrggbb`,
`#rrggbbaa`, `rgb()`/`rgba()`).

**Easing** (`Timeline.Ease`): `linear`; `in/out/inOut` × `Quad`, `Cubic`,
`Quart`, `Quint`, `Sine`, `Expo`, `Back`; `spring`, `softSpring`,
`snappySpring`; CSS `ease`, `easeIn`, `easeOut`, `easeInOut`; factories
`bezier(x1, y1, x2, y2)`, `makeSpring(damping, frequency)`, `steps(n)`.
Pass a name (`'outCubic'`) or a function. Springs land exactly on 1 at the
end of the tween.

**Standalone helpers** (no timeline needed): `Timeline.tween(t, a, b, from, to, ease)`,
`Timeline.keys(t, list)`, `progress`, `clamp`, `lerp`, `mix`, `mixColor`, `random`.

**Markup** inside the stage, resolved once at create time:
- `data-at="expr"` / `data-until="expr"`: visible only in `[at, until)`
  (uses `visibility`, so the element stays mounted and decoded).
- `data-tween="prop from to start end [ease]; ..."`. Props `x`, `y`
  (px), `scale`, `scaleX`, `scaleY`, `rotate` (deg) compose into
  `transform`; `opacity`; `blur` (px); `color`, `background` (colours);
  any other name sets a unitless custom property `--name`. Several tweens
  on one prop chain: the latest one whose start has passed wins.
- Markup-only pieces: `<div id="stage" data-timeline data-scenes="intro 2, build 3, outro 1.5">`
  initialises itself at DOMContentLoaded (also `data-width`,
  `data-height`, `data-fps`, `data-loop="false"`).

**Timeline object:** `seek(t | expr) → Promise`, `play()`, `pause()`,
`toggle()`, `step(frames)`, `render()`, `on(type, fn)`, `destroy()`,
getters `time`, `playing`, settable `speed`, `loop`; plus `duration`,
`fps`, `scenes`, `at`. Events (`on` and as `timeline:<type>` DOM events on
the stage): `timeupdate`, `scenechange`, `play`, `pause`.

**Transport bar:** play/pause, scrubber, time, current scene, speed
(0.25–2×), loop toggle, CC toggle when captions exist. Hidden by `?clean`,
`transport: false`, or a `data-clean` attribute on the stage or `<html>`.
The caption element sits inside the stage, so it appears in exported
frames; style it with `.tl-caption`.

**Keyboard:** Space or K play/pause, ←/→ ∓1 s, Shift+←/→ or `,`/`.` one
frame, Home/End, L loop, C captions.

**URL:** `?t=build+1` opens paused at that time; `?paused` disables
autoplay; `?clean` hides the bar.

**Start-up order:** `?t` → reduced-motion poster (paused) → saved
position (then autoplay).

## Export hook

```js
window.__timeline = { duration, fps, width, height, seek(t) /* Promise, resolves after paint */, play(), pause(), time, playing }
window.seek = seek;          // only if the page has not defined them
window.DURATION = duration;
```

`seek` pauses, draws `t` synchronously, and resolves after two animation
frames. Wall-clock time is used only while playing. The first timeline
on a page owns the globals.

The render-frames recipe in `references/claude-design/animated-video.md`
works unchanged with its defaults (`SEEK` = `window.seek(t)`, selector
`#stage`). To await the paint explicitly: `SEEK='return window.__timeline.seek(t)'`.

## Verified behaviour

Chrome 158 headless (Playwright 1.65 with system Chrome), demo page with 3
scenes (6 s), `file://` and `http://localhost`:

- No console errors on either origin (only a favicon 404 over http).
- Seek determinism: `#stage` screenshots at t=3.3 reached as 3.3 → 1.2 →
  3.3 were byte-identical. After a detour through 5.5 (where the title
  fades to 0), t=3.3 differed by at most 1/255 in the title's text
  anti-aliasing (compositor layer promotion), with identical DOM styles.
  Two separate Chrome processes rendering t=3.5 (default `SEEK` and
  `SEEK='return window.__timeline.seek(t)'`) produced byte-identical PNGs.
- Transport: play advanced 3.3 → 3.79 s in 0.5 s; pause froze time;
  scrubber input to 4.2 set t=4.2 and scene label `build`; 2× speed
  doubled the rate.
- Keyboard: → 2→3 s, Shift+→ +1 frame (3.0333), Home → 0, Space
  toggled play.
- Persistence: seek(4.75), reload → resumed at 4.75 and played on;
  storage key `timeline:<pathname>:stage` holds `{t, speed, loop}`.
- `?clean&t=build+1`: no bar, paused at 3.0.
- `prefers-reduced-motion: reduce`: not playing, poster frame t=2.
- Captions showed the active cue inside the stage.

Video export with the recipe's script, unmodified:

```
node render-frames.mjs demo.html frames 6 30 '#stage' 1920   # 180 frames, 1920x1080, 26 s
ffmpeg -framerate 30 -i frames/f%05d.png -c:v libx264 -pix_fmt yuv420p -crf 18 demo.mp4
ffprobe -v error -select_streams v:0 -count_frames \
  -show_entries stream=codec_name,width,height,pix_fmt,r_frame_rate,nb_read_frames:format=duration \
  -of default=nw=1 demo.mp4
codec_name=h264
width=1920
height=1080
pix_fmt=yuv420p
r_frame_rate=30/1
nb_read_frames=180
duration=6.000000
```

ffmpeg 7.0.2 static build (johnvansickle.com, includes libx264). The
Playwright-bundled ffmpeg has no H.264 encoder (VP8 and PNG only).
