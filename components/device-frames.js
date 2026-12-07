/*
 * device-frames.js
 * <ios-frame>, <android-frame>, <macos-window>, <browser-window>
 *
 * Dependency-free custom elements that draw device and window chrome in CSS
 * around whatever you put inside them. Works from file:// and http.
 * Content goes in the default slot and scrolls inside a real scroll container.
 *
 * Original work for the claude-design skill. MIT licence.
 */
(() => {
  'use strict';

  // ---------------------------------------------------------------- helpers

  const posNum = (el, name, fallback) => {
    const v = parseFloat(el.getAttribute(name));
    return Number.isFinite(v) && v > 0 ? v : fallback;
  };

  // Deepest focused element, through open shadow roots.
  const deepActive = () => {
    let a = document.activeElement;
    while (a && a.shadowRoot && a.shadowRoot.activeElement) {
      a = a.shadowRoot.activeElement;
    }
    return a;
  };

  const TEXT_INPUT = /^(text|search|email|url|tel|password|number|)$/;

  // Insert a key press from the on-screen keyboard into the focused field.
  function typeInto(el, key) {
    if (!el) {
      return;
    }

    if (el.isContentEditable) {
      if (key === 'Backspace') {
        document.execCommand('delete');
      } else if (key === 'Enter') {
        document.execCommand('insertParagraph');
      } else {
        document.execCommand('insertText', false, key);
      }
      return;
    }

    const isArea = el.tagName === 'TEXTAREA';
    const isInput = el.tagName === 'INPUT' && TEXT_INPUT.test(el.type || '');
    if (!isArea && !isInput) {
      return;
    }

    if (key === 'Enter' && !isArea) {
      if (el.form && el.form.requestSubmit) {
        el.form.requestSubmit();
      }
      return;
    }

    const text = key === 'Enter' ? '\n' : key;
    let start = null;
    let end = null;
    try {
      start = el.selectionStart;
      end = el.selectionEnd;
    } catch (_) {
      // email/number inputs have no selection API
    }

    if (start === null) {
      el.value = key === 'Backspace' ? el.value.slice(0, -1) : el.value + text;
    } else if (key === 'Backspace') {
      if (start === end && start > 0) {
        el.setRangeText('', start - 1, end, 'end');
      } else {
        el.setRangeText('', start, end, 'end');
      }
    } else {
      el.setRangeText(text, start, end, 'end');
    }

    el.dispatchEvent(new InputEvent('input', { bubbles: true, composed: true, data: text, inputType: 'insertText' }));
  }

  // ---------------------------------------------------------------- icons

  const SVG = {
    iosSignal: '<svg viewBox="0 0 18 12" width="18" height="12" fill="currentColor"><rect x="0" y="7.6" width="3" height="4.4" rx="1"/><rect x="5" y="5.2" width="3" height="6.8" rx="1"/><rect x="10" y="2.6" width="3" height="9.4" rx="1"/><rect x="15" y="0" width="3" height="12" rx="1"/></svg>',
    iosWifi: '<svg viewBox="0 0 16 12" width="16" height="12" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M1.6 4.6a9 9 0 0 1 12.8 0"/><path d="M4.1 7.1a5.5 5.5 0 0 1 7.8 0"/><circle cx="8" cy="10" r="1.3" fill="currentColor" stroke="none"/></svg>',
    andWifi: '<svg viewBox="0 0 16 13" width="16" height="13" fill="currentColor"><path d="M8 12.5 0.4 4.2a11.5 11.5 0 0 1 15.2 0Z"/></svg>',
    andSignal: '<svg viewBox="0 0 14 14" width="14" height="14" fill="currentColor"><path d="M13.5 0.5v13h-13Z"/></svg>',
    shift: '<svg viewBox="0 0 16 16" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><path d="M8 2 14 8.5h-3.5V14h-5V8.5H2Z"/></svg>',
    backspace: '<svg viewBox="0 0 22 16" width="22" height="16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"><path d="M7 2h13v12H7L1.5 8Z"/><path d="m11 5.5 5 5m0-5-5 5"/></svg>',
    back: '<svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M13 8H3m4-4L3 8l4 4"/></svg>',
    forward: '<svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3 8h10M9 4l4 4-4 4"/></svg>',
    reload: '<svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M13 8a5 5 0 1 1-1.6-3.7"/><path d="M13 2.5V5h-2.5"/></svg>',
    lock: '<svg viewBox="0 0 12 14" width="11" height="13" fill="none" stroke="currentColor" stroke-width="1.4"><rect x="1.5" y="6" width="9" height="7" rx="1.5"/><path d="M3.8 6V4.2a2.2 2.2 0 0 1 4.4 0V6"/></svg>',
    close: '<svg viewBox="0 0 10 10" width="9" height="9" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"><path d="m2 2 6 6m0-6-6 6"/></svg>',
    plus: '<svg viewBox="0 0 12 12" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M6 1.5v9M1.5 6h9"/></svg>',
    dots: '<svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor"><circle cx="8" cy="3.5" r="1.4"/><circle cx="8" cy="8" r="1.4"/><circle cx="8" cy="12.5" r="1.4"/></svg>',
  };

  // ---------------------------------------------------------------- keyboard

  function keyboardHTML(returnLabel) {
    const keys = (s) => [...s].map((k) => `<button class="k" data-key="${k}" tabindex="-1">${k}</button>`).join('');
    return `<div class="kb" part="keyboard">
      <div class="row">${keys('qwertyuiop')}</div>
      <div class="row inset">${keys('asdfghjkl')}</div>
      <div class="row"><button class="k mod side" data-key="Shift" tabindex="-1" aria-label="Shift">${SVG.shift}</button><span class="gap"></span>${keys('zxcvbnm')}<span class="gap"></span><button class="k mod side" data-key="Backspace" tabindex="-1" aria-label="Delete">${SVG.backspace}</button></div>
      <div class="row"><button class="k mod w125 lbl" data-key="123" tabindex="-1">123</button><button class="k space lbl" data-key=" " tabindex="-1">space</button><button class="k mod w2 lbl ret" data-key="Enter" tabindex="-1">${returnLabel}</button></div>
    </div>`;
  }

  // Keys type into the focused field inside the frame. A cancelable
  // `frame-key` event fires first; preventDefault() stops the insert.
  function wireKeyboard(host, root) {
    const kb = root.querySelector('.kb');
    let shift = false;

    kb.addEventListener('pointerdown', (e) => {
      if (e.target.closest('.k')) {
        e.preventDefault();
      }
    });

    kb.addEventListener('click', (e) => {
      const btn = e.target.closest('.k');
      if (!btn) {
        return;
      }

      let key = btn.dataset.key;
      if (key === 'Shift') {
        shift = !shift;
        kb.classList.toggle('shift', shift);
        return;
      }
      if (key === '123') {
        return;
      }
      if (key.length === 1 && shift) {
        key = key.toUpperCase();
        shift = false;
        kb.classList.remove('shift');
      }

      const ev = new CustomEvent('frame-key', { detail: { key }, bubbles: true, composed: true, cancelable: true });
      if (!host.dispatchEvent(ev)) {
        return;
      }

      const target = deepActive();
      if (target && host.contains(target)) {
        typeInto(target, key);
      }
    });
  }

  // ---------------------------------------------------------------- shared css

  const BASE_CSS = `
    :host { display: inline-block; vertical-align: top; position: relative; }
    :host([hidden]) { display: none; }
    * { box-sizing: border-box; }
    .outer { position: relative; width: calc(var(--W) * var(--s) * 1px); height: calc(var(--H) * var(--s) * 1px); }
    .device { position: absolute; left: 0; top: 0; width: calc(var(--W) * 1px); height: calc(var(--H) * 1px);
              transform: scale(var(--s)); transform-origin: 0 0; }
    .content { position: relative; flex: 1 1 auto; min-height: 0; min-width: 0; overflow: auto; overscroll-behavior: contain; }
    button { font: inherit; color: inherit; border: 0; background: none; padding: 0; margin: 0; cursor: default; }
  `;

  const PHONE_CSS = `
    .body { position: absolute; top: 0; bottom: 0; left: var(--btn); right: var(--btn);
            background: var(--frame-bezel); border-radius: var(--outer-r); padding: var(--bezel);
            box-shadow: inset 0 0 0 2px var(--frame-edge), inset 0 0 0 4px var(--frame-bezel), var(--frame-shadow); }
    .hw { position: absolute; width: var(--btn); background: var(--frame-edge); }
    .hw.l { left: 0; border-radius: 2px 0 0 2px; }
    .hw.r { right: 0; border-radius: 0 2px 2px 0; }
    .screen { position: relative; width: 100%; height: 100%; overflow: hidden; border-radius: var(--screen-r);
              background: var(--frame-screen); color: var(--frame-fg); display: flex; flex-direction: column; isolation: isolate; }
    .status { flex: none; position: relative; z-index: 2; color: var(--frame-status-fg, var(--frame-fg)); }
    .content { scrollbar-width: none; }
    .content::-webkit-scrollbar { display: none; }
    :host([fullbleed]) .status { position: absolute; top: 0; left: 0; right: 0; }
    :host([fullbleed]) .navarea { position: absolute; bottom: 0; left: 0; right: 0; }
    :host([fullbleed][keyboard]) .navarea { position: relative; }
    .navarea { flex: none; position: relative; z-index: 2; }
    .bat { position: relative; display: inline-block; }
    .bat i { position: absolute; display: block; background: currentColor; }
    .kb { display: none; flex: none; flex-direction: column; position: relative; z-index: 2;
          background: var(--frame-kb-bg); user-select: none; -webkit-user-select: none; }
    :host([keyboard]) .kb { display: flex; }
    :host([keyboard]) .navarea { background: var(--frame-kb-bg); }
    .kb .row { display: flex; }
    .kb .k { flex: 1 1 0; min-width: 0; display: grid; place-items: center; background: var(--frame-key);
             color: var(--frame-key-fg); }
    .kb .k:active { filter: brightness(0.85); }
    .kb .mod { background: var(--frame-key-mod); }
    .kb.shift .k[data-key] { text-transform: uppercase; }
    .kb.shift .k[data-key="Shift"] { background: var(--frame-key); }
    .kb .lbl { text-transform: none !important; }
    .kb .gap { flex: none; }
    .kb .w125 { flex-grow: 1.25; }
    .kb .w2 { flex-grow: 2; }
    .kb .space { flex-grow: 5; }
  `;

  // ---------------------------------------------------------------- base class

  class FrameBase extends HTMLElement {
    constructor() {
      super();
      this.attachShadow({ mode: 'open' });
      this._built = false;
    }

    connectedCallback() {
      if (!this._built) {
        this.shadowRoot.innerHTML = `<style>${BASE_CSS}${this.constructor.css}</style>${this.template()}`;
        this._built = true;
        this.wire();
      }
      this.update();
    }

    attributeChangedCallback() {
      if (this._built) {
        this.update();
      }
    }

    // Scroll container that holds the slotted content.
    get contentElement() {
      return this.shadowRoot.querySelector('.content');
    }

    $(sel) {
      return this.shadowRoot.querySelector(sel);
    }

    setSize(w, h) {
      const outer = this.$('.outer');
      outer.style.setProperty('--W', w);
      outer.style.setProperty('--H', h);
      outer.style.setProperty('--s', posNum(this, 'scale', 1));
    }

    wire() {}
  }

  // ---------------------------------------------------------------- phones

  class PhoneBase extends FrameBase {
    static get observedAttributes() {
      return ['width', 'height', 'scale', 'time', 'battery', 'keyboard', 'dark', 'fullbleed', 'nav'];
    }

    wire() {
      wireKeyboard(this, this.shadowRoot);
    }

    update() {
      const g = this.constructor.geom;
      const w = posNum(this, 'width', g.w);
      const h = posNum(this, 'height', g.h);
      this.setSize(w + 2 * g.bezel + 2 * g.btn, h + 2 * g.bezel);

      this.$('.time').textContent = this.getAttribute('time') || g.time;
      const level = Math.max(0, Math.min(100, parseFloat(this.getAttribute('battery') ?? '100') || 0));
      this.$('.bat').style.setProperty('--lvl', level / 100);
      this.$('.bat').classList.toggle('low', level <= 20);
    }
  }

  class IOSFrame extends PhoneBase {
    static geom = { w: 390, h: 844, bezel: 14, btn: 4, time: '9:41' };

    static css = PHONE_CSS + `
      :host {
        --frame-bezel: #121214; --frame-edge: #45454b; --frame-screen: #ffffff; --frame-fg: #000000;
        --frame-home: #000000; --frame-island: #000000;
        --frame-shadow: 0 40px 80px -24px rgba(0,0,0,.38), 0 12px 30px -12px rgba(0,0,0,.28);
        --frame-kb-bg: #d2d4da; --frame-key: #ffffff; --frame-key-mod: #aab0bb; --frame-key-fg: #000000;
        --frame-font: -apple-system, "SF Pro Text", "Helvetica Neue", system-ui, sans-serif;
      }
      :host([dark]) {
        --frame-screen: #000000; --frame-fg: #ffffff; --frame-home: #ffffff;
        --frame-kb-bg: #2c2c2e; --frame-key: #6c6c70; --frame-key-mod: #47474b; --frame-key-fg: #ffffff;
      }
      .device { --btn: 4px; --bezel: 14px; --outer-r: 64px; --screen-r: 50px; font-family: var(--frame-font); }
      .hw.l.a { top: 17%; height: 3.6%; } .hw.l.b { top: 24%; height: 7.4%; } .hw.l.c { top: 33%; height: 7.4%; }
      .hw.r { top: 27%; height: 11.5%; }
      .island { position: absolute; z-index: 3; top: 11px; left: 50%; width: 124px; height: 36px; margin-left: -62px;
                border-radius: 18px; background: var(--frame-island); }
      .status { height: 54px; display: grid; grid-template-columns: 1fr 124px 1fr; align-items: center;
                font-weight: 600; font-size: 17px; letter-spacing: -0.3px; }
      .time { justify-self: center; padding: 4px 0 0 12px; font-variant-numeric: tabular-nums; }
      .icons { justify-self: center; display: flex; gap: 6px; align-items: center; padding: 4px 10px 0 0; }
      .bat { width: 26px; height: 12.5px; border-radius: 4px; border: 1.1px solid; }
      .bat::after { content: ""; position: absolute; right: -4px; top: 3.5px; width: 2px; height: 4.5px; border-radius: 0 1.5px 1.5px 0;
                    background: currentColor; opacity: .45; }
      .bat { border-color: color-mix(in srgb, currentColor 40%, transparent); }
      .bat i { left: 1.5px; top: 1.5px; bottom: 1.5px; width: calc((100% - 3px) * var(--lvl)); border-radius: 2px; }
      .bat.low i { background: #ff3b30; }
      .navarea { height: 34px; }
      .navarea::after { content: ""; position: absolute; left: 50%; bottom: 8px; width: 134px; height: 5px; margin-left: -67px;
                        border-radius: 3px; background: var(--frame-home); }
      .kb { padding: 8px 3px 2px; gap: 11px; }
      .kb .row { gap: 6px; }
      .kb .row.inset { padding: 0 19px; }
      .kb .k { height: 42px; border-radius: 5px; font-size: 22px; box-shadow: 0 1px 0 rgba(0,0,0,.3); }
      .kb .side { flex: 0 0 42px; }
      .kb .gap { width: 8px; }
      .kb .lbl { font-size: 16px; }
    `;

    template() {
      return `<div class="outer"><div class="device" part="device">
        <i class="hw l a"></i><i class="hw l b"></i><i class="hw l c"></i><i class="hw r"></i>
        <div class="body" part="bezel"><div class="screen" part="screen">
          <div class="island"></div>
          <div class="status" part="status-bar"><span class="time"></span>
            <span></span>
            <span class="icons">${SVG.iosSignal}${SVG.iosWifi}<span class="bat"><i></i></span></span></div>
          <div class="content" part="content"><slot></slot></div>
          ${keyboardHTML('return')}
          <div class="navarea" part="home-indicator"></div>
        </div></div>
      </div></div>`;
    }
  }

  class AndroidFrame extends PhoneBase {
    static geom = { w: 412, h: 915, bezel: 10, btn: 3, time: '10:24' };

    static css = PHONE_CSS + `
      :host {
        --frame-bezel: #1b1c1f; --frame-edge: #5a5c62; --frame-screen: #fdfcff; --frame-fg: #1b1b1f;
        --frame-home: #1b1b1f; --frame-accent: #3a5ba9;
        --frame-shadow: 0 40px 80px -24px rgba(0,0,0,.38), 0 12px 30px -12px rgba(0,0,0,.28);
        --frame-kb-bg: #eceff6; --frame-key: #ffffff; --frame-key-mod: #d5dbe6; --frame-key-fg: #1b1b1f;
        --frame-font: Roboto, "Google Sans", system-ui, sans-serif;
      }
      :host([dark]) {
        --frame-screen: #121316; --frame-fg: #e3e2e6; --frame-home: #e3e2e6; --frame-accent: #afc6ff;
        --frame-kb-bg: #1e1f23; --frame-key: #3a3b40; --frame-key-mod: #2a2b30; --frame-key-fg: #e3e2e6;
      }
      .device { --btn: 3px; --bezel: 10px; --outer-r: 46px; --screen-r: 36px; font-family: var(--frame-font); }
      .hw.r.a { top: 20%; height: 7%; } .hw.r.b { top: 31%; height: 13%; }
      .punch { position: absolute; z-index: 3; top: 13px; left: 50%; width: 24px; height: 24px; margin-left: -12px;
               border-radius: 50%; background: #050506; box-shadow: inset 0 0 0 3px #15161a; }
      .status { height: 48px; display: flex; align-items: center; justify-content: space-between; padding: 0 24px 0 26px;
                font-size: 14.5px; font-weight: 500; letter-spacing: .1px; }
      .icons { display: flex; align-items: center; gap: 7px; }
      .bat { width: 8.5px; height: 14px; border-radius: 2px; border: 0; background: color-mix(in srgb, currentColor 35%, transparent); }
      .bat::after { content: ""; position: absolute; top: -2px; left: 2.25px; width: 4px; height: 2px; border-radius: 1px 1px 0 0;
                    background: currentColor; }
      .bat i { left: 0; right: 0; bottom: 0; height: calc(100% * var(--lvl)); border-radius: 0 0 2px 2px; }
      .bat.low i { background: #e5484d; }
      .navarea { height: 26px; }
      .navarea::after { content: ""; position: absolute; left: 50%; bottom: 10px; width: 108px; height: 4px; margin-left: -54px;
                        border-radius: 2px; background: var(--frame-home); opacity: .85; }
      .navbtns { display: none; height: 100%; align-items: center; justify-content: space-around; padding: 0 64px; color: var(--frame-home); }
      :host([nav="buttons"]) .navarea { height: 48px; }
      :host([nav="buttons"]) .navarea::after { display: none; }
      :host([nav="buttons"]) .navbtns { display: flex; }
      .navbtns i { display: block; width: 16px; height: 16px; border: 2px solid currentColor; opacity: .85; }
      .navbtns .back { width: 0; height: 0; border: 0; border-top: 8px solid transparent; border-bottom: 8px solid transparent;
                       border-right: 13px solid currentColor; }
      .navbtns .home { border-radius: 50%; }
      .navbtns .rec { border-radius: 3px; }
      .kb { padding: 10px 6px 6px; gap: 9px; }
      .kb .row { gap: 6px; }
      .kb .row.inset { padding: 0 20px; }
      .kb .k { height: 46px; border-radius: 8px; font-size: 21px; }
      .kb .side { flex: 0 0 48px; }
      .kb .gap { width: 4px; }
      .kb .lbl { font-size: 15px; }
      .kb .ret { background: var(--frame-accent); color: var(--frame-screen); border-radius: 23px; }
    `;

    template() {
      return `<div class="outer"><div class="device" part="device">
        <i class="hw r a"></i><i class="hw r b"></i>
        <div class="body" part="bezel"><div class="screen" part="screen">
          <div class="punch"></div>
          <div class="status" part="status-bar"><span class="time"></span>
            <span class="icons">${SVG.andWifi}${SVG.andSignal}<span class="bat"><i></i></span></span></div>
          <div class="content" part="content"><slot></slot></div>
          ${keyboardHTML('go')}
          <div class="navarea" part="nav-bar"><div class="navbtns"><i class="back"></i><i class="home"></i><i class="rec"></i></div></div>
        </div></div>
      </div></div>`;
    }
  }

  // ---------------------------------------------------------------- windows

  const WINDOW_CSS = `
    .win { position: absolute; inset: 0; display: flex; overflow: hidden; border-radius: 11px;
           background: var(--window-bg); color: var(--window-fg); font-family: var(--window-font);
           box-shadow: 0 0 0 .5px var(--window-outline), 0 24px 70px -12px rgba(0,0,0,.42), 0 8px 20px -8px rgba(0,0,0,.2); }
    .lights { position: absolute; z-index: 3; left: 14px; display: flex; gap: 8px; }
    .lights i { display: block; width: 12px; height: 12px; border-radius: 50%;
                box-shadow: inset 0 0 0 .5px rgba(0,0,0,.18); }
    .lights i:nth-child(1) { background: var(--window-close, #ff5f57); }
    .lights i:nth-child(2) { background: var(--window-minimize, #febc2e); }
    .lights i:nth-child(3) { background: var(--window-zoom, #28c840); }
    .grip { display: none; position: absolute; z-index: 4; right: 0; bottom: 0; width: 18px; height: 18px; cursor: nwse-resize;
            touch-action: none; }
    .grip::after { content: ""; position: absolute; right: 4px; bottom: 4px; width: 8px; height: 8px;
                   border-right: 1.5px solid var(--window-outline); border-bottom: 1.5px solid var(--window-outline); opacity: .7; }
    :host([resizable]) .grip { display: block; }
    .content { scrollbar-width: thin; }
  `;

  class WindowBase extends FrameBase {
    wire() {
      const grip = this.$('.grip');
      let start = null;

      grip.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        grip.setPointerCapture(e.pointerId);
        start = { x: e.clientX, y: e.clientY, w: this._w, h: this._h, s: posNum(this, 'scale', 1) };
      });

      grip.addEventListener('pointermove', (e) => {
        if (!start) {
          return;
        }
        const w = Math.max(this.constructor.min.w, Math.round(start.w + (e.clientX - start.x) / start.s));
        const h = Math.max(this.constructor.min.h, Math.round(start.h + (e.clientY - start.y) / start.s));
        this.setAttribute('width', w);
        this.setAttribute('height', h);
      });

      const end = () => {
        if (!start) {
          return;
        }
        start = null;
        this.dispatchEvent(new CustomEvent('window-resize', {
          detail: { width: this._w, height: this._h }, bubbles: true, composed: true,
        }));
      };
      grip.addEventListener('pointerup', end);
      grip.addEventListener('pointercancel', end);
    }

    update() {
      const d = this.constructor.defaults;
      this._w = posNum(this, 'width', d.w);
      this._h = posNum(this, 'height', d.h);
      this.setSize(this._w, this._h);
    }
  }

  class MacOSWindow extends WindowBase {
    static defaults = { w: 900, h: 600 };
    static min = { w: 240, h: 140 };

    static get observedAttributes() {
      return ['width', 'height', 'scale', 'title', 'window-title', 'dark', 'sidebar-width', 'resizable'];
    }

    static css = WINDOW_CSS + `
      :host {
        --window-bg: #ffffff; --window-fg: #1d1d1f; --window-titlebar: #f3f2f2; --window-border: rgba(0,0,0,.1);
        --window-outline: rgba(0,0,0,.28); --window-sidebar: #e9e8eb; --window-title-fg: #3b3b3d;
        --window-font: -apple-system, "SF Pro Text", "Helvetica Neue", system-ui, sans-serif;
      }
      :host([dark]) {
        --window-bg: #1e1e1e; --window-fg: #e8e8ea; --window-titlebar: #2b2a2c; --window-border: rgba(0,0,0,.55);
        --window-outline: rgba(255,255,255,.16); --window-sidebar: #262528; --window-title-fg: #d4d4d6;
      }
      .lights { top: 13px; }
      .sidebar { display: none; flex: 0 0 calc(var(--sbw, 200) * 1px); overflow: auto; padding-top: 44px;
                 background: var(--window-sidebar); border-right: .5px solid var(--window-border); scrollbar-width: none; }
      .win.has-sidebar .sidebar { display: block; }
      .main { flex: 1 1 auto; min-width: 0; display: flex; flex-direction: column; }
      .titlebar { flex: none; height: 38px; position: relative; display: flex; align-items: center; justify-content: center;
                  padding: 0 12px 0 80px; gap: 8px; background: var(--window-titlebar); border-bottom: .5px solid var(--window-border);
                  user-select: none; -webkit-user-select: none; }
      .win.has-sidebar .titlebar { padding-left: 12px; }
      .title { flex: 1; text-align: center; font-size: 13px; font-weight: 600; color: var(--window-title-fg);
               white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .toolbar { display: flex; align-items: center; gap: 8px; }
    `;

    template() {
      return `<div class="outer"><div class="device" part="device"><div class="win" part="window">
        <div class="lights" part="traffic-lights"><i></i><i></i><i></i></div>
        <aside class="sidebar" part="sidebar"><slot name="sidebar"></slot></aside>
        <div class="main">
          <div class="titlebar" part="titlebar"><span class="title"></span><span class="toolbar"><slot name="toolbar"></slot></span></div>
          <div class="content" part="content"><slot></slot></div>
        </div>
        <div class="grip" part="resize-handle"></div>
      </div></div></div>`;
    }

    wire() {
      super.wire();
      const slot = this.$('slot[name="sidebar"]');
      const sync = () => this.$('.win').classList.toggle('has-sidebar', slot.assignedNodes().length > 0);
      slot.addEventListener('slotchange', sync);
      sync();
    }

    update() {
      super.update();
      this.$('.title').textContent = this.getAttribute('window-title') ?? this.getAttribute('title') ?? '';
      this.$('.outer').style.setProperty('--sbw', posNum(this, 'sidebar-width', 200));
    }
  }

  class BrowserWindow extends WindowBase {
    static defaults = { w: 1200, h: 760 };
    static min = { w: 360, h: 200 };

    static get observedAttributes() {
      return ['width', 'height', 'scale', 'url', 'tab-title', 'tabs', 'favicon', 'dark', 'resizable'];
    }

    static css = WINDOW_CSS + `
      :host {
        --browser-tabstrip: #dfe3e8; --browser-toolbar: #ffffff; --browser-url: #eef1f4; --browser-fg: #1f1f1f;
        --browser-dim: #5f6368; --browser-border: #dadce0; --browser-hover: rgba(0,0,0,.06);
        --window-bg: #ffffff; --window-fg: #1f1f1f; --window-outline: rgba(0,0,0,.28);
        --window-font: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
      }
      :host([dark]) {
        --browser-tabstrip: #1f2023; --browser-toolbar: #35363a; --browser-url: #202124; --browser-fg: #e8eaed;
        --browser-dim: #9aa0a6; --browser-border: #2a2b2e; --browser-hover: rgba(255,255,255,.08);
        --window-bg: #202124; --window-fg: #e8eaed; --window-outline: rgba(255,255,255,.16);
      }
      .win { flex-direction: column; }
      .lights { top: 15px; }
      .tabs { flex: none; height: 42px; display: flex; align-items: flex-end; gap: 1px; padding: 0 10px 0 82px;
              background: var(--browser-tabstrip); user-select: none; -webkit-user-select: none; overflow: hidden; }
      .tab { position: relative; flex: 0 1 230px; min-width: 48px; height: 34px; display: flex; align-items: center; gap: 8px;
             padding: 0 10px 0 12px; border-radius: 10px 10px 0 0; font-size: 12px; color: var(--browser-dim); }
      .tab + .tab:not(.active)::before { content: ""; position: absolute; left: -1px; top: 9px; bottom: 9px; width: 1px; background: var(--browser-border); }
      .tab.active { background: var(--browser-toolbar); color: var(--browser-fg); }
      .tab.active + .tab::before { display: none; }
      .fav { flex: none; width: 16px; height: 16px; border-radius: 4px; background: var(--browser-dim); opacity: .55; object-fit: contain; }
      img.fav { background: none; opacity: 1; }
      .tab .t { flex: 1; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .tab .x { flex: none; display: grid; place-items: center; width: 18px; height: 18px; border-radius: 50%; color: var(--browser-dim); }
      .newtab { flex: none; align-self: center; display: grid; place-items: center; width: 28px; height: 28px; margin: 0 0 2px 4px;
                border-radius: 50%; color: var(--browser-dim); }
      .toolbar { flex: none; height: 42px; display: flex; align-items: center; gap: 2px; padding: 0 8px;
                 background: var(--browser-toolbar); border-bottom: 1px solid var(--browser-border); color: var(--browser-dim); }
      .nb { flex: none; width: 30px; height: 30px; border-radius: 50%; display: grid; place-items: center; }
      .nb:hover, .tab .x:hover, .newtab:hover { background: var(--browser-hover); }
      .url { flex: 1; min-width: 0; height: 32px; margin: 0 6px; padding: 0 14px; display: flex; align-items: center; gap: 9px;
             border-radius: 16px; background: var(--browser-url); font-size: 13.5px; color: var(--browser-dim); }
      .url .lock { flex: none; display: grid; }
      .url .addr { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .url .host { color: var(--browser-fg); }
      .content { background: var(--window-bg); }
    `;

    template() {
      return `<div class="outer"><div class="device" part="device"><div class="win" part="window">
        <div class="lights" part="traffic-lights"><i></i><i></i><i></i></div>
        <div class="tabs" part="tab-strip"></div>
        <div class="toolbar" part="toolbar">
          <span class="nb">${SVG.back}</span><span class="nb">${SVG.forward}</span><span class="nb">${SVG.reload}</span>
          <div class="url" part="address-bar"><span class="lock">${SVG.lock}</span><span class="addr"><span class="host"></span><span class="path"></span></span></div>
          <span class="nb">${SVG.dots}</span>
        </div>
        <div class="content" part="content"><slot></slot></div>
        <div class="grip" part="resize-handle"></div>
      </div></div></div>`;
    }

    update() {
      super.update();

      const raw = (this.getAttribute('url') || 'example.com').trim();
      const secure = !/^http:\/\//i.test(raw);
      const bare = raw.replace(/^[a-z][a-z0-9+.-]*:\/\//i, '');
      const cut = bare.search(/[/?#]/);
      const host = cut < 0 ? bare : bare.slice(0, cut);
      const rest = cut < 0 ? '' : bare.slice(cut);
      this.$('.host').textContent = host;
      this.$('.path').textContent = rest === '/' ? '' : rest;
      this.$('.lock').style.visibility = secure ? 'visible' : 'hidden';

      const title = this.getAttribute('tab-title') || host || 'New Tab';
      const extra = (this.getAttribute('tabs') || '').split(',').map((s) => s.trim()).filter(Boolean);
      const favicon = this.getAttribute('favicon');

      const strip = this.$('.tabs');
      strip.textContent = '';
      [title, ...extra].forEach((label, i) => {
        const tab = document.createElement('div');
        tab.className = i === 0 ? 'tab active' : 'tab';
        tab.setAttribute('part', i === 0 ? 'tab active-tab' : 'tab');

        let fav;
        if (i === 0 && favicon) {
          fav = document.createElement('img');
          fav.src = favicon;
          fav.alt = '';
        } else {
          fav = document.createElement('span');
        }
        fav.className = 'fav';

        const t = document.createElement('span');
        t.className = 't';
        t.textContent = label;

        const x = document.createElement('span');
        x.className = 'x';
        x.innerHTML = SVG.close;

        tab.append(fav, t, x);
        strip.append(tab);
      });

      const plus = document.createElement('span');
      plus.className = 'newtab';
      plus.innerHTML = SVG.plus;
      strip.append(plus);
    }
  }

  const define = (name, cls) => {
    if (!customElements.get(name)) {
      customElements.define(name, cls);
    }
  };
  define('ios-frame', IOSFrame);
  define('android-frame', AndroidFrame);
  define('macos-window', MacOSWindow);
  define('browser-window', BrowserWindow);
})();
