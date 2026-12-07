/*!
 * doc-page.js: a <doc-page> custom element for printable documents.
 * Original open-source implementation. MIT License.
 *
 * On screen the document sits on paper-like sheets over a desk background.
 * In print the element supplies the page box, margins, page breaks and a
 * repeating header and footer, so the page author writes no print CSS.
 *
 * Three layouts, chosen from the content:
 *   flow   one continuous HTML flow; the browser paginates it at print time
 *   pages  direct children with class "page"; each is one fixed, clipped sheet
 *   fit    content-width + content-height without .page children; the whole
 *          content is one fixed design scaled onto a single sheet
 *
 * No dependencies; works from file:// and http.
 */
(() => {
  'use strict';

  if (customElements.get('doc-page')) {
    return;
  }

  const TAG = 'doc-page';
  const DOC_STYLE_ID = 'doc-page-style';
  const SIZES = {
    letter: ['8.5in', '11in'],
    a4: ['210mm', '297mm'],
    legal: ['8.5in', '14in'],
  };
  const DEFAULT_SIZE = 'letter';
  const DEFAULT_FLOW_MARGIN = '0.75in';
  const HEADER_GAP_PX = 8;
  const DESK_PAD_PX = 48;

  const Mode = Object.freeze({ Flow: 'flow', Pages: 'pages', Fit: 'fit' });

  const SHADOW_CSS = `
    :host {
      display: block; color: #1a1a1a;
      print-color-adjust: exact; -webkit-print-color-adjust: exact;
    }
    .probe { position: absolute; visibility: hidden; pointer-events: none; left: 0; top: 0; }
    .desk {
      display: flex; flex-direction: column; align-items: center; gap: 32px;
      padding: 40px 24px; zoom: var(--screen-zoom, 1);
    }
    .sheet {
      position: relative; flex: none; box-sizing: border-box;
      width: var(--sheet-w); background: #fff;
      box-shadow: 0 1px 3px rgb(0 0 0 / .12), 0 10px 30px rgb(0 0 0 / .14);
    }

    .sheet.flow { min-height: var(--sheet-h); }
    .flow table { width: 100%; border-collapse: collapse; border-spacing: 0; table-layout: fixed; }
    .flow td { padding: 0 var(--margin); vertical-align: top; }
    .flow .space-top { height: var(--space-top); }
    .flow .space-bottom { height: var(--space-bottom); }
    .hdr, .ftr { position: absolute; left: var(--margin); right: var(--margin); }
    .hdr { top: var(--hdr-top); }
    .ftr { bottom: var(--ftr-bottom); }
    .hdr.empty, .ftr.empty { display: none; }

    .sheet.fixed {
      height: var(--sheet-h); overflow: hidden; padding: var(--margin);
      display: grid; place-items: center;
    }
    .sheet.fixed ::slotted(.page) {
      position: relative; box-sizing: border-box; margin: 0; overflow: hidden;
      width: 100%; height: 100%; container-type: size;
    }
    .sheet.fixed.scaled ::slotted(.page) {
      width: var(--content-w); height: var(--content-h); zoom: var(--fit);
    }
    .fitbox {
      position: relative; box-sizing: border-box; overflow: hidden; container-type: size;
      width: var(--content-w); height: var(--content-h); zoom: var(--fit);
    }

    @media print {
      .probe { display: none; }
      .desk { display: block; padding: 0; gap: 0; zoom: 1; }
      .sheet { box-shadow: none; margin: 0; }
      .sheet:not(:last-child) { break-after: page; page-break-after: always; }
      .sheet.flow { width: auto; min-height: 0; }
      .hdr, .ftr { position: fixed; }
    }
  `;

  const isWhitespace = (node) => node.nodeType === Node.TEXT_NODE && !node.textContent.trim();

  class DocPage extends HTMLElement {
    static get observedAttributes() {
      return ['size', 'orientation', 'margin', 'width', 'height', 'content-width', 'content-height'];
    }

    constructor() {
      super();
      this._mode = Mode.Flow;
      this._warned = new Set();
      this._raf = 0;

      const root = this.attachShadow({ mode: 'open', slotAssignment: 'manual' });
      root.innerHTML = `<style>${SHADOW_CSS}</style><div class="probe"></div><div class="desk" part="desk"></div>`;
      this._probe = root.querySelector('.probe');
      this._desk = root.querySelector('.desk');

      this._schedule = this._schedule.bind(this);
      this._childObs = new MutationObserver(() => this._build());
      this._resizeObs = new ResizeObserver(this._schedule);
    }

    connectedCallback() {
      this._childObs.observe(this, { childList: true });
      window.addEventListener('resize', this._schedule);
      if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => this._build(), { once: true });
      }
      this._build();
    }

    disconnectedCallback() {
      this._childObs.disconnect();
      this._resizeObs.disconnect();
      window.removeEventListener('resize', this._schedule);
    }

    attributeChangedCallback() {
      if (this.isConnected) {
        this._build();
      }
    }

    get mode() {
      return this._mode;
    }

    // Geometry ----------------------------------------------------------------

    _sheetSize() {
      const w = this.getAttribute('width');
      const h = this.getAttribute('height');
      if (w && h) {
        return { w, h, explicit: true };
      }
      if (w || h) {
        this._warn('size-pair', 'doc-page: width and height must be given together; using size instead');
      }

      const name = (this.getAttribute('size') || DEFAULT_SIZE).trim().toLowerCase();
      let dims = SIZES[name];
      if (!dims) {
        this._warn('size-' + name, `doc-page: unknown size "${name}", using ${DEFAULT_SIZE}`);
        dims = SIZES[DEFAULT_SIZE];
      }
      const landscape = (this.getAttribute('orientation') || '').trim().toLowerCase() === 'landscape';
      const [a, b] = landscape ? [dims[1], dims[0]] : dims;
      return { w: a, h: b, explicit: false, landscape };
    }

    _contentSize() {
      const cw = this.getAttribute('content-width');
      const ch = this.getAttribute('content-height');
      if (cw && ch) {
        return { w: cw, h: ch };
      }
      if (cw || ch) {
        this._warn('content-pair', 'doc-page: content-width and content-height must be given together; ignoring');
      }
      return null;
    }

    _toPx(length, axis) {
      this._probe.style.width = axis === 'w' ? length : '0';
      this._probe.style.height = axis === 'h' ? length : '0';
      const r = this._probe.getBoundingClientRect();
      this._probe.style.width = this._probe.style.height = '0';
      return axis === 'w' ? r.width : r.height;
    }

    _detectMode(content) {
      const hasPages = Array.from(this.children).some((el) => el.classList.contains('page'));
      if (hasPages) {
        return Mode.Pages;
      }
      return content ? Mode.Fit : Mode.Flow;
    }

    // Build -------------------------------------------------------------------

    _build() {
      const sheet = this._sheetSize();
      const content = this._contentSize();
      this._mode = this._detectMode(content);
      this._sheet = sheet;
      this._content = content;

      const defaultMargin = this._mode === Mode.Flow ? DEFAULT_FLOW_MARGIN : '0';
      const margin = (this.getAttribute('margin') || defaultMargin).trim();
      this.style.setProperty('--sheet-w', sheet.w);
      this.style.setProperty('--sheet-h', sheet.h);
      this.style.setProperty('--margin', margin);
      if (content) {
        this.style.setProperty('--content-w', content.w);
        this.style.setProperty('--content-h', content.h);
      }
      this._margin = margin;

      const headers = [];
      const footers = [];
      const pages = [];
      const body = [];
      for (const node of Array.from(this.childNodes)) {
        if (node.nodeType === Node.COMMENT_NODE || isWhitespace(node)) {
          continue;
        }
        const el = node.nodeType === Node.ELEMENT_NODE ? node : null;
        const slot = el ? el.getAttribute('slot') : null;
        if (slot === 'header') {
          headers.push(node);
        } else if (slot === 'footer') {
          footers.push(node);
        } else if (el && el.classList.contains('page')) {
          pages.push(el);
        } else {
          body.push(node);
        }
      }

      this._resizeObs.disconnect();
      this._resizeObs.observe(this);
      this._desk.replaceChildren();

      if (this._mode === Mode.Flow) {
        this._buildFlow(headers, body, footers);
      } else if (this._mode === Mode.Pages) {
        const stray = body.filter((n) => n.nodeType === Node.ELEMENT_NODE && !/^(SCRIPT|STYLE|TEMPLATE)$/.test(n.tagName));
        if (stray.length) {
          this._warn('stray', 'doc-page: in page mode only .page children are shown; other content is ignored');
        }
        if (headers.length || footers.length) {
          this._warn('pages-hf', 'doc-page: header/footer slots apply to flowing documents only');
        }
        this._buildPages(pages);
      } else {
        this._buildFit(body);
      }

      this._writeDocStyle();
      this._schedule();
    }

    _buildFlow(headers, body, footers) {
      const sheet = document.createElement('div');
      sheet.className = 'sheet flow';
      sheet.setAttribute('part', 'sheet');
      // The table's header and footer groups repeat on every printed page,
      // which reserves the top and bottom margin on each sheet. The running
      // header and footer are position: fixed in print, which Chrome
      // repeats on every page, and they sit inside that reserved space.
      sheet.innerHTML = `
        <div class="hdr" part="header"><slot name="header"></slot></div>
        <table role="presentation">
          <thead><tr><td><div class="space-top"></div></td></tr></thead>
          <tfoot><tr><td><div class="space-bottom"></div></td></tr></tfoot>
          <tbody><tr><td class="content"><slot></slot></td></tr></tbody>
        </table>
        <div class="ftr" part="footer"><slot name="footer"></slot></div>`;
      sheet.querySelector('slot[name="header"]').assign(...headers);
      sheet.querySelector('slot:not([name])').assign(...body);
      sheet.querySelector('slot[name="footer"]').assign(...footers);

      this._hdr = sheet.querySelector('.hdr');
      this._ftr = sheet.querySelector('.ftr');
      this._hdr.classList.toggle('empty', !headers.length);
      this._ftr.classList.toggle('empty', !footers.length);
      this._resizeObs.observe(this._hdr);
      this._resizeObs.observe(this._ftr);
      this._desk.append(sheet);
    }

    _buildPages(pages) {
      this._hdr = this._ftr = null;
      for (const page of pages) {
        const sheet = document.createElement('div');
        sheet.className = 'sheet fixed' + (this._content ? ' scaled' : '');
        sheet.setAttribute('part', 'sheet');
        const slot = document.createElement('slot');
        sheet.append(slot);
        this._desk.append(sheet);
        slot.assign(page);
      }
    }

    _buildFit(body) {
      this._hdr = this._ftr = null;
      const sheet = document.createElement('div');
      sheet.className = 'sheet fixed';
      sheet.setAttribute('part', 'sheet');
      const box = document.createElement('div');
      box.className = 'fitbox';
      box.setAttribute('part', 'content');
      const slot = document.createElement('slot');
      box.append(slot);
      sheet.append(box);
      this._desk.append(sheet);
      slot.assign(...body);
    }

    // The document-level part: @page and the print reset cannot live in a
    // shadow root. Inserted first in <head>, so an author @page still wins.
    _writeDocStyle() {
      let style = document.getElementById(DOC_STYLE_ID);
      if (!style) {
        style = document.createElement('style');
        style.id = DOC_STYLE_ID;
        const head = document.head || document.documentElement;
        head.insertBefore(style, head.firstChild);
      }

      // A flowing document pins a paper size only when width/height are
      // explicit (or landscape is asked for); otherwise the printer's paper
      // decides. Fixed sheets always pin their size.
      let size = '';
      if (this._mode !== Mode.Flow || this._sheet.explicit) {
        size = ` size: ${this._sheet.w} ${this._sheet.h};`;
      } else if (this._sheet.landscape) {
        size = ' size: landscape;';
      }

      style.textContent = `
        @page {${size} margin: 0; }
        @media screen {
          html { background: var(--doc-desk, #e6e4df); }
          body { margin: 0; }
        }
        @media print {
          html, body { margin: 0 !important; padding: 0 !important; background: none !important; }
        }
        :where(${TAG}) :where(h1, h2, h3, h4, h5, h6) { break-after: avoid; page-break-after: avoid; }
        :where(${TAG}) :where(figure, pre, tr, img, svg, video, canvas) { break-inside: avoid; page-break-inside: avoid; }
        :where(${TAG}) :where(p, li, dd, blockquote) { orphans: 3; widows: 3; }`;
    }

    // Measurement ---------------------------------------------------------------

    _schedule() {
      cancelAnimationFrame(this._raf);
      this._raf = requestAnimationFrame(() => this._measure());
    }

    _measure() {
      if (!this.isConnected) {
        return;
      }
      const sheetW = this._toPx(this._sheet.w, 'w');
      const sheetH = this._toPx(this._sheet.h, 'h');
      const marginPx = this._toPx(this._margin, 'w');

      // Shrink the desk on narrow windows so a whole sheet stays visible.
      const avail = document.documentElement.clientWidth || window.innerWidth;
      const zoom = sheetW > 0 ? Math.min(1, (avail - DESK_PAD_PX) / sheetW) : 1;
      this.style.setProperty('--screen-zoom', String(Math.max(zoom, 0.2)));

      if (this._mode === Mode.Flow) {
        const hdrH = this._hdr && !this._hdr.classList.contains('empty') ? this._hdr.offsetHeight : 0;
        const ftrH = this._ftr && !this._ftr.classList.contains('empty') ? this._ftr.offsetHeight : 0;
        const top = hdrH ? Math.max(marginPx, hdrH + 2 * HEADER_GAP_PX) : marginPx;
        const bottom = ftrH ? Math.max(marginPx, ftrH + 2 * HEADER_GAP_PX) : marginPx;
        this.style.setProperty('--space-top', top + 'px');
        this.style.setProperty('--space-bottom', bottom + 'px');
        this.style.setProperty('--hdr-top', (top - hdrH) / 2 + 'px');
        this.style.setProperty('--ftr-bottom', (bottom - ftrH) / 2 + 'px');
        return;
      }

      if (this._content) {
        const cw = this._toPx(this._content.w, 'w');
        const ch = this._toPx(this._content.h, 'h');
        const fit = cw > 0 && ch > 0
          ? Math.min((sheetW - 2 * marginPx) / cw, (sheetH - 2 * marginPx) / ch)
          : 1;
        this.style.setProperty('--fit', String(fit > 0 ? fit : 1));
      }
    }

    _warn(key, message) {
      if (this._warned.has(key)) {
        return;
      }
      this._warned.add(key);
      console.warn(message);
    }
  }

  customElements.define(TAG, DocPage);
})();
