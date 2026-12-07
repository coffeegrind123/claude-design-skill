#!/usr/bin/env node
// consistency-sweep.mjs: measure what a set of screens actually renders and list the small things
// that should match but don't. Procedure and how to decide each fix: references/craft/consistency-sweep.md
//
//   node scripts/consistency-sweep.mjs [options] "Screen A.html" "Screen B.html?tab=x" …
//
//   --width N      viewport width in CSS px (default 1440; run again with 390 for phones)
//   --height N     viewport height (default 1000)
//   --limit N      lines per section (default 30)
//   --json         print the raw measurements and findings as JSON
//   --chrome PATH  browser binary (default $CHROME, then google-chrome)
//
// Each file loads in headless Chrome over the DevTools protocol (no packages needed; Node 22+ for
// the built-in WebSocket). Content of hidden tabs counts for type, since computed styles exist
// for it; controls, boxes, corners and art count only when rendered, so pass ?query variants to
// cover other tabs and states. Sections of the report:
//   SAME PART, DIFFERENT STYLE   one role key (parent class + tag.classes) with several styles,
//                                across screens or within one
//   SNAP CANDIDATES              a value used at most 6 times next to one used 3x as often
//   FRACTIONAL SIZES             font sizes that are not whole pixels (em or % maths)
//   CORNERS THAT DON'T NEST      an element near its container's corner whose radius is not the
//                                container's radius minus the inset (minimum 6px)
//   ART AT THE TOP OF CARDS      edge-to-edge vs inset when both occur
//   LABELS ON ART                pill vs plain text over images when both occur
//   DUPLICATE IDS                an id used by more than one element in a page
// Findings are prompts to look, never verdicts: a role may differ on purpose.

import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const argv = process.argv.slice(2);
const opt = { width: 1440, height: 1000, limit: 30, json: false, chrome: process.env.CHROME || 'google-chrome', files: [] };
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (a === '--width') { opt.width = +argv[++i]; continue; }
  if (a === '--height') { opt.height = +argv[++i]; continue; }
  if (a === '--limit') { opt.limit = +argv[++i]; continue; }
  if (a === '--json') { opt.json = true; continue; }
  if (a === '--chrome') { opt.chrome = argv[++i]; continue; }
  opt.files.push(a);
}
if (!opt.files.length) {
  console.error('usage: consistency-sweep.mjs [--width N] [--json] file.html[?query] …');
  process.exit(2);
}
if (typeof WebSocket === 'undefined') {
  console.error('Node 22 or newer is needed (built-in WebSocket).');
  process.exit(2);
}

// ---- runs inside each page: returns plain data, no DOM references ----
const MEASURE = String(function measure() {
  const px = v => parseFloat(v) || 0;
  const cls = el => (typeof el.className === 'string' ? el.className : '').trim().split(/\s+/).filter(Boolean);
  const key = el => {
    const c = cls(el).slice(0, 3).join('.');
    const p = el.parentElement;
    const pc = p ? cls(p)[0] : '';
    return (pc ? '.' + pc + ' ' : '') + el.tagName.toLowerCase() + (c ? '.' + c : '');
  };
  const rendered = el => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  // computed colours arrive as rgb(), rgba(), or oklch(… / a) / color(srgb … / a) for mixed ones
  const alpha = bg => {
    if (bg === 'transparent') { return 0; }
    let m = bg.match(/\/\s*([\d.]+%?)\s*\)$/);
    if (m) { return m[1].endsWith('%') ? parseFloat(m[1]) / 100 : +m[1]; }
    m = bg.match(/^rgba\((?:[^,]+,){3}\s*([\d.]+)\)/);
    return m ? +m[1] : 1;
  };
  const surface = cs => {
    return alpha(cs.backgroundColor) > 0.05 || cs.backgroundImage !== 'none' || px(cs.borderTopWidth) > 0 || cs.boxShadow !== 'none' || (cs.backdropFilter && cs.backdropFilter !== 'none');
  };
  const out = { text: [], controls: [], boxes: [], corners: [], art: [], labels: [], dupIds: [] };
  const seenIds = {};
  document.querySelectorAll('[id]').forEach(el => { seenIds[el.id] = (seenIds[el.id] || 0) + 1; });
  out.dupIds = Object.keys(seenIds).filter(k => seenIds[k] > 1).map(k => ({ id: k, n: seenIds[k] }));
  const all = [...document.querySelectorAll('body *')].filter(el => !/^(SCRIPT|STYLE|OPTION|svg|path)$/i.test(el.tagName));
  const CONTROL = 'button,a.btn,.btn,input:not([type=hidden]):not([type=checkbox]):not([type=radio]),select,textarea,[role=tab],[role=button]';

  for (const el of all) {
    const cs = getComputedStyle(el);
    const own = [...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim().length > 1);
    const bare = /^(B|STRONG|EM|I|SMALL|SPAN|P|DIV|LABEL)$/.test(el.tagName) && !cls(el).length && !(el.parentElement && cls(el.parentElement).length);
    if (own && !bare) {
      out.text.push({ key: key(el), size: px(cs.fontSize), weight: cs.fontWeight, italic: cs.fontStyle === 'italic', caps: cs.textTransform === 'uppercase', sample: el.textContent.trim().slice(0, 40) });
    }
    if (!rendered(el)) { continue; }
    const r = el.getBoundingClientRect();
    const rad = px(cs.borderTopLeftRadius);
    if (el.matches(CONTROL)) {
      out.controls.push({ key: key(el), h: Math.round(r.height), radius: rad >= r.height / 2 - 0.5 ? 'pill' : rad, padX: px(cs.paddingLeft), size: px(cs.fontSize) });
      continue;
    }
    if (rad > 0 && r.width >= 40 && r.height >= 24 && surface(cs)) {
      out.boxes.push({ key: key(el), radius: rad, pad: cs.padding, w: Math.round(r.width), h: Math.round(r.height) });
    }
  }

  // corners: an element whose top-left corner sits within 12px of a rounded ancestor's top-left
  for (const el of all) {
    if (!rendered(el)) { continue; }
    const cs = getComputedStyle(el);
    const r0 = px(cs.borderTopLeftRadius);
    const r = el.getBoundingClientRect();
    if (r0 <= 0 || r0 >= Math.min(r.width, r.height) / 2 - 0.5) { continue; }
    for (let p = el.parentElement, hops = 0; p && hops < 6; p = p.parentElement, hops++) {
      const pcs = getComputedStyle(p);
      const R = px(pcs.borderTopLeftRadius);
      if (R <= 0) { continue; }
      const pr = p.getBoundingClientRect();
      if (R >= Math.min(pr.width, pr.height) / 2 - 0.5) { break; }
      if (Math.abs(pr.width - r.width) < 1 && Math.abs(pr.height - r.height) < 1) { break; }
      const dx = Math.round(r.left - pr.left), dy = Math.round(r.top - pr.top);
      if (dx < 0 || dy < 0 || Math.max(dx, dy) > 12 || (dx === 0 && dy === 0)) { break; }
      const want = Math.max(R - Math.min(dx, dy), 6);
      if (Math.abs(r0 - want) > 3) {
        out.corners.push({ key: key(el), radius: r0, container: key(p), containerRadius: R, inset: Math.min(dx, dy), want });
      }
      break;
    }
  }

  // art at the top of a card: an image wide enough to be the card's header
  for (const img of document.querySelectorAll('img')) {
    if (!rendered(img)) { continue; }
    const ir = img.getBoundingClientRect();
    for (let p = img.parentElement, hops = 0; p && hops < 5; p = p.parentElement, hops++) {
      const pr = p.getBoundingClientRect();
      const R = px(getComputedStyle(p).borderTopLeftRadius);
      if (R < 8 || pr.width - ir.width < 1 && pr.height - ir.height < 1) { continue; }
      if (ir.width < pr.width * 0.6 || ir.top - pr.top > 24) { break; }
      const inset = Math.round(Math.min(ir.left - pr.left, ir.top - pr.top, pr.right - ir.right));
      out.art.push({ key: key(p), mode: inset <= 0 ? 'edge to edge' : 'inset ' + inset + 'px' });
      break;
    }
  }

  // labels on art: text inside a box whose image fills it
  for (const box of document.querySelectorAll('*')) {
    const img = [...box.children].find(c => c.tagName === 'IMG');
    if (!img || !rendered(box)) { continue; }
    const br = box.getBoundingClientRect(), ir = img.getBoundingClientRect();
    if (ir.width < br.width * 0.9 || ir.height < br.height * 0.9) { continue; }
    for (const el of box.querySelectorAll('*')) {
      if (el === img || !rendered(el) || el.closest(CONTROL)) { continue; }
      let placed = el.parentElement === box;
      for (let a = el; a && a !== box && !placed; a = a.parentElement) { placed = getComputedStyle(a).position === 'absolute'; }
      if (!placed) { continue; }
      const own = [...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim().length > 1);
      if (!own) { continue; }
      const cs = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      if (r.height > br.height * 0.6) { continue; }
      const pill = surface(cs) && px(cs.borderTopLeftRadius) > 0;
      out.labels.push({ key: key(el), mode: pill ? 'pill' : 'plain' });
    }
  }
  return out;
});

// ---- headless Chrome over the DevTools protocol ----
async function launch() {
  const dir = mkdtempSync(join(tmpdir(), 'sweep-'));
  const proc = spawn(opt.chrome, ['--headless=new', '--disable-gpu', '--no-sandbox', '--hide-scrollbars', '--remote-debugging-port=0',
    `--user-data-dir=${dir}`, `--window-size=${opt.width},${opt.height}`, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  const url = await new Promise((ok, fail) => {
    let buf = '';
    const t = setTimeout(() => fail(new Error('Chrome did not start: ' + buf.slice(-400))), 20000);
    proc.stderr.on('data', d => {
      buf += d;
      const m = buf.match(/DevTools listening on (ws:\/\/\S+)/);
      if (m) { clearTimeout(t); ok(m[1]); }
    });
    proc.on('error', e => { clearTimeout(t); fail(e); });
  });
  const ws = new WebSocket(url);
  await new Promise((ok, fail) => { ws.onopen = ok; ws.onerror = fail; });
  let id = 0;
  const pending = new Map();
  ws.onmessage = e => {
    const m = JSON.parse(e.data);
    if (!m.id || !pending.has(m.id)) { return; }
    const p = pending.get(m.id);
    pending.delete(m.id);
    if (m.error) { p.fail(new Error(m.error.message)); } else { p.ok(m.result); }
  };
  const send = (method, params = {}, sessionId) => new Promise((ok, fail) => {
    const n = ++id;
    pending.set(n, { ok, fail });
    ws.send(JSON.stringify({ id: n, method, params, ...(sessionId ? { sessionId } : {}) }));
  });
  const close = async () => {
    try { ws.close(); } catch { /* already closed */ }
    const gone = new Promise(r => proc.once('exit', r));
    proc.kill('SIGKILL');
    await gone;
    // Chrome's helpers can still be flushing the profile for a moment after the main process exits
    try { rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 }); } catch { /* left in tmp */ }
  };
  return { send, close };
}

async function measureFile(cdp, arg) {
  const [path, query] = arg.split(/\?(.*)/s);
  const abs = resolve(path);
  if (!existsSync(abs)) { throw new Error('not found: ' + path); }
  const url = pathToFileURL(abs).href + (query ? '?' + query : '');
  const { targetId } = await cdp.send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await cdp.send('Target.attachToTarget', { targetId, flatten: true });
  const s = (m, p) => cdp.send(m, p, sessionId);
  // device metrics, not --window-size: the window flag paints a short viewport on some hosts
  await s('Emulation.setDeviceMetricsOverride', { width: opt.width, height: opt.height, deviceScaleFactor: 1, mobile: opt.width < 700 });
  await s('Page.enable');
  await s('Page.navigate', { url });
  const settle = 'new Promise(r => { const go = () => document.fonts.ready.then(() => setTimeout(r, 600)); document.readyState === "complete" ? go() : addEventListener("load", go); })';
  await s('Runtime.evaluate', { expression: settle, awaitPromise: true });
  const res = await s('Runtime.evaluate', { expression: '(' + MEASURE + ')()', returnByValue: true });
  await cdp.send('Target.closeTarget', { targetId });
  if (res.exceptionDetails) { throw new Error(arg + ': ' + (res.exceptionDetails.exception?.description || res.exceptionDetails.text)); }
  return res.result.value;
}

// ---- analysis ----
const label = arg => basename(arg.split('?')[0], '.html') + (arg.includes('?') ? '?' + arg.split('?')[1] : '');
const textSig = t => `${+t.size.toFixed(2)}px ${t.weight}${t.italic ? ' italic' : ''}${t.caps ? ' caps' : ''}`;
const ctrlSig = c => `h${c.h} r:${c.radius} px${c.padX} ${c.size}px`;
const boxSig = b => `r${b.radius} pad ${b.pad}`;

function byKey(rows, sig) {
  const m = new Map();
  for (const { file, row } of rows) {
    const k = row.key;
    if (!m.has(k)) { m.set(k, new Map()); }
    const v = sig(row);
    const vm = m.get(k);
    if (!vm.has(v)) { vm.set(v, { n: 0, files: new Set() }); }
    vm.get(v).n++;
    vm.get(v).files.add(file);
  }
  return m;
}

function differing(m, kind) {
  const out = [];
  for (const [k, vm] of m) {
    if (vm.size < 2) { continue; }
    const parts = [...vm].sort((a, b) => b[1].n - a[1].n).map(([v, x]) => `${v} ×${x.n} (${[...x.files].join(', ')})`);
    out.push(`${kind.padEnd(7)} ${k}\n          ${parts.join('\n          ')}`);
  }
  return out;
}

function snaps(values, tol, unit, what) {
  const h = new Map();
  for (const v of values) { h.set(v, (h.get(v) || 0) + 1); }
  const out = [];
  for (const [v, n] of h) {
    let best = null;
    for (const [w, m] of h) {
      if (w === v || Math.abs(w - v) > tol || m < 3 * n || n > 6) { continue; }
      if (!best || m > best[1]) { best = [w, m]; }
    }
    if (best) { out.push(`${what}: ${v}${unit} ×${n} next to ${best[0]}${unit} ×${best[1]}`); }
  }
  return out.sort();
}

const rows = { text: [], controls: [], boxes: [], corners: [], art: [], labels: [], dupIds: [] };
const cdp = await launch();
try {
  for (const f of opt.files) {
    const m = await measureFile(cdp, f);
    for (const k of Object.keys(rows)) { for (const row of m[k]) { rows[k].push({ file: label(f), row }); } }
  }
} finally {
  await cdp.close();
}

const find = {
  differing: [
    ...differing(byKey(rows.text, textSig), 'text'),
    ...differing(byKey(rows.controls, ctrlSig), 'control'),
    ...differing(byKey(rows.boxes, boxSig), 'box'),
  ],
  snaps: [
    ...snaps(rows.text.map(r => +r.row.size.toFixed(2)), 2, 'px', 'font size'),
    ...snaps(rows.controls.map(r => r.row.h), 4, 'px', 'control height'),
    ...snaps(rows.boxes.concat(rows.controls).map(r => r.row.radius).filter(r => r !== 'pill'), 3, 'px', 'radius'),
  ],
  fractional: [...new Set(rows.text.filter(r => r.row.size % 1 !== 0).map(r => `${+r.row.size.toFixed(2)}px  ${r.row.key}  (${r.file}) "${r.row.sample}"`))],
  corners: [...new Set(rows.corners.map(r => `${r.row.key} r${r.row.radius} in ${r.row.container} r${r.row.containerRadius}, inset ${r.row.inset}px: want ${r.row.want}  (${r.file})`))],
  art: [],
  labels: [],
  dupIds: [...new Set(rows.dupIds.map(r => `#${r.row.id} ×${r.row.n}  (${r.file})`))],
};
for (const [kind, field] of [['art', 'art'], ['labels', 'labels']]) {
  const modes = new Map();
  for (const { file, row } of rows[field]) {
    const mode = row.mode.startsWith('inset') ? 'inset' : row.mode;
    if (!modes.has(mode)) { modes.set(mode, new Map()); }
    const k = `${row.key} [${row.mode}]`;
    modes.get(mode).set(k, (modes.get(mode).get(k) || new Set()).add(file));
  }
  if (modes.size < 2) { continue; }
  for (const [mode, keys] of [...modes].sort((a, b) => a[1].size - b[1].size)) {
    find[kind].push(`${mode} (${keys.size} kinds): ` + [...keys].map(([k, fs]) => `${k} in ${[...fs].join(', ')}`).join('; '));
  }
}

if (opt.json) {
  console.log(JSON.stringify({ options: opt, rows, findings: find }, null, 2));
  process.exit(0);
}

const section = (title, list, note) => {
  console.log(`\n## ${title} (${list.length})${note ? '  ' + note : ''}`);
  for (const l of list.slice(0, opt.limit)) { console.log('  ' + l); }
  if (list.length > opt.limit) { console.log(`  … ${list.length - opt.limit} more (--limit or --json)`); }
};
console.log(`consistency sweep at ${opt.width}x${opt.height}: ${opt.files.map(label).join(', ')}`);
console.log(`measured ${rows.text.length} text runs, ${rows.controls.length} controls, ${rows.boxes.length} boxes`);
section('SAME PART, DIFFERENT STYLE', find.differing, 'states and variants may differ on purpose');
section('SNAP CANDIDATES', find.snaps, 'used at most 6 times next to a value used 3x as often');
section('FRACTIONAL SIZES', find.fractional, 'em / % maths: set a whole-pixel size');
section('CORNERS THAT DON\'T NEST', find.corners, 'inner radius = outer minus inset, min 6');
section('ART AT THE TOP OF CARDS', find.art, 'edge to edge and inset both used');
section('LABELS ON ART', find.labels, 'pill and plain both used');
section('DUPLICATE IDS', find.dupIds, 'one id on several elements: scripts find the first');
