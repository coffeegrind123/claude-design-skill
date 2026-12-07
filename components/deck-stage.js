/*!
 * deck-stage.js: a <deck-stage> custom element for HTML slide decks.
 * Original open-source implementation. MIT License.
 *
 * Each direct child element (normally <section>) is one slide, laid out on
 * a fixed canvas (default 1920x1080) and scaled to fit the window with
 * letterboxing. Keyboard and touch navigation, a slide counter, an optional
 * label rail, #N deep links, a speaker-notes window and one-slide-per-page
 * printing are built in. No dependencies; works from file:// and http.
 */
(() => {
  'use strict';

  if (customElements.get('deck-stage')) {
    return;
  }

  const TAG = 'deck-stage';
  const DEFAULT_W = 1920;
  const DEFAULT_H = 1080;
  const NON_SLIDE = new Set(['SCRIPT', 'STYLE', 'TEMPLATE', 'LINK', 'META', 'NOSCRIPT']);
  const STORE_PREFIX = 'deck-stage:';
  const PAGE_STYLE_ID = 'deck-stage-page-style';
  const DIGIT_WINDOW_MS = 700;
  const OVERLAY_IDLE_MS = 2200;
  const SWIPE_MIN_PX = 50;

  const SHADOW_CSS = `
    :host {
      position: fixed; inset: 0; display: block; overflow: hidden;
      background: var(--deck-letterbox, #0d0d0f);
      print-color-adjust: exact; -webkit-print-color-adjust: exact;
    }
    :host([noscale]) {
      position: absolute; left: 0; top: 0; right: auto; bottom: auto;
      width: var(--deck-w); height: var(--deck-h); background: none;
    }
    .viewport { position: absolute; top: 0; right: 0; bottom: 0; left: 0; overflow: hidden; }
    .canvas {
      position: absolute; left: 0; top: 0;
      width: var(--deck-w); height: var(--deck-h);
      transform-origin: 0 0; overflow: hidden;
    }
    :host([noscale]) .canvas { transform: none !important; }
    ::slotted([data-deck-slide]) {
      position: absolute; left: 0; top: 0; margin: 0;
      width: var(--deck-w); height: var(--deck-h);
      box-sizing: border-box; overflow: hidden;
      background: #fff; color: #111;
      visibility: hidden;
    }
    ::slotted([data-deck-active]) { visibility: visible; }

    .rail {
      position: absolute; top: 0; bottom: 0; left: 0; width: 188px;
      box-sizing: border-box; overflow-y: auto; padding: 12px 10px;
      background: #17171a; border-right: 1px solid #2a2a2f;
      font: 12px/1.3 system-ui, -apple-system, "Segoe UI", sans-serif; color: #c9c9d1;
    }
    :host([noscale]) .rail, :host([no-rail]) .rail { display: none; }
    @media (max-width: 640px) { .rail { display: none; } }
    .rail ol { list-style: none; margin: 0; padding: 0; display: grid; gap: 10px; }
    .thumb {
      all: unset; box-sizing: border-box; display: block; width: 100%; cursor: pointer;
      border-radius: 6px; padding: 4px; border: 2px solid transparent;
    }
    .thumb:hover { background: #222227; }
    .thumb:focus-visible { outline: 2px solid #7aa2ff; outline-offset: 1px; }
    .thumb[aria-current="true"] { border-color: #7aa2ff; background: #222227; }
    .thumb .card {
      display: grid; place-items: center; aspect-ratio: var(--deck-ratio);
      border-radius: 3px; overflow: hidden; box-shadow: 0 0 0 1px #0006 inset;
      font-size: 22px; font-weight: 600;
    }
    .thumb .label {
      display: block; margin-top: 5px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
    }

    .overlay {
      position: absolute; right: 16px; bottom: 16px; display: flex; align-items: center; gap: 2px;
      padding: 4px; border-radius: 999px; background: rgb(20 20 24 / .78); color: #f2f2f5;
      font: 13px/1 system-ui, -apple-system, "Segoe UI", sans-serif;
      font-variant-numeric: tabular-nums; user-select: none;
      opacity: 1; transition: opacity .3s;
    }
    .overlay.idle:not(:hover) { opacity: 0; }
    :host([noscale]) .overlay { display: none; }
    .overlay button {
      all: unset; cursor: pointer; width: 28px; height: 28px; border-radius: 50%;
      display: grid; place-items: center; font-size: 16px;
    }
    .overlay button:hover { background: rgb(255 255 255 / .14); }
    .overlay button:focus-visible { outline: 2px solid #7aa2ff; }
    .overlay .count { padding: 0 8px; min-width: 52px; text-align: center; }

    @media print {
      :host, :host([noscale]) {
        position: static !important; display: block !important; overflow: visible !important;
        width: auto !important; height: auto !important; background: none !important;
      }
      .rail, .overlay { display: none !important; }
      .viewport, .canvas {
        position: static !important; overflow: visible !important; transform: none !important;
        width: auto !important; height: auto !important; background: none !important;
      }
      ::slotted([data-deck-slide]) {
        position: relative !important; left: auto !important; top: auto !important;
        width: var(--deck-w) !important; height: var(--deck-h) !important;
        visibility: visible !important; overflow: hidden !important;
        break-after: page; page-break-after: always;
      }
      ::slotted([data-deck-last]) { break-after: auto; page-break-after: auto; }
    }
  `;

  const isEditable = (el) => {
    if (!el || !(el instanceof Element)) {
      return false;
    }
    if (el.isContentEditable) {
      return true;
    }
    return /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName);
  };

  const pad2 = (n) => String(n).padStart(2, '0');

  const readPositiveInt = (value, fallback) => {
    const n = parseInt(value, 10);
    return Number.isFinite(n) && n > 0 ? n : fallback;
  };

  const store = {
    key() {
      return STORE_PREFIX + location.pathname;
    },
    get() {
      try {
        const raw = localStorage.getItem(this.key());
        return raw === null ? null : parseInt(raw, 10);
      } catch (_) {
        return null;
      }
    },
    set(index) {
      try {
        localStorage.setItem(this.key(), String(index));
      } catch (_) {
        /* storage may be disabled; position memory is best-effort */
      }
    },
  };

  class DeckStage extends HTMLElement {
    static get observedAttributes() {
      return ['width', 'height', 'noscale', 'no-rail'];
    }

    constructor() {
      super();
      this._slides = [];
      this._index = 0;
      this._started = false;
      this._digits = '';
      this._digitTimer = 0;
      this._idleTimer = 0;
      this._notesWin = null;
      this._notesStart = 0;
      this._notesTick = 0;
      this._touchX = null;

      const root = this.attachShadow({ mode: 'open' });
      root.innerHTML = `
        <style>${SHADOW_CSS}</style>
        <nav class="rail" part="rail" aria-label="Slides"><ol></ol></nav>
        <div class="viewport" part="viewport">
          <div class="canvas" part="canvas"><slot></slot></div>
        </div>
        <div class="overlay" part="overlay">
          <button type="button" class="prev" aria-label="Previous slide">&#8249;</button>
          <span class="count" aria-live="polite"></span>
          <button type="button" class="next" aria-label="Next slide">&#8250;</button>
        </div>`;

      this._rail = root.querySelector('.rail');
      this._railList = root.querySelector('.rail ol');
      this._viewport = root.querySelector('.viewport');
      this._canvas = root.querySelector('.canvas');
      this._overlay = root.querySelector('.overlay');
      this._count = root.querySelector('.count');

      root.querySelector('.prev').addEventListener('click', () => this._go(this._index - 1, 'click'));
      root.querySelector('.next').addEventListener('click', () => this._go(this._index + 1, 'click'));
      this._railList.addEventListener('click', (e) => {
        const btn = e.target.closest('.thumb');
        if (btn) {
          this._go(Number(btn.dataset.index), 'rail');
        }
      });

      this._onKey = this._onKey.bind(this);
      this._onHash = this._onHash.bind(this);
      this._layout = this._layout.bind(this);
      this._onPointer = this._onPointer.bind(this);
      this._onBeforePrint = this._onBeforePrint.bind(this);
      this._onAfterPrint = this._onAfterPrint.bind(this);
      this._onPrintMedia = (e) => (e.matches ? this._onBeforePrint() : this._onAfterPrint());
      this._onTouchStart = (e) => {
        this._touchX = e.touches.length === 1 ? e.touches[0].clientX : null;
      };
      this._onTouchEnd = (e) => {
        if (this._touchX === null || !e.changedTouches.length) {
          return;
        }
        const dx = e.changedTouches[0].clientX - this._touchX;
        this._touchX = null;
        if (Math.abs(dx) >= SWIPE_MIN_PX) {
          this._go(this._index + (dx < 0 ? 1 : -1), 'swipe');
        }
      };

      this._resizeObs = new ResizeObserver(this._layout);
      this._childObs = new MutationObserver(() => this._collect(true));
      this._printMql = window.matchMedia('print');
    }

    connectedCallback() {
      this._applySize();
      document.addEventListener('keydown', this._onKey);
      window.addEventListener('hashchange', this._onHash);
      window.addEventListener('resize', this._layout);
      window.addEventListener('beforeprint', this._onBeforePrint);
      window.addEventListener('afterprint', this._onAfterPrint);
      this._printMql.addEventListener('change', this._onPrintMedia);
      this.addEventListener('pointermove', this._onPointer);
      this.addEventListener('touchstart', this._onTouchStart, { passive: true });
      this.addEventListener('touchend', this._onTouchEnd, { passive: true });
      this._resizeObs.observe(this);
      this._childObs.observe(this, { childList: true });

      // Children may not be parsed yet when the script sits before the
      // markup, so start once the document has been parsed.
      if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => this._start(), { once: true });
      } else {
        this._start();
      }
    }

    disconnectedCallback() {
      document.removeEventListener('keydown', this._onKey);
      window.removeEventListener('hashchange', this._onHash);
      window.removeEventListener('resize', this._layout);
      window.removeEventListener('beforeprint', this._onBeforePrint);
      window.removeEventListener('afterprint', this._onAfterPrint);
      this._printMql.removeEventListener('change', this._onPrintMedia);
      this._resizeObs.disconnect();
      this._childObs.disconnect();
      clearInterval(this._notesTick);
    }

    attributeChangedCallback(name) {
      if (name === 'width' || name === 'height') {
        this._applySize();
      }
      this._layout();
    }

    // Public API ------------------------------------------------------------

    get index() {
      return this._index;
    }

    get total() {
      return this._slides.length;
    }

    get slides() {
      return this._slides.slice();
    }

    goTo(n) {
      this._go(n, 'api');
    }

    next() {
      this._go(this._index + 1, 'api');
    }

    prev() {
      this._go(this._index - 1, 'api');
    }

    // Setup -----------------------------------------------------------------

    _start() {
      if (this._started || !this.isConnected) {
        return;
      }
      this._started = true;
      this._collect(false);

      const fromHash = this._hashIndex();
      const fromStore = store.get();
      let start = 0;
      if (fromHash !== null) {
        start = fromHash;
      } else if (fromStore !== null && fromStore >= 0 && fromStore < this._slides.length) {
        start = fromStore;
      }

      this._index = this._clamp(start);
      this._render(-1);
      this._layout();
      this._kickIdle();

      // Dispatch the initial event after the current script, so listeners
      // registered by later inline scripts still receive it.
      setTimeout(() => this._announce(-1, 'init'), 0);
    }

    _applySize() {
      this._w = readPositiveInt(this.getAttribute('width'), DEFAULT_W);
      this._h = readPositiveInt(this.getAttribute('height'), DEFAULT_H);
      this.style.setProperty('--deck-w', this._w + 'px');
      this.style.setProperty('--deck-h', this._h + 'px');
      this.style.setProperty('--deck-ratio', this._w + ' / ' + this._h);

      // @page cannot live in a shadow root, so the page box goes in the
      // document. Inserted first in <head> so an author rule still wins.
      let style = document.getElementById(PAGE_STYLE_ID);
      if (!style) {
        style = document.createElement('style');
        style.id = PAGE_STYLE_ID;
        const head = document.head || document.documentElement;
        head.insertBefore(style, head.firstChild);
      }
      style.textContent =
        `@page { size: ${this._w}px ${this._h}px; margin: 0; }\n` +
        '@media print { html, body { margin: 0 !important; padding: 0 !important; background: none !important; } }';
    }

    _collect(keepCurrent) {
      if (!this._started) {
        return;
      }
      const current = this._slides[this._index];
      this._slides = Array.from(this.children).filter((el) => !NON_SLIDE.has(el.tagName));
      const notes = this._notesFromJson();

      this._slides.forEach((slide, i) => {
        slide.setAttribute('data-deck-slide', '');
        slide.toggleAttribute('data-deck-last', i === this._slides.length - 1);
        const label = this._label(slide, i);
        slide.setAttribute('data-screen-label', pad2(i + 1) + ' ' + label);
        if (notes && notes[i] != null && !slide.hasAttribute('data-speaker-notes')) {
          slide._deckJsonNotes = String(notes[i]);
        }
      });

      this._buildRail();

      if (keepCurrent) {
        const found = current ? this._slides.indexOf(current) : -1;
        const prev = this._index;
        this._index = this._clamp(found >= 0 ? found : this._index);
        this._render(prev);
      }
    }

    _notesFromJson() {
      const el = document.getElementById('speaker-notes');
      if (!el || el.type !== 'application/json') {
        return null;
      }
      try {
        const data = JSON.parse(el.textContent);
        return Array.isArray(data) ? data : null;
      } catch (err) {
        console.warn('deck-stage: #speaker-notes is not valid JSON', err);
        return null;
      }
    }

    _label(slide, i) {
      const explicit = slide.getAttribute('data-label');
      if (explicit) {
        return explicit.trim();
      }
      const heading = slide.querySelector('h1, h2, h3');
      const text = heading ? heading.textContent.trim().replace(/\s+/g, ' ') : '';
      return text ? text.slice(0, 60) : 'Slide ' + (i + 1);
    }

    _notes(slide) {
      if (!slide) {
        return '';
      }
      const attr = slide.getAttribute('data-speaker-notes');
      return attr !== null ? attr : slide._deckJsonNotes || '';
    }

    _buildRail() {
      const frag = document.createDocumentFragment();
      this._slides.forEach((slide, i) => {
        const cs = getComputedStyle(slide);
        const li = document.createElement('li');
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'thumb';
        btn.dataset.index = String(i);

        const card = document.createElement('span');
        card.className = 'card';
        card.style.background = cs.backgroundColor;
        card.style.color = cs.color;
        card.textContent = String(i + 1);

        const label = document.createElement('span');
        label.className = 'label';
        label.textContent = this._label(slide, i);

        btn.title = label.textContent;
        btn.append(card, label);
        li.append(btn);
        frag.append(li);
      });
      this._railList.replaceChildren(frag);
    }

    // Navigation ------------------------------------------------------------

    _clamp(n) {
      const last = Math.max(0, this._slides.length - 1);
      const i = Math.trunc(Number(n));
      return Number.isFinite(i) ? Math.min(Math.max(i, 0), last) : 0;
    }

    _go(n, reason) {
      if (!this._started || !this._slides.length) {
        return;
      }
      const target = this._clamp(n);
      if (target === this._index) {
        return;
      }
      const previous = this._index;
      this._index = target;
      this._render(previous);
      this._announce(previous, reason);
    }

    _render(previous) {
      this._slides.forEach((slide, i) => {
        const active = i === this._index;
        slide.toggleAttribute('data-deck-active', active);
        slide.inert = !active;
        if (active) {
          slide.removeAttribute('aria-hidden');
        } else {
          slide.setAttribute('aria-hidden', 'true');
        }
      });

      const total = this._slides.length;
      this._count.textContent = total ? `${this._index + 1} / ${total}` : '0 / 0';

      this._railList.querySelectorAll('.thumb').forEach((btn) => {
        const on = Number(btn.dataset.index) === this._index;
        btn.setAttribute('aria-current', on ? 'true' : 'false');
        if (on && previous !== this._index && this._rail.offsetParent !== null) {
          btn.scrollIntoView({ block: 'nearest' });
        }
      });

      if (total) {
        const hash = '#' + (this._index + 1);
        if (location.hash !== hash) {
          try {
            history.replaceState(history.state, '', hash);
          } catch (_) {
            location.hash = hash;
          }
        }
        store.set(this._index);
      }

      this._updateNotesWindow();
    }

    _announce(previous, reason) {
      const slide = this._slides[this._index] || null;
      this.dispatchEvent(new CustomEvent('slidechange', {
        bubbles: true,
        composed: true,
        detail: {
          index: this._index,
          previousIndex: previous,
          total: this._slides.length,
          slide,
          reason,
        },
      }));
      if (window.parent && window.parent !== window) {
        try {
          window.parent.postMessage({ slideIndexChanged: this._index }, '*');
        } catch (_) {
          /* cross-origin parent without a listener; nothing to do */
        }
      }
    }

    _hashIndex() {
      const m = /^#(\d+)$/.exec(location.hash);
      if (!m) {
        return null;
      }
      const n = parseInt(m[1], 10) - 1;
      return n >= 0 && n < this._slides.length ? n : null;
    }

    _onHash() {
      const n = this._hashIndex();
      if (n !== null) {
        this._go(n, 'hash');
      }
    }

    _onKey(e) {
      if (!this._started || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) {
        return;
      }
      if (isEditable(e.target) || isEditable(document.activeElement)) {
        return;
      }
      // With several decks on one page, only the first one answers keys.
      if (document.querySelector(TAG) !== this) {
        return;
      }

      const last = this._slides.length - 1;
      let handled = true;
      switch (e.key) {
        case 'ArrowRight':
        case 'ArrowDown':
        case 'PageDown':
          this._go(this._index + 1, 'keyboard');
          break;
        case 'ArrowLeft':
        case 'ArrowUp':
        case 'PageUp':
          this._go(this._index - 1, 'keyboard');
          break;
        case ' ':
        case 'Spacebar':
          this._go(this._index + (e.shiftKey ? -1 : 1), 'keyboard');
          break;
        case 'Home':
          this._go(0, 'keyboard');
          break;
        case 'End':
          this._go(last, 'keyboard');
          break;
        case 'n':
        case 'N':
          this.openNotes();
          break;
        default:
          handled = this._onDigit(e.key);
      }

      if (handled) {
        e.preventDefault();
        this._kickIdle();
      }
    }

    // Digits typed in quick succession form one slide number ("1", "2" -> 12).
    _onDigit(key) {
      if (!/^[0-9]$/.test(key)) {
        return false;
      }
      clearTimeout(this._digitTimer);
      this._digits += key;
      const n = parseInt(this._digits, 10);
      if (n >= 1 && n <= this._slides.length) {
        this._go(n - 1, 'keyboard');
      } else if (this._digits.length > 1) {
        this._digits = key;
        const single = parseInt(key, 10);
        if (single >= 1 && single <= this._slides.length) {
          this._go(single - 1, 'keyboard');
        }
      }
      this._digitTimer = setTimeout(() => {
        this._digits = '';
      }, DIGIT_WINDOW_MS);
      return true;
    }

    _onPointer() {
      this._kickIdle();
    }

    _kickIdle() {
      this._overlay.classList.remove('idle');
      clearTimeout(this._idleTimer);
      this._idleTimer = setTimeout(() => this._overlay.classList.add('idle'), OVERLAY_IDLE_MS);
    }

    // Layout ----------------------------------------------------------------

    _layout() {
      if (!this.isConnected) {
        return;
      }
      if (this.hasAttribute('noscale')) {
        this._viewport.style.left = '0px';
        this._canvas.style.transform = 'none';
        return;
      }
      const railW = this._rail.offsetParent !== null ? this._rail.offsetWidth : 0;
      this._viewport.style.left = railW + 'px';
      const aw = this._viewport.clientWidth;
      const ah = this._viewport.clientHeight;
      if (!aw || !ah) {
        return;
      }
      const scale = Math.min(aw / this._w, ah / this._h);
      const x = (aw - this._w * scale) / 2;
      const y = (ah - this._h * scale) / 2;
      this._canvas.style.transform = `translate(${x}px, ${y}px) scale(${scale})`;
    }

    // Print -----------------------------------------------------------------

    _onBeforePrint() {
      this._slides.forEach((s) => s.setAttribute('data-deck-active', ''));
    }

    _onAfterPrint() {
      this._render(this._index);
    }

    // Speaker notes window ----------------------------------------------------

    openNotes() {
      if (this._notesWin && !this._notesWin.closed) {
        this._notesWin.focus();
        this._updateNotesWindow();
        return;
      }
      const win = window.open('', 'deck-stage-notes', 'width=560,height=440');
      if (!win) {
        console.warn('deck-stage: the speaker-notes window was blocked by the browser');
        return;
      }
      this._notesWin = win;
      this._notesStart = Date.now();
      const doc = win.document;
      doc.open();
      doc.write('<!DOCTYPE html><html><head><meta charset="utf-8"><title>Speaker notes</title></head><body></body></html>');
      doc.close();

      const style = doc.createElement('style');
      style.textContent = `
        body { margin: 0; padding: 20px 24px; background: #141417; color: #ececf1;
               font: 16px/1.5 system-ui, -apple-system, "Segoe UI", sans-serif; }
        header { display: flex; justify-content: space-between; align-items: baseline; gap: 12px;
                 color: #9a9aa6; font-size: 13px; font-variant-numeric: tabular-nums; }
        h1 { font-size: 20px; margin: 6px 0 14px; color: #fff; }
        #notes { white-space: pre-wrap; font-size: 20px; line-height: 1.55; }
        #notes.empty { color: #6d6d78; font-style: italic; }
        footer { margin-top: 18px; padding-top: 12px; border-top: 1px solid #2c2c33;
                 display: flex; gap: 8px; align-items: center; color: #9a9aa6; font-size: 13px; }
        button { font: inherit; padding: 4px 12px; border-radius: 6px; border: 1px solid #3a3a43;
                 background: #202026; color: #ececf1; cursor: pointer; }
        #next { margin-left: auto; }`;
      doc.head.append(style);
      doc.body.innerHTML = `
        <header><span id="pos"></span><span id="clock">00:00</span></header>
        <h1 id="title"></h1>
        <div id="notes"></div>
        <footer><button id="b-prev" type="button">Prev</button><button id="b-next" type="button">Next</button>
          <span id="next"></span></footer>`;
      doc.getElementById('b-prev').addEventListener('click', () => this._go(this._index - 1, 'notes'));
      doc.getElementById('b-next').addEventListener('click', () => this._go(this._index + 1, 'notes'));
      doc.addEventListener('keydown', (e) => {
        const forward = ['ArrowRight', 'ArrowDown', 'PageDown', ' '];
        const back = ['ArrowLeft', 'ArrowUp', 'PageUp'];
        if (forward.includes(e.key)) {
          this._go(this._index + (e.key === ' ' && e.shiftKey ? -1 : 1), 'notes');
        } else if (back.includes(e.key)) {
          this._go(this._index - 1, 'notes');
        } else if (e.key === 'Home') {
          this._go(0, 'notes');
        } else if (e.key === 'End') {
          this._go(this._slides.length - 1, 'notes');
        } else {
          return;
        }
        e.preventDefault();
      });

      clearInterval(this._notesTick);
      this._notesTick = setInterval(() => {
        if (!this._notesWin || this._notesWin.closed) {
          clearInterval(this._notesTick);
          return;
        }
        const s = Math.floor((Date.now() - this._notesStart) / 1000);
        const clock = this._notesWin.document.getElementById('clock');
        if (clock) {
          clock.textContent = pad2(Math.floor(s / 60)) + ':' + pad2(s % 60);
        }
      }, 1000);

      this._updateNotesWindow();
    }

    _updateNotesWindow() {
      const win = this._notesWin;
      if (!win || win.closed) {
        return;
      }
      const doc = win.document;
      const slide = this._slides[this._index];
      const nextSlide = this._slides[this._index + 1];
      const notes = this._notes(slide);
      const set = (id, text) => {
        const el = doc.getElementById(id);
        if (el) {
          el.textContent = text;
        }
        return el;
      };
      set('pos', `Slide ${this._index + 1} of ${this._slides.length}`);
      set('title', slide ? this._label(slide, this._index) : '');
      const notesEl = set('notes', notes || 'No notes for this slide.');
      if (notesEl) {
        notesEl.classList.toggle('empty', !notes);
      }
      set('next', nextSlide ? 'Next: ' + this._label(nextSlide, this._index + 1) : 'End of deck');
      doc.title = `Notes ${this._index + 1}/${this._slides.length}`;
    }
  }

  customElements.define(TAG, DeckStage);
})();
