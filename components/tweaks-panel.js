/*
 * tweaks-panel.js
 * <tweaks-panel>: a floating card of live design controls, no framework needed.
 *
 *   <tweaks-panel storage-key="landing">
 *     <tweak-color  name="--accent" label="Accent" options="#2A6FDB,#D97757,#1F8A5B"></tweak-color>
 *     <tweak-range  name="--scale" min="0.8" max="1.3" step="0.05" value="1"></tweak-range>
 *     <tweak-select name="layout" options="split,stacked"></tweak-select>
 *     <tweak-toggle name="dark"></tweak-toggle>
 *     <tweak-text   name="headline" value="Pay in one step"></tweak-text>
 *   </tweaks-panel>
 *
 * Names starting with "--" become CSS custom properties on :root; any other
 * name becomes a data-* attribute on <html> (data-layout="stacked", data-dark).
 * Values persist to localStorage. Hidden by default: press "t" or add ?tweaks
 * to the URL. Fires `tweakchange` (bubbles) with { values, name, value, reason }.
 *
 * Original work for the claude-design skill. MIT licence.
 */
(() => {
  'use strict';

  const TAG = 'tweaks-panel';
  const CONTROL_TYPES = {
    'TWEAK-COLOR': 'color',
    'TWEAK-RANGE': 'range',
    'TWEAK-SELECT': 'select',
    'TWEAK-TOGGLE': 'toggle',
    'TWEAK-TEXT': 'text',
  };
  const SEGMENTED_MAX_OPTIONS = 3;
  const SEGMENTED_MAX_CHARS = 10;
  const EDGE = 16;

  const STYLES = `
    :host { position: fixed; right: ${EDGE}px; bottom: ${EDGE}px; z-index: 2147483000; display: none;
            --tweaks-bg: rgba(255,255,255,.96); --tweaks-fg: #1d1d1f; --tweaks-muted: #6e6e73; --tweaks-line: rgba(0,0,0,.09);
            --tweaks-field: rgba(0,0,0,.05); --tweaks-accent: #2a6fdb; --tweaks-on-accent: #fff;
            --tweaks-font: 12px/1.35 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; }
    @media (prefers-color-scheme: dark) {
      :host { --tweaks-bg: rgba(32,32,34,.96); --tweaks-fg: #f2f2f4; --tweaks-muted: #a1a1a8; --tweaks-line: rgba(255,255,255,.1);
              --tweaks-field: rgba(255,255,255,.08); --tweaks-accent: #6fa1ff; --tweaks-on-accent: #0b1020; }
    }
    :host([open]) { display: block; }
    @media print { :host { display: none !important; } }
    * { box-sizing: border-box; }
    .card { width: 264px; max-height: calc(100vh - ${EDGE * 2}px); display: flex; flex-direction: column; overflow: hidden;
            background: var(--tweaks-bg); color: var(--tweaks-fg); font: var(--tweaks-font);
            border-radius: 12px; border: 1px solid var(--tweaks-line);
            box-shadow: 0 12px 40px -8px rgba(0,0,0,.28), 0 2px 8px rgba(0,0,0,.08); backdrop-filter: blur(14px); }
    .head { display: flex; align-items: center; gap: 6px; padding: 8px 8px 8px 12px; border-bottom: 1px solid var(--tweaks-line);
            cursor: grab; user-select: none; -webkit-user-select: none; touch-action: none; }
    .head.dragging { cursor: grabbing; }
    .title { flex: 1; font-weight: 600; letter-spacing: .01em; }
    .head button { font: inherit; color: var(--tweaks-muted); background: none; border: 0; border-radius: 6px; padding: 3px 7px; cursor: pointer; }
    .head button:hover { background: var(--tweaks-field); color: var(--tweaks-fg); }
    .head .x { font-size: 15px; line-height: 1; padding: 2px 7px; }
    .body { overflow: auto; padding: 4px 12px 12px; }
    .row { padding-top: 10px; }
    .lab { display: flex; justify-content: space-between; gap: 8px; margin-bottom: 6px; color: var(--tweaks-muted); }
    .lab output { color: var(--tweaks-fg); font-variant-numeric: tabular-nums; }
    .row.inline { display: flex; align-items: center; justify-content: space-between; }
    .row.inline .lab { margin: 0; }
    .sw { display: flex; flex-wrap: wrap; gap: 6px; }
    .sw button { position: relative; display: flex; width: 26px; height: 26px; padding: 0; border: 0; border-radius: 50%; overflow: hidden;
                 cursor: pointer; outline-offset: 2px; }
    .sw button::after { content: ""; position: absolute; inset: 0; border-radius: inherit; box-shadow: inset 0 0 0 1px rgba(0,0,0,.16); }
    .sw button.palette { width: 46px; border-radius: 8px; }
    .sw button span { flex: 1; }
    .sw button[aria-checked="true"] { outline: 2px solid var(--tweaks-accent); }
    input[type="range"] { width: 100%; margin: 0; accent-color: var(--tweaks-accent); }
    .seg { display: flex; padding: 2px; border-radius: 8px; background: var(--tweaks-field); }
    .seg button { flex: 1; font: inherit; color: var(--tweaks-muted); background: none; border: 0; border-radius: 6px; padding: 5px 6px;
                  cursor: pointer; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .seg button[aria-checked="true"] { background: var(--tweaks-bg); color: var(--tweaks-fg); box-shadow: 0 1px 2px rgba(0,0,0,.15); }
    select, input[type="text"] { width: 100%; font: inherit; color: var(--tweaks-fg); background: var(--tweaks-field);
                                 border: 1px solid transparent; border-radius: 7px; padding: 6px 8px; }
    select:focus, input[type="text"]:focus { outline: none; border-color: var(--tweaks-accent); }
    .switch { position: relative; width: 32px; height: 19px; flex: none; border: 0; border-radius: 10px; cursor: pointer;
              background: var(--tweaks-line); transition: background .15s; padding: 0; }
    .switch::after { content: ""; position: absolute; top: 2px; left: 2px; width: 15px; height: 15px; border-radius: 50%; background: #fff;
                     box-shadow: 0 1px 2px rgba(0,0,0,.3); transition: transform .15s; }
    .switch[aria-checked="true"] { background: var(--tweaks-accent); }
    .switch[aria-checked="true"]::after { transform: translateX(13px); }
    button:focus-visible, select:focus-visible { outline: 2px solid var(--tweaks-accent); outline-offset: 1px; }
    .empty { color: var(--tweaks-muted); padding-top: 10px; }
  `;

  const kebab = (s) => s.replace(/([a-z0-9])([A-Z])/g, '$1-$2').replace(/[^a-zA-Z0-9-]/g, '-').toLowerCase();

  const humanize = (name) => {
    const s = name.replace(/^--/, '').replace(/[-_]+/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').trim();
    return s.charAt(0).toUpperCase() + s.slice(1);
  };

  const list = (v) => {
    if (Array.isArray(v)) {
      return v.map(String);
    }
    if (v === undefined || v === null || v === '') {
      return [];
    }
    return String(v).split(',').map((s) => s.trim()).filter(Boolean);
  };

  const bool = (v) => v === true || v === 'true' || v === '' || v === 'on' || v === '1' || v === 1;

  const isEditable = (el) => el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));

  // Normalise one control spec, from either a child element or JSON.
  function normalise(raw) {
    const type = raw.type;
    const name = raw.name;
    if (!type || !name) {
      return null;
    }

    const c = { type, name, label: raw.label || humanize(name) };

    if (type === 'color' || type === 'select') {
      c.options = list(raw.options);
      c.labels = list(raw.labels);
      c.def = raw.value !== undefined && raw.value !== null && raw.value !== '' ? String(raw.value) : (c.options[0] || '');
      if (type === 'color') {
        c.vars = list(raw.vars);
      } else {
        const short = c.options.length <= SEGMENTED_MAX_OPTIONS
          && c.options.every((o, i) => (c.labels[i] || o).length <= SEGMENTED_MAX_CHARS);
        c.as = raw.as === 'select' || raw.as === 'segmented' ? raw.as : (short ? 'segmented' : 'select');
      }
    } else if (type === 'range') {
      c.min = Number.isFinite(parseFloat(raw.min)) ? parseFloat(raw.min) : 0;
      c.max = Number.isFinite(parseFloat(raw.max)) ? parseFloat(raw.max) : 1;
      c.step = Number.isFinite(parseFloat(raw.step)) ? parseFloat(raw.step) : (c.max - c.min) / 100;
      c.unit = raw.unit || '';
      const v = parseFloat(raw.value);
      c.def = Number.isFinite(v) ? v : c.min;
    } else if (type === 'toggle') {
      c.def = raw.value === undefined || raw.value === null ? false : bool(raw.value);
    } else if (type === 'text') {
      c.def = raw.value === undefined || raw.value === null ? '' : String(raw.value);
    } else {
      return null;
    }
    return c;
  }

  // Bring a stored or passed value into the control's domain, or undefined.
  function coerce(c, v) {
    if (c.type === 'range') {
      const n = typeof v === 'number' ? v : parseFloat(v);
      return Number.isFinite(n) ? Math.min(c.max, Math.max(c.min, n)) : undefined;
    }
    if (c.type === 'toggle') {
      return typeof v === 'boolean' ? v : (v === undefined ? undefined : bool(v));
    }
    if (c.type === 'color' || c.type === 'select') {
      const s = String(v);
      if (!c.options.length) {
        return s;
      }
      const hit = c.options.find((o) => o.toLowerCase() === s.toLowerCase());
      return hit;
    }
    return v === undefined || v === null ? undefined : String(v);
  }

  class TweaksPanel extends HTMLElement {
    static get observedAttributes() {
      return ['open', 'label', 'spec'];
    }

    constructor() {
      super();
      this._controls = [];
      this._values = {};
      this._extra = {};        // values set through setTweak() with no control
      this._overrides = null;  // the `defaults` property (an EDITMODE block)
      this._ready = false;

      const root = this.attachShadow({ mode: 'open' });
      root.innerHTML = `<style>${STYLES}</style>
        <div class="card" part="panel" role="dialog" aria-label="Tweaks">
          <div class="head" part="header"><span class="title"></span>
            <button type="button" class="reset" part="reset">Reset</button>
            <button type="button" class="x" aria-label="Close tweaks" part="close">×</button></div>
          <div class="body" part="body"></div>
        </div>`;
      this._body = root.querySelector('.body');
      this._head = root.querySelector('.head');
      root.querySelector('.reset').addEventListener('click', () => this.reset());
      root.querySelector('.x').addEventListener('click', () => this.close());
      root.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
          this.close();
        }
      });

      this._onKey = this._onKey.bind(this);
      this._onMessage = this._onMessage.bind(this);
      this._onResize = () => this._clampPos();
      this._wireDrag();
    }

    // ------------------------------------------------------------ lifecycle

    connectedCallback() {
      document.addEventListener('keydown', this._onKey);
      window.addEventListener('message', this._onMessage);
      window.addEventListener('resize', this._onResize);

      if (!this._mo) {
        // Ignore the panel's own attribute changes (open, style while dragging).
        this._mo = new MutationObserver((records) => {
          if (records.some((r) => !(r.type === 'attributes' && r.target === this))) {
            this._schedule();
          }
        });
        this._mo.observe(this, { childList: true, subtree: true, attributes: true, characterData: true });
      }

      // Children may not be parsed yet when the script loads in <head>.
      if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => this._init(), { once: true });
      } else {
        this._init();
      }
    }

    disconnectedCallback() {
      document.removeEventListener('keydown', this._onKey);
      window.removeEventListener('message', this._onMessage);
      window.removeEventListener('resize', this._onResize);
    }

    attributeChangedCallback(name) {
      if (name === 'label') {
        this.shadowRoot.querySelector('.title').textContent = this.getAttribute('label') || 'Tweaks';
      } else if (name === 'spec' && this._ready) {
        this._schedule();
      } else if (name === 'open' && this.hasAttribute('open')) {
        requestAnimationFrame(() => this._clampPos());
      }
    }

    _init() {
      if (this._ready) {
        return;
      }
      this._ready = true;
      this.shadowRoot.querySelector('.title').textContent = this.getAttribute('label') || 'Tweaks';

      const stored = this._load();
      this._extra = { ...(stored.extra || {}) };
      this._build(stored.values || {});
      if (stored.pos) {
        this._setPos(stored.pos.x, stored.pos.y);
      }

      if (new URLSearchParams(location.search).has('tweaks')) {
        this.open();
      }

      // Let later page scripts attach listeners before the first event.
      const fire = () => setTimeout(() => this._emit('init', null, null), 0);
      if (document.readyState === 'complete') {
        fire();
      } else {
        window.addEventListener('load', fire, { once: true });
      }
    }

    _schedule() {
      if (!this._ready || this._pending) {
        return;
      }
      this._pending = true;
      queueMicrotask(() => {
        this._pending = false;
        this._build(this._values);
      });
    }

    // ------------------------------------------------------------ spec

    _readSpec() {
      const specs = [];

      const attr = this.getAttribute('spec');
      const script = this.querySelector(':scope > script[type="application/json"]');
      for (const text of [attr, script && script.textContent]) {
        if (!text) {
          continue;
        }
        try {
          const parsed = JSON.parse(text);
          const arr = Array.isArray(parsed) ? parsed : (parsed.controls || []);
          specs.push(...arr);
          if (!Array.isArray(parsed) && parsed.defaults && !this._overrides) {
            this._overrides = parsed.defaults;
          }
        } catch (e) {
          console.warn('<tweaks-panel>: invalid JSON spec:', e.message);
        }
      }

      for (const el of this.children) {
        const type = CONTROL_TYPES[el.tagName];
        if (!type) {
          continue;
        }
        const raw = { type };
        for (const a of el.attributes) {
          raw[a.name] = a.value;
        }
        if (type === 'toggle' && !el.hasAttribute('value') && el.hasAttribute('checked')) {
          raw.value = true;
        }
        specs.push(raw);
      }

      const seen = new Set();
      return specs.map(normalise).filter((c) => {
        if (!c || seen.has(c.name)) {
          return false;
        }
        seen.add(c.name);
        return true;
      });
    }

    _default(c) {
      if (this._overrides && Object.prototype.hasOwnProperty.call(this._overrides, c.name)) {
        const v = coerce(c, this._overrides[c.name]);
        if (v !== undefined) {
          return v;
        }
      }
      return c.def;
    }

    // (Re)create controls; keep any current value that is still valid.
    _build(current) {
      const prevNames = this._controls.map((c) => c.name);
      this._controls = this._readSpec();

      const values = {};
      for (const c of this._controls) {
        const v = coerce(c, current[c.name]);
        values[c.name] = v === undefined ? this._default(c) : v;
      }

      // Clear what removed controls had applied.
      for (const name of prevNames) {
        if (!(name in values) && !(name in this._extra)) {
          this._unapply(name);
        }
      }

      this._values = values;
      for (const c of this._controls) {
        this._apply(c, values[c.name]);
      }
      for (const [k, v] of Object.entries(this._extra)) {
        this._apply(null, v, k);
      }
      this._renderControls();
    }

    // ------------------------------------------------------------ apply

    _apply(c, value, nameIfNoControl) {
      const name = c ? c.name : nameIfNoControl;
      const root = document.documentElement;

      if (c && c.type === 'color' && String(value).includes('/')) {
        const colors = String(value).split('/').map((s) => s.trim());
        const vars = c.vars.length ? c.vars : colors.map((_, i) => (i === 0 ? name : `${name}-${i + 1}`));
        vars.forEach((v, i) => {
          if (v.startsWith('--') && colors[i] !== undefined) {
            root.style.setProperty(v, colors[i]);
          }
        });
        if (!name.startsWith('--')) {
          root.setAttribute(`data-${kebab(name)}`, String(value));
        }
        return;
      }

      if (name.startsWith('--')) {
        let css = String(value);
        if (typeof value === 'boolean') {
          css = value ? '1' : '0';
        } else if (c && c.type === 'range' && c.unit) {
          css = `${value}${c.unit}`;
        }
        root.style.setProperty(name, css);
        return;
      }

      const attr = `data-${kebab(name)}`;
      if (typeof value === 'boolean') {
        if (value) {
          root.setAttribute(attr, '');
        } else {
          root.removeAttribute(attr);
        }
        return;
      }
      if (value === null || value === undefined) {
        root.removeAttribute(attr);
        return;
      }
      root.setAttribute(attr, String(value));
    }

    _unapply(name) {
      if (name.startsWith('--')) {
        document.documentElement.style.removeProperty(name);
      } else {
        document.documentElement.removeAttribute(`data-${kebab(name)}`);
      }
    }

    // ------------------------------------------------------------ storage

    get storageKey() {
      return `tweaks:${this.getAttribute('storage-key') || location.pathname}`;
    }

    _load() {
      try {
        return JSON.parse(localStorage.getItem(this.storageKey) || '{}') || {};
      } catch (_) {
        return {};
      }
    }

    _save(patch) {
      const data = { ...this._load(), ...patch };
      try {
        localStorage.setItem(this.storageKey, JSON.stringify(data));
      } catch (e) {
        console.warn('<tweaks-panel>: could not save tweaks:', e.name);
      }
    }

    _saveValues() {
      const changed = {};
      for (const c of this._controls) {
        if (this._values[c.name] !== this._default(c)) {
          changed[c.name] = this._values[c.name];
        }
      }
      this._save({ values: changed, extra: this._extra });
    }

    // ------------------------------------------------------------ public API

    getTweaks() {
      return { ...this._extra, ...this._values };
    }

    get values() {
      return this.getTweaks();
    }

    // Default values, e.g. an EDITMODE block. Saved choices still win.
    get defaults() {
      const out = {};
      for (const c of this._controls) {
        out[c.name] = this._default(c);
      }
      return out;
    }

    set defaults(obj) {
      const stored = this._ready ? this._load().values || {} : {};
      this._overrides = obj ? { ...obj } : null;
      if (this._ready) {
        // Reapply: stored choices first, then the new defaults.
        this._build(stored);
        this._emit('defaults', null, null);
      }
    }

    setTweak(name, value) {
      const c = this._controls.find((x) => x.name === name);
      if (c) {
        const v = coerce(c, value);
        if (v === undefined) {
          console.warn(`<tweaks-panel>: ${JSON.stringify(value)} is not a valid value for ${name}`);
          return false;
        }
        this._values[name] = v;
        this._apply(c, v);
        this._syncControl(c);
      } else {
        this._extra[name] = value;
        this._apply(null, value, name);
      }
      this._saveValues();
      this._emit('change', name, c ? this._values[name] : value);
      return true;
    }

    reset() {
      this._extra = {};
      for (const c of this._controls) {
        this._values[c.name] = this._default(c);
        this._apply(c, this._values[c.name]);
      }
      const stored = this._load();
      for (const k of Object.keys(stored.extra || {})) {
        this._unapply(k);
      }
      this._save({ values: {}, extra: {} });
      this._renderControls();
      this._emit('reset', null, null);
    }

    open() {
      this.setAttribute('open', '');
    }

    close() {
      this.removeAttribute('open');
    }

    toggle() {
      this.toggleAttribute('open');
    }

    _emit(reason, name, value) {
      this.dispatchEvent(new CustomEvent('tweakchange', {
        bubbles: true,
        composed: true,
        detail: { values: this.getTweaks(), name, value, reason },
      }));
    }

    // ------------------------------------------------------------ UI

    _renderControls() {
      this._body.textContent = '';
      if (!this._controls.length) {
        const p = document.createElement('div');
        p.className = 'empty';
        p.textContent = 'No controls declared.';
        this._body.append(p);
        return;
      }
      for (const c of this._controls) {
        this._body.append(this._row(c));
      }
    }

    _row(c) {
      const row = document.createElement('div');
      row.className = 'row';
      row.dataset.name = c.name;

      const lab = document.createElement('div');
      lab.className = 'lab';
      const span = document.createElement('span');
      span.textContent = c.label;
      lab.append(span);
      row.append(lab);

      const set = (v) => this.setTweak(c.name, v);

      if (c.type === 'color') {
        if (!c.options.length) {
          const input = document.createElement('input');
          input.type = 'color';
          input.addEventListener('input', () => set(input.value));
          row.append(input);
        } else {
          const sw = document.createElement('div');
          sw.className = 'sw';
          sw.setAttribute('role', 'radiogroup');
          sw.setAttribute('aria-label', c.label);
          c.options.forEach((opt, i) => {
            const b = document.createElement('button');
            b.type = 'button';
            b.setAttribute('role', 'radio');
            b.dataset.value = opt;
            b.title = c.labels[i] || opt;
            const colors = opt.split('/').map((s) => s.trim());
            if (colors.length > 1) {
              b.classList.add('palette');
            }
            for (const col of colors) {
              const seg = document.createElement('span');
              seg.style.background = col;
              b.append(seg);
            }
            b.addEventListener('click', () => set(opt));
            sw.append(b);
          });
          row.append(sw);
        }
      } else if (c.type === 'range') {
        const out = document.createElement('output');
        lab.append(out);
        const input = document.createElement('input');
        input.type = 'range';
        input.min = c.min;
        input.max = c.max;
        input.step = c.step;
        input.setAttribute('aria-label', c.label);
        input.addEventListener('input', () => set(parseFloat(input.value)));
        row.append(input);
      } else if (c.type === 'select' && c.as === 'segmented') {
        const seg = document.createElement('div');
        seg.className = 'seg';
        seg.setAttribute('role', 'radiogroup');
        seg.setAttribute('aria-label', c.label);
        c.options.forEach((opt, i) => {
          const b = document.createElement('button');
          b.type = 'button';
          b.setAttribute('role', 'radio');
          b.dataset.value = opt;
          b.textContent = c.labels[i] || opt;
          b.addEventListener('click', () => set(opt));
          seg.append(b);
        });
        row.append(seg);
      } else if (c.type === 'select') {
        const sel = document.createElement('select');
        sel.setAttribute('aria-label', c.label);
        c.options.forEach((opt, i) => {
          const o = document.createElement('option');
          o.value = opt;
          o.textContent = c.labels[i] || opt;
          sel.append(o);
        });
        sel.addEventListener('change', () => set(sel.value));
        row.append(sel);
      } else if (c.type === 'toggle') {
        row.classList.add('inline');
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'switch';
        b.setAttribute('role', 'switch');
        b.setAttribute('aria-label', c.label);
        b.addEventListener('click', () => set(!this._values[c.name]));
        row.append(b);
      } else if (c.type === 'text') {
        const input = document.createElement('input');
        input.type = 'text';
        input.setAttribute('aria-label', c.label);
        input.addEventListener('input', () => set(input.value));
        row.append(input);
      }

      this._syncControl(c, row);
      return row;
    }

    _syncControl(c, rowEl) {
      const row = rowEl || this._body.querySelector(`.row[data-name="${CSS.escape(c.name)}"]`);
      if (!row) {
        return;
      }
      const v = this._values[c.name];

      if (c.type === 'color' || (c.type === 'select' && c.as === 'segmented')) {
        row.querySelectorAll('[role="radio"]').forEach((b) => {
          b.setAttribute('aria-checked', String(b.dataset.value === v));
        });
        const picker = row.querySelector('input[type="color"]');
        if (picker && /^#[0-9a-f]{6}$/i.test(v)) {
          picker.value = v;
        }
      } else if (c.type === 'range') {
        const input = row.querySelector('input');
        if (parseFloat(input.value) !== v) {
          input.value = v;
        }
        row.querySelector('output').textContent = `${+v.toFixed(4)}${c.unit}`;
      } else if (c.type === 'select') {
        row.querySelector('select').value = v;
      } else if (c.type === 'toggle') {
        row.querySelector('.switch').setAttribute('aria-checked', String(Boolean(v)));
      } else if (c.type === 'text') {
        const input = row.querySelector('input');
        if (input.value !== v) {
          input.value = v;
        }
      }
    }

    // ------------------------------------------------------------ open / close

    _onKey(e) {
      const key = (this.getAttribute('key') || 't').toLowerCase();
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.isComposing) {
        return;
      }
      if ((e.key || '').toLowerCase() !== key) {
        return;
      }
      const target = e.composedPath()[0];
      if (isEditable(target)) {
        return;
      }
      this.toggle();
    }

    // Same open/close messages a hosting editor would send.
    _onMessage(e) {
      const type = e.data && e.data.type;
      if (type === '__activate_edit_mode') {
        this.open();
      } else if (type === '__deactivate_edit_mode') {
        this.close();
      }
    }

    // ------------------------------------------------------------ dragging

    _wireDrag() {
      let drag = null;

      this._head.addEventListener('pointerdown', (e) => {
        if (e.button !== 0 || e.target.closest('button')) {
          return;
        }
        const r = this.getBoundingClientRect();
        drag = { dx: e.clientX - r.left, dy: e.clientY - r.top };
        this._head.setPointerCapture(e.pointerId);
        this._head.classList.add('dragging');
        e.preventDefault();
      });

      this._head.addEventListener('pointermove', (e) => {
        if (drag) {
          this._setPos(e.clientX - drag.dx, e.clientY - drag.dy);
        }
      });

      const end = () => {
        if (!drag) {
          return;
        }
        drag = null;
        this._head.classList.remove('dragging');
        this._save({ pos: this._pos });
      };
      this._head.addEventListener('pointerup', end);
      this._head.addEventListener('pointercancel', end);

      this._head.addEventListener('dblclick', (e) => {
        if (e.target.closest('button')) {
          return;
        }
        this._pos = null;
        this.style.left = this.style.top = this.style.right = this.style.bottom = '';
        this._save({ pos: null });
      });
    }

    _setPos(x, y) {
      this._pos = { x: Math.round(x), y: Math.round(y) };
      this.style.right = 'auto';
      this.style.bottom = 'auto';
      this.style.left = `${this._pos.x}px`;
      this.style.top = `${this._pos.y}px`;
      this._clampPos();
    }

    // Keep the header on screen after a drag or a window resize.
    _clampPos() {
      if (!this._pos || !this.hasAttribute('open')) {
        return;
      }
      const r = this.getBoundingClientRect();
      const x = Math.min(Math.max(0, this._pos.x), Math.max(0, innerWidth - r.width));
      const y = Math.min(Math.max(0, this._pos.y), Math.max(0, innerHeight - 40));
      this.style.left = `${x}px`;
      this.style.top = `${y}px`;
    }
  }

  // Declaration-only children: defined so they are valid, never rendered.
  for (const tag of Object.keys(CONTROL_TYPES)) {
    const name = tag.toLowerCase();
    if (!customElements.get(name)) {
      customElements.define(name, class extends HTMLElement {});
    }
  }

  if (!customElements.get(TAG)) {
    customElements.define(TAG, TweaksPanel);
  }
})();
