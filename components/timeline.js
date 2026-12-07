/*!
 * timeline.js: a deterministic animation engine for timed HTML pieces
 * (explainers, motion graphics, title sequences). Plain JavaScript, no
 * dependencies, no build step; works from file:// and http.
 *
 * Model: one authored clock `t` (seconds). Every visible value is a pure
 * function of `t`, so seeking is exact and frame export is repeatable.
 * Scenes are data (id + duration or start/end); elements stay mounted for
 * the whole piece and interpolate across scene boundaries.
 *
 *   const tl = Timeline.create({
 *     stage: '#stage', width: 1920, height: 1080, fps: 30,
 *     scenes: [{ id: 'intro', dur: 2 }, { id: 'build', dur: 3 }],
 *     render(t, api) { title.style.opacity = api.tween('intro', 'intro+0.8', 0, 1, 'outCubic'); },
 *   });
 *
 * Declarative markup inside the stage (no JavaScript needed):
 *   data-at="build" data-until="build.end+0.5"   visible window (time expressions)
 *   data-tween="opacity 0 1 intro intro+0.6 outCubic; y 40 0 intro intro+0.8 outBack"
 *
 * Export hook: window.__timeline = { duration, fps, width, height, seek(t) -> Promise, play(), pause() }
 * plus window.seek(t) / window.DURATION for the hand-rolled render-frames recipe.
 *
 * License: MIT. Original code.
 */
(function (global) {
  'use strict';

  const STORAGE_PREFIX = 'timeline:';
  const SPEEDS = [0.25, 0.5, 1, 1.5, 2];
  const BAR_HEIGHT = 44;
  const SAVE_INTERVAL_MS = 250;

  // ---------------------------------------------------------------------------
  // Easing. Every curve maps [0,1] -> [0,1] with f(0)=0 and f(1)=1 (back and
  // spring overshoot in between). Factories return a curve.
  // ---------------------------------------------------------------------------

  const pow = (p) => ({
    in: (x) => Math.pow(x, p),
    out: (x) => 1 - Math.pow(1 - x, p),
    inOut: (x) => (x < 0.5 ? Math.pow(2 * x, p) / 2 : 1 - Math.pow(2 - 2 * x, p) / 2),
  });
  const quad = pow(2);
  const cubic = pow(3);
  const quart = pow(4);
  const quint = pow(5);
  const BACK = 1.70158;

  function cubicBezier(x1, y1, x2, y2) {
    // Solve x(s) = x for s with Newton, falling back to bisection, then return y(s).
    const ax = 3 * x1 - 3 * x2 + 1;
    const bx = 3 * x2 - 6 * x1;
    const cx = 3 * x1;
    const ay = 3 * y1 - 3 * y2 + 1;
    const by = 3 * y2 - 6 * y1;
    const cy = 3 * y1;
    const sx = (s) => ((ax * s + bx) * s + cx) * s;
    const sy = (s) => ((ay * s + by) * s + cy) * s;
    const dx = (s) => (3 * ax * s + 2 * bx) * s + cx;

    return (x) => {
      if (x <= 0) {
        return 0;
      }
      if (x >= 1) {
        return 1;
      }

      let s = x;
      for (let i = 0; i < 8; i++) {
        const err = sx(s) - x;
        const d = dx(s);
        if (Math.abs(err) < 1e-7) {
          return sy(s);
        }
        if (Math.abs(d) < 1e-6) {
          break;
        }
        s -= err / d;
      }

      let lo = 0;
      let hi = 1;
      s = x;
      for (let i = 0; i < 40; i++) {
        const v = sx(s);
        if (Math.abs(v - x) < 1e-7) {
          break;
        }
        if (v < x) {
          lo = s;
        } else {
          hi = s;
        }
        s = (lo + hi) / 2;
      }
      return sy(s);
    };
  }

  // Damped spring, normalised so it lands exactly on 1 at x=1.
  // damping: how fast it settles; frequency: how many wobbles.
  function spring(damping = 6, frequency = 12) {
    const raw = (x) => 1 - Math.exp(-damping * x) * Math.cos(frequency * x);
    const end = raw(1);
    return (x) => (x <= 0 ? 0 : x >= 1 ? 1 : raw(x) + x * (1 - end));
  }

  function steps(n, jump = 'end') {
    return (x) => {
      const k = jump === 'start' ? Math.ceil(x * n) : Math.floor(x * n);
      return Math.min(1, Math.max(0, k / n));
    };
  }

  const Ease = {
    linear: (x) => x,
    inQuad: quad.in, outQuad: quad.out, inOutQuad: quad.inOut,
    inCubic: cubic.in, outCubic: cubic.out, inOutCubic: cubic.inOut,
    inQuart: quart.in, outQuart: quart.out, inOutQuart: quart.inOut,
    inQuint: quint.in, outQuint: quint.out, inOutQuint: quint.inOut,
    inSine: (x) => 1 - Math.cos((x * Math.PI) / 2),
    outSine: (x) => Math.sin((x * Math.PI) / 2),
    inOutSine: (x) => -(Math.cos(Math.PI * x) - 1) / 2,
    inExpo: (x) => (x <= 0 ? 0 : Math.pow(2, 10 * x - 10)),
    outExpo: (x) => (x >= 1 ? 1 : 1 - Math.pow(2, -10 * x)),
    inOutExpo: (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x < 0.5 ? Math.pow(2, 20 * x - 10) / 2 : (2 - Math.pow(2, -20 * x + 10)) / 2),
    inBack: (x) => (BACK + 1) * x * x * x - BACK * x * x,
    outBack: (x) => 1 + (BACK + 1) * Math.pow(x - 1, 3) + BACK * Math.pow(x - 1, 2),
    inOutBack: (x) => {
      const c = BACK * 1.525;
      return x < 0.5
        ? (Math.pow(2 * x, 2) * ((c + 1) * 2 * x - c)) / 2
        : (Math.pow(2 * x - 2, 2) * ((c + 1) * (x * 2 - 2) + c) + 2) / 2;
    },
    spring: spring(),
    softSpring: spring(4.5, 9),
    snappySpring: spring(9, 16),
    // CSS keyword equivalents
    ease: cubicBezier(0.25, 0.1, 0.25, 1),
    easeIn: cubicBezier(0.42, 0, 1, 1),
    easeOut: cubicBezier(0, 0, 0.58, 1),
    easeInOut: cubicBezier(0.42, 0, 0.58, 1),
    // factories
    bezier: cubicBezier,
    makeSpring: spring,
    steps,
  };

  function resolveEase(e) {
    if (typeof e === 'function') {
      return e;
    }
    if (!e) {
      return Ease.linear;
    }
    const fn = Ease[e];
    if (typeof fn !== 'function' || fn === cubicBezier || fn === spring || fn === steps) {
      console.warn('[timeline] unknown ease "' + e + '", using linear');
      return Ease.linear;
    }
    return fn;
  }

  // ---------------------------------------------------------------------------
  // Pure math helpers (no timeline needed).
  // ---------------------------------------------------------------------------

  const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
  const lerp = (a, b, k) => a + (b - a) * k;

  // 0..1 progress of t through [a, b]; clamped.
  function progress(t, a, b) {
    if (b === a) {
      return t >= b ? 1 : 0;
    }
    return clamp((t - a) / (b - a));
  }

  function mix(from, to, k) {
    if (Array.isArray(from)) {
      return from.map((v, i) => lerp(v, to[i], k));
    }
    if (typeof from === 'string') {
      return mixColor(from, to, k);
    }
    return lerp(from, to, k);
  }

  // tween(t, a, b, from, to, ease): `from` until a, `to` after b, eased in between.
  // Values can be numbers, arrays of numbers, or colours ('#rgb', '#rrggbb', 'rgb()').
  function tween(t, a, b, from, to, ease) {
    return mix(from, to, resolveEase(ease)(progress(t, a, b)));
  }

  // keys(t, [[time, value], [time, value, ease], ...]): piecewise tween; the
  // ease on a key shapes the segment that ends at that key.
  function keys(t, list) {
    if (!list.length) {
      return undefined;
    }
    if (t <= list[0][0]) {
      return list[0][1];
    }
    for (let i = 1; i < list.length; i++) {
      const [tb, vb, eb] = list[i];
      if (t <= tb) {
        const [ta, va] = list[i - 1];
        return tween(t, ta, tb, va, vb, eb);
      }
    }
    return list[list.length - 1][1];
  }

  function parseColor(c) {
    const s = String(c).trim();
    let m = /^#([0-9a-f]{3,8})$/i.exec(s);
    if (m) {
      let h = m[1];
      if (h.length === 3 || h.length === 4) {
        h = h.split('').map((ch) => ch + ch).join('');
      }
      const n = parseInt(h.slice(0, 6), 16);
      const a = h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1;
      return [(n >> 16) & 255, (n >> 8) & 255, n & 255, a];
    }
    m = /^rgba?\(([^)]+)\)$/i.exec(s);
    if (m) {
      const p = m[1].split(/[\s,/]+/).filter(Boolean).map(parseFloat);
      return [p[0], p[1], p[2], p[3] === undefined ? 1 : p[3]];
    }
    console.warn('[timeline] cannot parse colour "' + c + '"');
    return [0, 0, 0, 1];
  }

  function mixColor(a, b, k) {
    const ca = parseColor(a);
    const cb = parseColor(b);
    const r = ca.map((v, i) => lerp(v, cb[i], k));
    return 'rgba(' + Math.round(r[0]) + ',' + Math.round(r[1]) + ',' + Math.round(r[2]) + ',' + +r[3].toFixed(4) + ')';
  }

  // Deterministic pseudo-random in [0,1) from a seed; use instead of Math.random.
  function random(seed) {
    let x = Math.imul((seed | 0) ^ 0x9e3779b9, 0x85ebca6b);
    x ^= x >>> 13;
    x = Math.imul(x, 0xc2b2ae35);
    x ^= x >>> 16;
    return (x >>> 0) / 4294967296;
  }

  // ---------------------------------------------------------------------------
  // Scenes and time expressions.
  //   "2.5"            absolute seconds
  //   "build"          start of scene build
  //   "build.end"      end of scene build
  //   "build+0.4"      offsets: + or -, any number of them
  //   "build.end-0.3"
  // ---------------------------------------------------------------------------

  function normaliseScenes(scenes) {
    let cursor = 0;
    return (scenes || []).map((s, i) => {
      const id = s.id || s.name || 'scene' + (i + 1);
      const start = s.start !== undefined ? +s.start : cursor;
      const end = s.end !== undefined ? +s.end : start + +(s.dur !== undefined ? s.dur : s.duration || 0);
      cursor = end;
      return Object.assign({}, s, { id, start, end, dur: end - start });
    });
  }

  // "intro 2, build 3.5, outro 1" -> [{id, dur}]
  function parseSceneList(str) {
    return str.split(',').map((part) => {
      const [id, dur] = part.trim().split(/\s+/);
      return { id, dur: parseFloat(dur) };
    }).filter((s) => s.id && !isNaN(s.dur));
  }

  function makeTimeResolver(sceneMap) {
    const cache = new Map();
    return function at(expr) {
      if (typeof expr === 'number') {
        return expr;
      }
      const key = String(expr).trim();
      if (cache.has(key)) {
        return cache.get(key);
      }

      const m = /^([^+\-\s]+?)?((?:\s*[+-]\s*\d*\.?\d+)*)$/.exec(key);
      if (!m) {
        throw new Error('[timeline] bad time expression "' + expr + '"');
      }

      let base = 0;
      const head = m[1];
      if (head !== undefined) {
        if (/^\d*\.?\d+$/.test(head)) {
          base = parseFloat(head);
        } else {
          const [id, edge] = head.split('.');
          const scene = sceneMap.get(id);
          if (!scene) {
            throw new Error('[timeline] unknown scene "' + id + '" in "' + expr + '"');
          }
          base = edge === 'end' ? scene.end : scene.start;
        }
      }

      const offsets = (m[2] || '').replace(/\s+/g, '').match(/[+-]\d*\.?\d+/g) || [];
      const value = offsets.reduce((acc, o) => acc + parseFloat(o), base);
      cache.set(key, value);
      return value;
    };
  }

  // ---------------------------------------------------------------------------
  // Captions: an array of {start, end, text} (time expressions allowed) or a
  // WebVTT string.
  // ---------------------------------------------------------------------------

  function parseVttTime(s) {
    const p = s.trim().split(':').map(parseFloat);
    return p.reduce((acc, v) => acc * 60 + v, 0);
  }

  function parseCaptions(src, at) {
    if (!src) {
      return [];
    }
    if (typeof src === 'string') {
      const out = [];
      const blocks = src.replace(/\r/g, '').split(/\n{2,}/);
      for (const block of blocks) {
        const lines = block.split('\n');
        const idx = lines.findIndex((l) => l.includes('-->'));
        if (idx < 0) {
          continue;
        }
        const [a, b] = lines[idx].split('-->');
        out.push({ start: parseVttTime(a), end: parseVttTime(b.trim().split(/\s+/)[0]), text: lines.slice(idx + 1).join('\n') });
      }
      return out;
    }
    return src.map((c) => ({ start: at(c.start), end: at(c.end), text: c.text }));
  }

  // ---------------------------------------------------------------------------
  // Declarative tweens: data-tween="prop from to start end [ease]; ..."
  // Known props compose into transform/filter; anything else becomes a CSS
  // custom property --prop (unitless number) the page's CSS can use.
  // ---------------------------------------------------------------------------

  const TRANSFORM_PROPS = {
    x: (v) => 'translateX(' + v + 'px)',
    y: (v) => 'translateY(' + v + 'px)',
    scale: (v) => 'scale(' + v + ')',
    scaleX: (v) => 'scaleX(' + v + ')',
    scaleY: (v) => 'scaleY(' + v + ')',
    rotate: (v) => 'rotate(' + v + 'deg)',
  };

  function parseTweenAttr(str) {
    return str.split(';').map((s) => s.trim()).filter(Boolean).map((s) => {
      const [prop, from, to, start, end, ease] = s.split(/\s+/);
      const num = (v) => (/^#|^rgb/i.test(v) ? v : parseFloat(v));
      return { prop, from: num(from), to: num(to), start, end, ease };
    });
  }

  function bindDeclarative(root, at) {
    const items = [];
    root.querySelectorAll('[data-at],[data-until],[data-tween]').forEach((el) => {
      const item = { el };
      if (el.dataset.at !== undefined) {
        item.at = at(el.dataset.at);
      }
      if (el.dataset.until !== undefined) {
        item.until = at(el.dataset.until);
      }
      if (el.dataset.tween) {
        item.tweens = parseTweenAttr(el.dataset.tween).map((tw) => Object.assign(tw, {
          a: at(tw.start), b: at(tw.end), easeFn: resolveEase(tw.ease),
        }));
      }
      items.push(item);
    });
    return items;
  }

  function applyDeclarative(items, t) {
    for (const item of items) {
      const el = item.el;
      if (item.at !== undefined || item.until !== undefined) {
        const on = (item.at === undefined || t >= item.at) && (item.until === undefined || t < item.until);
        el.style.visibility = on ? '' : 'hidden';
      }
      if (!item.tweens) {
        continue;
      }

      // Several tweens on one prop: the latest one whose start has passed wins,
      // so "opacity 0 1 intro intro+.5; opacity 1 0 outro outro+.5" chains.
      const values = {};
      for (const tw of item.tweens) {
        if (values[tw.prop] === undefined || t >= tw.a) {
          values[tw.prop] = mix(tw.from, tw.to, tw.easeFn(progress(t, tw.a, tw.b)));
        }
      }

      const transforms = [];
      let blur = null;
      for (const prop in values) {
        const v = values[prop];
        if (TRANSFORM_PROPS[prop]) {
          transforms.push(TRANSFORM_PROPS[prop](v));
        } else if (prop === 'opacity') {
          el.style.opacity = v;
        } else if (prop === 'blur') {
          blur = v;
        } else if (prop === 'color' || prop === 'background') {
          el.style[prop === 'background' ? 'backgroundColor' : 'color'] = v;
        } else {
          el.style.setProperty('--' + prop, v);
        }
      }
      if (transforms.length) {
        el.style.transform = transforms.join(' ');
      }
      if (blur !== null) {
        el.style.filter = 'blur(' + blur + 'px)';
      }
    }
  }

  // ---------------------------------------------------------------------------
  // Transport bar and stage styling.
  // ---------------------------------------------------------------------------

  const CSS = `
.tl-host { margin: 0; overflow: hidden; background: #0d0d0f; }
.tl-stage { position: absolute; left: 0; top: 0; transform-origin: 0 0; overflow: hidden; }
.tl-caption { position: absolute; left: 50%; bottom: 7%; transform: translateX(-50%); max-width: 80%;
  padding: .35em .7em; border-radius: .3em; background: rgba(0,0,0,.72); color: #fff;
  font: 500 40px/1.3 system-ui, -apple-system, "Segoe UI", sans-serif; text-align: center; white-space: pre-line;
  pointer-events: none; z-index: 2147483000; }
.tl-caption:empty { display: none; }
.tl-bar { position: fixed; left: 0; right: 0; bottom: 0; height: ${BAR_HEIGHT}px; display: flex; align-items: center;
  gap: 10px; padding: 0 12px; box-sizing: border-box; background: #18181b; color: #e4e4e7;
  font: 12px/1 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; z-index: 2147483001; user-select: none; }
.tl-bar button, .tl-bar select { background: #27272a; color: inherit; border: 1px solid #3f3f46; border-radius: 6px;
  height: 28px; min-width: 32px; font: inherit; cursor: pointer; }
.tl-bar button:focus-visible, .tl-bar input:focus-visible, .tl-bar select:focus-visible { outline: 2px solid #a1a1aa; outline-offset: 1px; }
.tl-bar input[type=range] { flex: 1; accent-color: #e4e4e7; min-width: 60px; }
.tl-bar .tl-time { min-width: 13ch; text-align: right; font-variant-numeric: tabular-nums; }
.tl-bar .tl-scene { min-width: 8ch; color: #a1a1aa; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 18ch; }
.tl-clean .tl-bar { display: none; }
`;

  function injectCss() {
    if (document.getElementById('tl-css')) {
      return;
    }
    const style = document.createElement('style');
    style.id = 'tl-css';
    style.textContent = CSS;
    document.head.appendChild(style);
  }

  function fmt(t) {
    const m = Math.floor(t / 60);
    const s = t - m * 60;
    return m + ':' + (s < 10 ? '0' : '') + s.toFixed(2);
  }

  function el(tag, props, parent) {
    const node = Object.assign(document.createElement(tag), props);
    if (parent) {
      parent.appendChild(node);
    }
    return node;
  }

  // ---------------------------------------------------------------------------
  // The timeline.
  // ---------------------------------------------------------------------------

  let globalOwner = null;

  function create(opts) {
    const o = Object.assign({
      stage: null,
      width: 1920,
      height: 1080,
      fps: 30,
      loop: true,
      autoplay: true,
      fit: true,
      transport: true,
      persist: true,
      captions: null,
      poster: null,
      id: null,
      render: null,
    }, opts);

    const stage = typeof o.stage === 'string' ? document.querySelector(o.stage) : o.stage;
    const scenes = normaliseScenes(o.scenes);
    const sceneMap = new Map(scenes.map((s) => [s.id, s]));
    const at = makeTimeResolver(sceneMap);
    const duration = o.duration !== undefined ? at(o.duration) : scenes.length ? scenes[scenes.length - 1].end : 0;
    if (!(duration > 0)) {
      throw new Error('[timeline] duration must be > 0 (give scenes or duration)');
    }

    const params = new URLSearchParams(location.search);
    const clean = params.has('clean') || !o.transport || (stage && stage.hasAttribute('data-clean')) ||
      document.documentElement.hasAttribute('data-clean');
    const reducedMotion = !!(global.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
    const storageKey = STORAGE_PREFIX + location.pathname + ':' + (o.id || (stage && stage.id) || 'main');

    let t = 0;
    let playing = false;
    let speed = 1;
    let loop = o.loop;
    let lastNow = 0;
    let rafId = 0;
    let lastSaved = 0;
    let showCaptions = true;
    let currentScene = null;
    const listeners = {};

    injectCss();

    // Stage: fixed design size, scaled to fit the window above the bar.
    let captionEl = null;
    let declarative = [];
    if (stage) {
      stage.classList.add('tl-stage');
      stage.style.width = o.width + 'px';
      stage.style.height = o.height + 'px';
      if (o.fit) {
        document.body.classList.add('tl-host');
      }
      declarative = bindDeclarative(stage, at);
    }
    if (clean) {
      document.documentElement.classList.add('tl-clean');
    }

    const captions = parseCaptions(o.captions, at);
    if (captions.length && stage) {
      captionEl = el('div', { className: 'tl-caption' }, stage);
      captionEl.setAttribute('aria-live', 'polite');
    }

    function layout() {
      if (!stage || !o.fit) {
        return;
      }
      const barH = clean ? 0 : BAR_HEIGHT;
      const vw = document.documentElement.clientWidth;
      const vh = global.innerHeight - barH;
      const s = Math.min(vw / o.width, vh / o.height);
      const x = (vw - o.width * s) / 2;
      const y = (vh - o.height * s) / 2;
      stage.style.transform = 'translate(' + x + 'px,' + y + 'px) scale(' + s + ')';
    }

    function sceneAt(time) {
      for (let i = scenes.length - 1; i >= 0; i--) {
        if (time >= scenes[i].start) {
          return scenes[i];
        }
      }
      return scenes[0] || null;
    }

    // api handed to render(t, api); every helper is a pure function of t.
    const api = {
      duration, fps: o.fps, width: o.width, height: o.height, scenes, reducedMotion, stage,
      at,
      ease: Ease,
      clamp, lerp, mix, random,
      progress: (a, b) => progress(t, at(a), at(b)),
      tween: (a, b, from, to, ease) => tween(t, at(a), at(b), from, to, ease),
      keys: (list) => keys(t, list.map(([k, v, e]) => [at(k), v, e])),
      between: (a, b) => t >= at(a) && t < at(b),
      local: (id) => t - at(id),
      scene: null,
      t: 0,
    };

    function draw() {
      const scene = sceneAt(t);
      api.t = t;
      api.scene = scene ? scene.id : null;
      applyDeclarative(declarative, t);
      if (o.render) {
        o.render(t, api);
      }
      if (captionEl) {
        const cap = showCaptions ? captions.find((c) => t >= c.start && t < c.end) : null;
        const text = cap ? cap.text : '';
        if (captionEl.textContent !== text) {
          captionEl.textContent = text;
        }
      }
      if (scene !== currentScene) {
        const prev = currentScene;
        currentScene = scene;
        emit('scenechange', { scene: scene && scene.id, previous: prev && prev.id, t });
      }
      ui.sync();
      emit('timeupdate', { t, scene: api.scene });
    }

    function emit(type, detail) {
      (listeners[type] || []).forEach((fn) => fn(detail));
      if (stage) {
        stage.dispatchEvent(new CustomEvent('timeline:' + type, { detail }));
      }
    }

    function save(force) {
      if (!o.persist) {
        return;
      }
      const now = performance.now();
      if (!force && now - lastSaved < SAVE_INTERVAL_MS) {
        return;
      }
      lastSaved = now;
      try {
        localStorage.setItem(storageKey, JSON.stringify({ t, speed, loop }));
      } catch (e) {
        // file:// in some browsers, or storage disabled: persistence is best-effort
      }
    }

    function restore() {
      try {
        const v = JSON.parse(localStorage.getItem(storageKey) || 'null');
        if (v && typeof v.t === 'number') {
          speed = SPEEDS.includes(v.speed) ? v.speed : 1;
          if (typeof v.loop === 'boolean') {
            loop = v.loop;
          }
          return clamp(v.t, 0, duration);
        }
      } catch (e) {
        // ignore unreadable state
      }
      return null;
    }

    function setTime(time) {
      t = clamp(time, 0, duration);
      draw();
      save();
    }

    function tick(now) {
      rafId = 0;
      if (!playing) {
        return;
      }
      let next = t + ((now - lastNow) / 1000) * speed;
      lastNow = now;
      if (next >= duration) {
        if (loop) {
          next %= duration;
        } else {
          next = duration;
          playing = false;
        }
      }
      setTime(next);
      if (playing) {
        rafId = requestAnimationFrame(tick);
      } else {
        save(true);
        emit('pause', { t });
      }
    }

    function play() {
      if (playing) {
        return;
      }
      if (t >= duration && !loop) {
        t = 0;
      }
      playing = true;
      lastNow = performance.now();
      rafId = requestAnimationFrame(tick);
      ui.sync();
      emit('play', { t });
    }

    function pause() {
      if (!playing) {
        return;
      }
      playing = false;
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      save(true);
      ui.sync();
      emit('pause', { t });
    }

    // Pause, draw t synchronously, resolve once that frame has been painted
    // (two animation frames: the first runs before paint, the second after).
    function seek(time) {
      pause();
      setTime(typeof time === 'number' ? time : at(time));
      save(true);
      return new Promise((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(() => resolve(t)));
      });
    }

    function step(frames) {
      return seek(Math.round(t * o.fps + frames) / o.fps);
    }

    // ---- transport bar --------------------------------------------------------
    const ui = { sync() {} };
    if (!clean) {
      const bar = el('div', { className: 'tl-bar' }, document.body);
      bar.setAttribute('role', 'toolbar');
      bar.setAttribute('aria-label', 'Playback');
      const btn = el('button', { type: 'button', title: 'Play/pause (Space)' }, bar);
      const scrub = el('input', { type: 'range', min: 0, max: duration, step: 1 / o.fps, value: 0 }, bar);
      scrub.setAttribute('aria-label', 'Time');
      const time = el('span', { className: 'tl-time' }, bar);
      const sceneLabel = el('span', { className: 'tl-scene' }, bar);
      const sel = el('select', { title: 'Speed' }, bar);
      sel.setAttribute('aria-label', 'Speed');
      SPEEDS.forEach((s) => el('option', { value: s, textContent: s + '×' }, sel));
      const loopBtn = el('button', { type: 'button', title: 'Loop (L)' }, bar);
      let ccBtn = null;
      if (captions.length) {
        ccBtn = el('button', { type: 'button', title: 'Captions (C)', textContent: 'CC' }, bar);
        ccBtn.addEventListener('click', () => { showCaptions = !showCaptions; draw(); });
      }

      let scrubbing = false;
      let wasPlaying = false;
      btn.addEventListener('click', () => (playing ? pause() : play()));
      scrub.addEventListener('pointerdown', () => { scrubbing = true; wasPlaying = playing; pause(); });
      scrub.addEventListener('input', () => { pause(); setTime(+scrub.value); });
      scrub.addEventListener('change', () => {
        save(true);
        if (scrubbing && wasPlaying) {
          play();
        }
        scrubbing = false;
      });
      sel.addEventListener('change', () => { speed = +sel.value; save(true); });
      loopBtn.addEventListener('click', () => { loop = !loop; save(true); ui.sync(); });

      ui.sync = () => {
        btn.textContent = playing ? '❚❚' : '▶';
        btn.setAttribute('aria-label', playing ? 'Pause' : 'Play');
        if (!scrubbing) {
          scrub.value = t;
        }
        time.textContent = fmt(t) + ' / ' + fmt(duration);
        sceneLabel.textContent = api.scene || '';
        sel.value = String(speed);
        loopBtn.textContent = loop ? 'loop' : 'once';
        loopBtn.setAttribute('aria-pressed', String(loop));
        if (ccBtn) {
          ccBtn.setAttribute('aria-pressed', String(showCaptions));
          ccBtn.style.opacity = showCaptions ? 1 : 0.5;
        }
      };
    }

    // ---- keyboard -------------------------------------------------------------
    function onKey(e) {
      const tag = e.target && e.target.tagName;
      if (tag === 'INPUT' && e.target.type !== 'range' || tag === 'TEXTAREA' || tag === 'SELECT' || e.target.isContentEditable) {
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) {
        return;
      }
      // Let focused controls keep their native keys (button: Space/Enter
      // click; scrubber: arrows/Home/End move it and fire 'input').
      if (tag === 'BUTTON' && (e.key === ' ' || e.key === 'Enter')) {
        return;
      }
      if (tag === 'INPUT' && /^(Arrow|Home|End|Page)/.test(e.key)) {
        return;
      }
      const frameStep = e.shiftKey;
      switch (e.key) {
        case ' ':
        case 'k':
          playing ? pause() : play();
          break;
        case 'ArrowLeft':
          frameStep ? step(-1) : seek(t - 1);
          break;
        case 'ArrowRight':
          frameStep ? step(1) : seek(t + 1);
          break;
        case ',':
          step(-1);
          break;
        case '.':
          step(1);
          break;
        case 'Home':
          seek(0);
          break;
        case 'End':
          seek(duration);
          break;
        case 'l':
          loop = !loop;
          save(true);
          ui.sync();
          break;
        case 'c':
          showCaptions = !showCaptions;
          draw();
          break;
        default:
          return;
      }
      e.preventDefault();
    }
    document.addEventListener('keydown', onKey);
    global.addEventListener('resize', layout);
    global.addEventListener('pagehide', () => save(true));

    // ---- start ----------------------------------------------------------------
    // Priority: ?t= (paused) > reduced motion poster (paused) > saved position.
    const restored = o.persist ? restore() : null;
    const qt = params.get('t');
    layout();
    let qtime = null;
    if (qt !== null) {
      try {
        // '+' in a query string arrives as a space: ?t=build+1
        qtime = at(qt.replace(/ /g, '+'));
      } catch (e) {
        console.warn(e.message);
      }
    }
    if (qtime !== null) {
      setTime(qtime);
    } else if (reducedMotion) {
      setTime(o.poster !== null ? at(o.poster) : restored !== null ? restored : scenes.length ? scenes[0].end : 0);
    } else {
      setTime(restored !== null ? restored : 0);
      if (o.autoplay && !params.has('paused')) {
        play();
      }
    }

    const tl = {
      get time() { return t; },
      get playing() { return playing; },
      get speed() { return speed; },
      set speed(v) { speed = +v; save(true); ui.sync(); },
      get loop() { return loop; },
      set loop(v) { loop = !!v; save(true); ui.sync(); },
      duration, fps: o.fps, width: o.width, height: o.height, scenes, stage, reducedMotion,
      at, seek, play, pause, step,
      toggle: () => (playing ? pause() : play()),
      render: () => draw(),
      on(type, fn) { (listeners[type] = listeners[type] || []).push(fn); return tl; },
      destroy() {
        pause();
        document.removeEventListener('keydown', onKey);
        global.removeEventListener('resize', layout);
      },
    };

    // Export globals: first timeline on the page owns them.
    if (!globalOwner) {
      globalOwner = tl;
      global.__timeline = {
        duration, fps: o.fps, width: o.width, height: o.height,
        seek, play, pause,
        get time() { return t; },
        get playing() { return playing; },
      };
      if (global.seek === undefined) {
        global.seek = seek;
      }
      if (global.DURATION === undefined) {
        global.DURATION = duration;
      }
    }

    if (stage) {
      stage.__timeline = tl;
    }
    return tl;
  }

  // Markup-only pieces: <div id="stage" data-timeline data-scenes="intro 2, build 3"
  //   data-width="1920" data-height="1080" data-fps="30"> ... </div>
  // initialise themselves at DOMContentLoaded unless create() claimed them first.
  function auto() {
    document.querySelectorAll('[data-timeline]').forEach((node) => {
      if (node.__timeline) {
        return;
      }
      const d = node.dataset;
      create({
        stage: node,
        scenes: parseSceneList(d.scenes || ''),
        duration: d.duration !== undefined ? parseFloat(d.duration) : undefined,
        width: d.width ? +d.width : 1920,
        height: d.height ? +d.height : 1080,
        fps: d.fps ? +d.fps : 30,
        loop: d.loop !== 'false',
      });
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', auto);
  } else {
    queueMicrotask(auto);
  }

  global.Timeline = { create, auto, Ease, tween, keys, progress, clamp, lerp, mix, mixColor, random, parseSceneList };
})(window);
