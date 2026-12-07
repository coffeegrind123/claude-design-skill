/*
 * image-slot.js
 * <image-slot>: an image placeholder the viewer fills by dropping or picking a file.
 *
 * - Empty: striped box with a monospace label and the slot's live size.
 * - Filled: the image, clipped to the shape, with Replace / Remove on hover.
 * - Drag the image to reframe it (object-position); double-click recentres.
 * - Picked images are downscaled (long side <= 1600px, WebP or JPEG) and saved
 *   to localStorage with the framing, so they survive a reload.
 *
 * Dependency-free, works from file:// and http. Original work for the
 * claude-design skill. MIT licence.
 */
(() => {
  'use strict';

  const TAG = 'image-slot';
  const STORE_VERSION = 1;

  // Attempts in order until one fits in localStorage: [long side px, quality].
  const SAVE_LADDER = [[1600, 0.85], [1200, 0.8], [900, 0.75], [640, 0.7]];

  const RADIUS_DEFAULT = 16;
  const DRAG_THRESHOLD = 3;

  const CSS = `
    :host { display: block; position: relative; width: 100%; height: 100%; aspect-ratio: 3 / 2; min-width: 0;
            --slot-bg: #ecebe8; --slot-stripe: #e2e1dd; --slot-fg: #6f6d68; --slot-accent: #2a6fdb;
            --slot-control-bg: rgba(20,20,20,.72); --slot-control-fg: #fff; }
    :host([shape="circle"]) { aspect-ratio: 1; }
    :host([hidden]) { display: none; }
    * { box-sizing: border-box; }
    .frame { position: absolute; inset: 0; overflow: hidden; border-radius: var(--r, 0); isolation: isolate; }
    .empty { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center;
             gap: 6px; padding: 12px; text-align: center; cursor: pointer; color: var(--slot-fg);
             background: repeating-linear-gradient(135deg, var(--slot-bg) 0 9px, var(--slot-stripe) 9px 18px);
             font: 500 12px/1.35 ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", monospace;
             letter-spacing: .02em; border: 0; width: 100%; height: 100%; }
    .empty:focus-visible { outline: 2px solid var(--slot-accent); outline-offset: -2px; }
    .label { max-width: 100%; padding: 3px 7px; border-radius: 4px; background: var(--slot-bg); overflow-wrap: anywhere; }
    .meta { opacity: .75; font-size: 11px; background: var(--slot-bg); padding: 1px 6px; border-radius: 4px; }
    .hint { opacity: 0; font-size: 11px; transition: opacity .15s; background: var(--slot-bg); padding: 1px 6px; border-radius: 4px; }
    :host(:hover) .hint, .empty:focus-visible .hint { opacity: .85; }
    img { position: absolute; inset: 0; width: 100%; height: 100%; display: block; object-fit: var(--fit, cover);
          object-position: var(--pos, 50% 50%); user-select: none; -webkit-user-select: none; -webkit-user-drag: none; touch-action: none; }
    img.pannable { cursor: grab; }
    img.panning { cursor: grabbing; }
    .ctrl { position: absolute; top: 8px; right: 8px; z-index: 2; display: flex; gap: 6px; opacity: 0; transition: opacity .15s;
            pointer-events: none; }
    :host(:hover) .ctrl, .ctrl:focus-within { opacity: 1; pointer-events: auto; }
    :host([shape="circle"]) .ctrl, :host([shape="pill"]) .ctrl { top: 50%; right: 50%; transform: translate(50%, -50%); }
    .ctrl button { font: 500 11px/1 system-ui, sans-serif; color: var(--slot-control-fg); background: var(--slot-control-bg);
                   border: 0; border-radius: 6px; padding: 6px 8px; cursor: pointer; backdrop-filter: blur(6px); }
    .ctrl button:hover { filter: brightness(1.25); }
    .over::after { content: ""; position: absolute; inset: 0; z-index: 3; border-radius: inherit; pointer-events: none;
                   background: color-mix(in srgb, var(--slot-accent) 14%, transparent);
                   box-shadow: inset 0 0 0 2px var(--slot-accent); }
    .toast { position: absolute; left: 8px; right: 8px; bottom: 8px; z-index: 4; padding: 6px 8px; border-radius: 6px;
             background: var(--slot-control-bg); color: var(--slot-control-fg); font: 11px/1.3 system-ui, sans-serif;
             text-align: center; pointer-events: none; }
    .toast[hidden], .empty[hidden], img[hidden], .ctrl[hidden] { display: none; }
    input { display: none; }
    :host([locked]) .ctrl, :host([locked]) .hint { display: none; }
    :host([locked]) .empty { cursor: default; }
    @media print { .ctrl, .hint, .toast { display: none !important; } }
  `;

  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

  const parsePos = (s) => {
    const m = /^\s*(-?[\d.]+)%\s+(-?[\d.]+)%\s*$/.exec(s || '');
    return m ? [parseFloat(m[1]), parseFloat(m[2])] : [50, 50];
  };

  const fmtPos = ([x, y]) => `${Math.round(x * 10) / 10}% ${Math.round(y * 10) / 10}%`;

  const toCssLength = (v) => (/^\d+(\.\d+)?$/.test(String(v).trim()) ? `${v}px` : v);

  const isQuotaError = (e) => e && (e.name === 'QuotaExceededError' || e.name === 'NS_ERROR_DOM_QUOTA_REACHED' || e.code === 22);

  function loadImage(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => resolve({ img, url });
      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error(`could not decode ${file.name || 'image'}`));
      };
      img.src = url;
    });
  }

  // Draw to a canvas no larger than maxSide and encode. WebP keeps alpha;
  // browsers that can't encode WebP fall back to JPEG over white.
  function encode(img, maxSide, quality) {
    const w = img.naturalWidth || img.width;
    const h = img.naturalHeight || img.height;
    const k = Math.min(1, maxSide / Math.max(w, h));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(w * k));
    canvas.height = Math.max(1, Math.round(h * k));
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    const webp = canvas.toDataURL('image/webp', quality);
    if (webp.startsWith('data:image/webp')) {
      return webp;
    }

    ctx.globalCompositeOperation = 'destination-over';
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', quality);
  }

  class ImageSlot extends HTMLElement {
    static get observedAttributes() {
      return ['src', 'placeholder', 'shape', 'radius', 'fit', 'width', 'height', 'storage-key', 'id'];
    }

    constructor() {
      super();
      this._user = null;      // { src, pos } from the viewer (persisted)
      this._pos = null;       // current framing, "x% y%"
      this._loaded = false;
      this._toastTimer = 0;

      const root = this.attachShadow({ mode: 'open' });
      root.innerHTML = `<style>${CSS}</style>
        <div class="frame" part="frame">
          <button class="empty" part="placeholder" type="button">
            <span class="label"></span><span class="meta"></span><span class="hint">drop an image or click</span>
          </button>
          <img part="image" alt="" hidden draggable="false">
          <div class="ctrl" part="controls" hidden>
            <button type="button" data-act="replace">Replace</button>
            <button type="button" data-act="clear">Remove</button>
          </div>
          <div class="toast" role="status" hidden></div>
        </div>
        <input type="file" accept="image/*">`;

      this._frame = root.querySelector('.frame');
      this._empty = root.querySelector('.empty');
      this._img = root.querySelector('img');
      this._ctrl = root.querySelector('.ctrl');
      this._toast = root.querySelector('.toast');
      this._input = root.querySelector('input');

      this._wire();
    }

    // ------------------------------------------------------------ lifecycle

    connectedCallback() {
      if (!this.id && !this.hasAttribute('storage-key') && !ImageSlot._warned) {
        ImageSlot._warned = true;
        console.warn('<image-slot>: give each slot an id (or storage-key) so dropped images persist.');
      }

      if (!this._loaded) {
        this._loaded = true;
        this._user = this._read();
        if (this._user && this._user.pos) {
          this._pos = this._user.pos;
        }
      }

      if (!this._ro) {
        this._ro = new ResizeObserver(() => this._meta());
      }
      this._ro.observe(this);
      this._render();
    }

    disconnectedCallback() {
      if (this._ro) {
        this._ro.disconnect();
      }
    }

    attributeChangedCallback(name, oldVal, newVal) {
      if (oldVal === newVal) {
        return;
      }
      if ((name === 'id' || name === 'storage-key') && this.isConnected) {
        this._user = this._read();
        this._pos = this._user && this._user.pos ? this._user.pos : null;
      }
      this._render();
    }

    // ------------------------------------------------------------ public API

    get storageKey() {
      const explicit = this.getAttribute('storage-key');
      if (explicit) {
        return explicit;
      }
      if (!this.id) {
        return null;
      }
      return `image-slot:${location.pathname}#${this.id}`;
    }

    // The image currently shown (user image wins over the src attribute).
    get currentSrc() {
      return (this._user && this._user.src) || this.getAttribute('src') || '';
    }

    get position() {
      return this._pos || '50% 50%';
    }

    set position(v) {
      this._pos = fmtPos(parsePos(v));
      this._img.style.setProperty('--pos', this._pos);
      this._persist({ ...(this._user || {}), pos: this._pos });
    }

    // Load a File or Blob as if the viewer had dropped it.
    async setFile(file) {
      if (!file || !/^image\//.test(file.type || '')) {
        this._flash('That file is not an image.');
        return false;
      }

      let decoded;
      try {
        decoded = await loadImage(file);
      } catch (e) {
        this._flash('Could not read that image.');
        console.warn('<image-slot>:', e.message);
        return false;
      }

      const { img, url } = decoded;
      let saved = false;
      let src = null;
      const key = this.storageKey;
      try {
        for (const [side, q] of SAVE_LADDER) {
          src = encode(img, side, q);
          if (!key) {
            break;
          }
          const result = this._write({ src, pos: '50% 50%', name: file.name || '' });
          if (result === 'ok') {
            saved = true;
            break;
          }
          if (result !== 'quota') {
            break;
          }
        }
      } finally {
        URL.revokeObjectURL(url);
      }

      this._user = { src, pos: '50% 50%', name: file.name || '' };
      this._pos = '50% 50%';
      this._render();

      if (!key) {
        this._flash('Shown, not saved: this slot has no id.');
      } else if (!saved) {
        this._flash('Shown, not saved: browser storage is full.');
      }
      this._emit(saved);
      return saved;
    }

    // Use an image URL (http(s) or data:) as the viewer's choice.
    setUrl(url) {
      this._user = { src: url, pos: '50% 50%' };
      this._pos = '50% 50%';
      const saved = this.storageKey ? this._write(this._user) === 'ok' : false;
      this._render();
      if (!saved) {
        this._flash(this.storageKey ? 'Shown, not saved: browser storage is full.' : 'Shown, not saved: this slot has no id.');
      }
      this._emit(saved);
    }

    // Forget the viewer's image and framing; fall back to src or the placeholder.
    clear() {
      this._user = null;
      this._pos = null;
      const key = this.storageKey;
      if (key) {
        try {
          localStorage.removeItem(key);
        } catch (_) {
          // storage unavailable: nothing to remove
        }
      }
      this._render();
      this._emit(false);
    }

    // ------------------------------------------------------------ storage

    _read() {
      const key = this.storageKey;
      if (!key) {
        return null;
      }
      try {
        const raw = localStorage.getItem(key);
        if (!raw) {
          return null;
        }
        const data = JSON.parse(raw);
        return data && data.v === STORE_VERSION ? data : null;
      } catch (_) {
        return null;
      }
    }

    // Returns 'ok', 'quota' or 'unavailable'.
    _write(data) {
      const key = this.storageKey;
      if (!key) {
        return 'unavailable';
      }
      try {
        localStorage.setItem(key, JSON.stringify({ v: STORE_VERSION, ...data }));
        return 'ok';
      } catch (e) {
        return isQuotaError(e) ? 'quota' : 'unavailable';
      }
    }

    _persist(data) {
      this._user = data;
      const r = this._write(data);
      if (r === 'quota') {
        this._flash('Framing not saved: browser storage is full.');
      }
      this._emit(r === 'ok');
    }

    _emit(saved) {
      this.dispatchEvent(new CustomEvent('imageslotchange', {
        bubbles: true,
        composed: true,
        detail: { id: this.id, src: this.currentSrc, position: this.position, saved },
      }));
    }

    // ------------------------------------------------------------ rendering

    _render() {
      const shape = this.getAttribute('shape') || 'rect';
      let r = '0';
      if (shape === 'rounded') {
        r = toCssLength(this.getAttribute('radius') || RADIUS_DEFAULT);
      } else if (shape === 'circle') {
        r = '50%';
      } else if (shape === 'pill') {
        r = '9999px';
      } else if (this.hasAttribute('radius')) {
        r = toCssLength(this.getAttribute('radius'));
      }
      this._frame.style.setProperty('--r', r);

      // Only touch inline size when the attributes ask for it, so a
      // user-written style="width:..." is never cleared.
      const w = this.getAttribute('width');
      const h = this.getAttribute('height');
      if (w || h || this._sized) {
        this.style.width = w ? toCssLength(w) : '';
        this.style.height = h ? toCssLength(h) : (w ? 'auto' : '');
        this.style.aspectRatio = w && h ? 'auto' : '';
        this._sized = Boolean(w || h);
      }

      const fit = this.getAttribute('fit') === 'contain' ? 'contain' : 'cover';
      this._img.style.setProperty('--fit', fit);
      this._img.style.setProperty('--pos', this.position);

      this._empty.querySelector('.label').textContent = this.getAttribute('placeholder') || 'Image';

      const src = this.currentSrc;
      const filled = Boolean(src);
      if (filled && this._img.getAttribute('src') !== src) {
        this._img.src = src;
      }
      if (!filled) {
        this._img.removeAttribute('src');
      }
      this._img.alt = this.getAttribute('alt') || this.getAttribute('placeholder') || '';
      this._img.hidden = !filled;
      this._empty.hidden = filled;
      this._ctrl.hidden = !filled;
      this._ctrl.querySelector('[data-act="clear"]').hidden = !(this._user && this._user.src);
      this._meta();
    }

    _meta() {
      const meta = this._empty.querySelector('.meta');
      const w = Math.round(this.clientWidth);
      const h = Math.round(this.clientHeight);
      meta.textContent = w && h ? `${w} × ${h}` : '';
    }

    _flash(msg) {
      this._toast.textContent = msg;
      this._toast.hidden = false;
      clearTimeout(this._toastTimer);
      this._toastTimer = setTimeout(() => {
        this._toast.hidden = true;
      }, 3200);
    }

    _locked() {
      return this.hasAttribute('locked');
    }

    // ------------------------------------------------------------ interaction

    _wire() {
      this._empty.addEventListener('click', () => {
        if (!this._locked()) {
          this._input.click();
        }
      });

      this._input.addEventListener('change', () => {
        const file = this._input.files && this._input.files[0];
        this._input.value = '';
        if (file) {
          this.setFile(file);
        }
      });

      this._ctrl.addEventListener('click', (e) => {
        const act = e.target.closest('button') && e.target.closest('button').dataset.act;
        if (act === 'replace') {
          this._input.click();
        } else if (act === 'clear') {
          this.clear();
        }
      });

      this._wireDrop();
      this._wirePan();
    }

    _wireDrop() {
      let depth = 0;
      const hasFiles = (e) => e.dataTransfer && [...e.dataTransfer.types].some((t) => t === 'Files' || t === 'text/uri-list');

      this.addEventListener('dragenter', (e) => {
        if (this._locked() || !hasFiles(e)) {
          return;
        }
        e.preventDefault();
        depth += 1;
        this._frame.classList.add('over');
      });

      this.addEventListener('dragover', (e) => {
        if (this._locked() || !hasFiles(e)) {
          return;
        }
        e.preventDefault();
        e.dataTransfer.dropEffect = 'copy';
      });

      this.addEventListener('dragleave', () => {
        depth = Math.max(0, depth - 1);
        if (!depth) {
          this._frame.classList.remove('over');
        }
      });

      this.addEventListener('drop', (e) => {
        if (this._locked()) {
          return;
        }
        e.preventDefault();
        depth = 0;
        this._frame.classList.remove('over');

        const files = [...(e.dataTransfer.files || [])];
        const file = files.find((f) => /^image\//.test(f.type));
        if (file) {
          this.setFile(file);
          return;
        }
        if (files.length) {
          this._flash('That file is not an image.');
          return;
        }

        const uri = (e.dataTransfer.getData('text/uri-list') || '').split(/\r?\n/).find((l) => l && !l.startsWith('#'));
        if (uri && /^(https?:|data:image\/)/i.test(uri)) {
          this.setUrl(uri.trim());
        }
      });
    }

    // Drag the image to change object-position. Only axes where the
    // rendered image overflows the box can move.
    _wirePan() {
      const img = this._img;
      let drag = null;

      const overflow = () => {
        const W = img.clientWidth;
        const H = img.clientHeight;
        const nw = img.naturalWidth;
        const nh = img.naturalHeight;
        if (!W || !H || !nw || !nh) {
          return [0, 0];
        }
        const cover = this.getAttribute('fit') !== 'contain';
        const k = cover ? Math.max(W / nw, H / nh) : Math.min(W / nw, H / nh);
        return [nw * k - W, nh * k - H];
      };

      const refreshCursor = () => {
        const [ox, oy] = overflow();
        img.classList.toggle('pannable', !this._locked() && (ox > 0.5 || oy > 0.5));
      };
      img.addEventListener('load', refreshCursor);
      new ResizeObserver(refreshCursor).observe(img);

      img.addEventListener('pointerdown', (e) => {
        if (this._locked() || e.button !== 0) {
          return;
        }
        const [ox, oy] = overflow();
        if (ox <= 0.5 && oy <= 0.5) {
          return;
        }
        e.preventDefault();
        img.setPointerCapture(e.pointerId);
        drag = { x: e.clientX, y: e.clientY, ox, oy, start: parsePos(this.position), moved: false };
        img.classList.add('panning');
      });

      img.addEventListener('pointermove', (e) => {
        if (!drag) {
          return;
        }
        const dx = e.clientX - drag.x;
        const dy = e.clientY - drag.y;
        if (Math.abs(dx) + Math.abs(dy) > DRAG_THRESHOLD) {
          drag.moved = true;
        }
        // Scale screen pixels to element pixels when a CSS transform shrinks us.
        const k = img.clientWidth / (img.getBoundingClientRect().width || img.clientWidth);
        const px = drag.ox > 0.5 ? clamp(drag.start[0] - (dx * k / drag.ox) * 100, 0, 100) : drag.start[0];
        const py = drag.oy > 0.5 ? clamp(drag.start[1] - (dy * k / drag.oy) * 100, 0, 100) : drag.start[1];
        this._pos = fmtPos([px, py]);
        img.style.setProperty('--pos', this._pos);
      });

      const end = () => {
        if (!drag) {
          return;
        }
        const moved = drag.moved;
        drag = null;
        img.classList.remove('panning');
        if (moved) {
          this._persist({ ...(this._user || {}), pos: this._pos });
        }
      };
      img.addEventListener('pointerup', end);
      img.addEventListener('pointercancel', end);

      img.addEventListener('dblclick', () => {
        if (!this._locked()) {
          this.position = '50% 50%';
        }
      });
    }
  }

  if (!customElements.get(TAG)) {
    customElements.define(TAG, ImageSlot);
  }
})();
