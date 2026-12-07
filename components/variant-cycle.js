/*! variant-cycle.js — MIT License. Part of the claude-design skill (original code).
 *
 * Keyboard variant cycling for design explorations. Each axis (font set, palette,
 * imagery treatment, density, ...) is a list of options mapped to a key; pressing the
 * key writes the next option to <html data-<axis>="<value>"> so plain CSS can restyle
 * the page. A "pages" axis steps through sibling files (layout directions). Choices
 * persist in localStorage, so every file of an exploration shows the same combination,
 * and URL parameters (?font=x&theme=y) override them for headless renders.
 *
 *   <script src="variant-cycle.js"></script>
 *   <script>
 *     VariantCycle.init({
 *       storageKey: 'landing',
 *       axes: [
 *         { key: 'f', name: 'font',  label: 'Font',    options: [['grotesk', 'Grotesk'], ['serif', 'Serif + sans']] },
 *         { key: 'c', name: 'theme', label: 'Palette', options: [['ink', 'Ink + yellow'], ['slate', 'Slate + red']] }
 *       ],
 *       pages: { key: 'm', label: 'Layout', list: [['a-split.html', 'A Split'], ['b-tiles.html', 'B Tiles']] }
 *     });
 *   </script>
 *
 * Shift+key steps backwards, ? shows the key legend, keys are ignored while typing.
 * The first option of each axis is the default; put the chosen one first when freezing.
 */
(function () {
  'use strict';

  var STYLE =
    '.vc-hud{position:fixed;left:50%;bottom:24px;z-index:2147483000;transform:translate(-50%,12px);opacity:0;pointer-events:none;' +
    'display:flex;flex-wrap:wrap;justify-content:center;gap:6px 14px;max-width:calc(100vw - 24px);padding:10px 16px;border-radius:999px;' +
    'font:600 13px/1.2 system-ui,sans-serif;color:#fff;background:rgba(18,20,26,.86);backdrop-filter:blur(12px);' +
    'box-shadow:0 10px 30px rgba(0,0,0,.45),inset 0 1px 0 rgba(255,255,255,.1);transition:opacity .25s,transform .35s cubic-bezier(.16,1,.3,1)}' +
    '.vc-hud.on{opacity:1;transform:translate(-50%,0)}.vc-hud.legend{border-radius:16px;pointer-events:auto}' +
    '.vc-hud span{white-space:nowrap}.vc-hud kbd{font:600 11px ui-monospace,monospace;padding:2px 6px;border-radius:6px;background:rgba(255,255,255,.16);margin-right:6px}' +
    '.vc-hud .cur{color:#fff}.vc-hud .dim{color:rgba(255,255,255,.6)}' +
    '@media (prefers-reduced-motion:reduce){.vc-hud{transition:none}}';

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  function init(cfg) {
    var root = document.documentElement;
    var key = 'variant-cycle:' + (cfg.storageKey || location.pathname.replace(/[^/]*$/, ''));
    var saved = {};
    try { saved = JSON.parse(localStorage.getItem(key) || '{}'); } catch (e) { saved = {}; }
    var q = new URLSearchParams(location.search);
    var axes = (cfg.axes || []).map(function (a) {
      var opts = a.options.map(function (o) { return Array.isArray(o) ? o : [o, o]; });
      var want = q.get(a.name) || saved[a.name];
      var i = Math.max(0, opts.findIndex(function (o) { return o[0] === want; }));
      return { key: a.key.toLowerCase(), name: a.name, label: a.label || a.name, opts: opts, i: i };
    });
    var pages = cfg.pages && cfg.pages.list ? {
      key: (cfg.pages.key || 'm').toLowerCase(), label: cfg.pages.label || 'Layout',
      list: cfg.pages.list.map(function (p) { return Array.isArray(p) ? p : [p, p]; })
    } : null;
    var hud, timer;

    function apply() {
      var store = {};
      axes.forEach(function (a) { root.setAttribute('data-' + a.name, a.opts[a.i][0]); store[a.name] = a.opts[a.i][0]; });
      try { localStorage.setItem(key, JSON.stringify(store)); } catch (e) { /* private mode: still works for this page */ }
      root.dispatchEvent(new CustomEvent('variantchange', { detail: store }));
    }

    function pageIndex() {
      if (!pages) { return -1; }
      var file = decodeURIComponent(location.pathname.split('/').pop());
      return pages.list.findIndex(function (p) { return p[0] === file; });
    }

    function ensureHud() {
      if (hud) { return hud; }
      var st = document.createElement('style'); st.textContent = STYLE; document.head.appendChild(st);
      hud = document.createElement('div'); hud.className = 'vc-hud'; hud.setAttribute('role', 'status');
      document.body.appendChild(hud);
      return hud;
    }

    function show(html, legend) {
      var h = ensureHud();
      h.innerHTML = html; h.classList.toggle('legend', !!legend); h.classList.add('on');
      clearTimeout(timer);
      if (!legend) { timer = setTimeout(function () { h.classList.remove('on'); }, 1700); }
    }

    function summary(changed) {
      var parts = axes.map(function (a) {
        return '<span class="' + (a === changed ? 'cur' : 'dim') + '"><kbd>' + a.key.toUpperCase() + '</kbd>' +
          (a === changed ? (a.i + 1) + '/' + a.opts.length + '&ensp;' : '') + esc(a.opts[a.i][1]) + '</span>';
      });
      var pi = pageIndex();
      if (pages && pi >= 0) {
        parts.push('<span class="' + (changed === 'page' ? 'cur' : 'dim') + '"><kbd>' + pages.key.toUpperCase() + '</kbd>' +
          (pi + 1) + '/' + pages.list.length + '&ensp;' + esc(pages.list[pi][1]) + '</span>');
      }
      return parts.join('');
    }

    function legend() {
      var rows = axes.map(function (a) { return '<span><kbd>' + a.key.toUpperCase() + '</kbd>' + esc(a.label) + '</span>'; });
      if (pages) { rows.push('<span><kbd>' + pages.key.toUpperCase() + '</kbd>' + esc(pages.label) + '</span>'); }
      rows.push('<span class="dim"><kbd>Shift</kbd>backwards</span><span class="dim"><kbd>?</kbd>close</span>');
      return rows.join('');
    }

    apply();

    document.addEventListener('keydown', function (e) {
      if (e.ctrlKey || e.metaKey || e.altKey) { return; }
      var el = document.activeElement;
      if (el && (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el.isContentEditable)) { return; }
      if (e.key === '?') {
        if (hud && hud.classList.contains('legend') && hud.classList.contains('on')) { hud.classList.remove('on'); }
        else { show(legend(), true); }
        return;
      }
      var k = e.key.toLowerCase(), step = e.shiftKey ? -1 : 1;
      if (pages && k === pages.key) {
        var pi = pageIndex();
        if (pi < 0) { return; }
        var next = pages.list[(pi + step + pages.list.length) % pages.list.length][0];
        try { sessionStorage.setItem(key + ':arrived', '1'); } catch (err) { /* ignore */ }
        location.href = encodeURIComponent(next) + location.search;
        return;
      }
      var a = axes.find(function (x) { return x.key === k; });
      if (!a) { return; }
      a.i = (a.i + step + a.opts.length) % a.opts.length;
      apply();
      show(summary(a));
    });

    function hello() {
      var arrived = false;
      try { arrived = !!sessionStorage.getItem(key + ':arrived'); sessionStorage.removeItem(key + ':arrived'); } catch (e) { /* ignore */ }
      if (cfg.announce === false && !arrived) { return; }
      show(summary(arrived ? 'page' : null));
    }
    if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', hello); } else { hello(); }

    return {
      get: function (name) { var a = axes.find(function (x) { return x.name === name; }); return a ? a.opts[a.i][0] : null; },
      set: function (name, value) {
        var a = axes.find(function (x) { return x.name === name; });
        if (!a) { return; }
        var i = a.opts.findIndex(function (o) { return o[0] === value; });
        if (i >= 0) { a.i = i; apply(); }
      }
    };
  }

  window.VariantCycle = { init: init };
})();
