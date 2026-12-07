// control-audit.mjs: inventory every control on every screen state and compare each with its own kind.
//   node control-audit.mjs <out-dir> <screens-dir> '<targets json>' <system.css> [ignore selector]
// A control's kind = its tag + the classes the shared stylesheet defines (+ the system class of its parent,
// so `.seg > button` and `.utabs > button` are different kinds). Within a kind, every distinct look
// (height, padding, corner, font size / weight / family / case, border, width when icon-only) is listed
// with where it occurs, a context crop and the markup + measured style to draw it live.
// Phones and desktop are compared separately: a size that changes with the viewport is by design.
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync, mkdirSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const [OUT, SCREENS, TJSON, SYSCSS, IGNORE = '.vc-hud'] = process.argv.slice(2);
const targets = JSON.parse(TJSON);
mkdirSync(join(OUT, 'crops'), { recursive: true });

// classes the system stylesheet defines: only those name a kind (local helpers would split every group)
const SYS = [...new Set([...readFileSync(SYSCSS, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/\.([a-zA-Z][\w-]*)/g)].map(m => m[1]))];
const STATE = ['on', 'active', 'sel', 'selected', 'open', 'is-on', 'current', 'live', 'disabled', 'done', 'cur', 'ok', 'bad', 'warn', 'good', 'neutral', 'ac', 'up', 'dn'];

const COLLECT = function (SYS, STATE, IGN) {
  const sys = new Set(SYS), state = new Set(STATE);
  const vis = e => { const r = e.getBoundingClientRect(); if (r.width < 4 || r.height < 4) return false; const cs = getComputedStyle(e); return cs.visibility !== 'hidden' && cs.display !== 'none' && +cs.opacity > 0.05 && !e.closest('[hidden],' + IGN); };
  const sc = e => [...e.classList].filter(c => sys.has(c) && !state.has(c)).sort();
  const SEL = 'button,a.btn,a.chip,[role="button"],[role="switch"],input:not([type="hidden"]),select,textarea,.chip,.badge,.maptag,.flag,.toggle,.icon-btn,.btn,.tag,.kbd,kbd';
  const out = [], seen = new Set();
  const DLG = [...document.querySelectorAll('.modal-bg,[role="dialog"]')].filter(d => d.hidden || d.closest('[hidden]'));
  const pass = (root, dlg) => { for (const e of root.querySelectorAll(SEL)) {
    if (seen.has(e) || !vis(e)) continue; seen.add(e);
    const cs = getComputedStyle(e), r = e.getBoundingClientRect();
    const own = sc(e); const par = e.parentElement ? sc(e.parentElement).filter(c => !['card', 'panel', 'row', 'glass'].includes(c)) : [];
    const tag = e.tagName.toLowerCase() === 'a' ? 'a' : e.tagName.toLowerCase() === 'input' ? 'input' + (e.type && e.type !== 'text' ? '[' + e.type + ']' : '') : e.tagName.toLowerCase();
    const kind = (par.length ? '.' + par.join('.') + ' > ' : '') + tag + (own.length ? '.' + own.join('.') : '');
    const local = [...e.classList].filter(c => !sys.has(c) && !state.has(c)).sort().join('.');
    const cs2 = cs; const fill = cs2.backgroundImage !== 'none' ? 'grad' : (cs2.backgroundColor === 'rgba(0, 0, 0, 0)' ? 'none' : 'flat');
    const text = (e.innerText || '').trim().replace(/\s+/g, ' ');
    const h = Math.round(r.height), rad = parseFloat(cs.borderTopLeftRadius);
    const look = {
      h, pad: Math.round(parseFloat(cs.paddingLeft)) + '/' + Math.round(parseFloat(cs.paddingRight)),
      r: rad >= h / 2 - 0.5 ? 'pill' : Math.round(rad),
      font: Math.round(parseFloat(cs.fontSize) * 10) / 10 + '/' + cs.fontWeight + (cs.fontStyle === 'italic' ? 'i' : '') + (cs.textTransform === 'uppercase' ? ' caps' : ''),
      fam: cs.fontFamily.split(',')[0].replace(/["']/g, '').trim(),
      bd: Math.round(parseFloat(cs.borderTopWidth)),
      ...(text ? {} : { w: Math.round(r.width) })
    };
    // a copy that draws alone: the element with its measured box and type inlined
    const k = e.cloneNode(true); k.removeAttribute('id'); k.querySelectorAll('[id]').forEach(n => n.removeAttribute('id'));
    const keep = ['height', 'min-height', 'padding-left', 'padding-right', 'padding-top', 'padding-bottom', 'border-radius', 'font-size', 'font-weight', 'font-style', 'font-family', 'text-transform', 'letter-spacing', 'border', 'background', 'box-shadow', 'color', 'width', 'display', 'align-items', 'justify-content', 'gap'];
    k.setAttribute('style', keep.map(p => p + ':' + cs.getPropertyValue(p)).join(';') + ';box-sizing:border-box;flex:none;max-width:100%');
    out.push({ kind, local, fill, shadow: cs.boxShadow !== 'none', look, text: text.slice(0, 40), html: k.outerHTML.slice(0, 3000), dlg, rect: { x: Math.round(r.left + scrollX), y: Math.round(r.top + scrollY), w: Math.round(r.width), h } });
  } };
  pass(document, -1);
  // dialogs are part of the surface: open each in turn (the page's own [hidden] toggle), measure, close
  DLG.forEach((d, i) => { const top = d.closest('[hidden]'); top.hidden = false; pass(d, i); top.hidden = true; });
  return { list: out, h: document.documentElement.scrollHeight };
};

async function launch() {
  const dir = mkdtempSync(join(tmpdir(), 'ctl-'));
  const proc = spawn(process.env.CHROME || 'google-chrome', ['--headless=new', '--disable-gpu', '--no-sandbox', '--remote-debugging-port=0', `--user-data-dir=${dir}`, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  const url = await new Promise((ok, fail) => { let buf = ''; const t = setTimeout(() => fail(new Error('no chrome')), 20000); proc.stderr.on('data', d => { buf += d; const m = buf.match(/DevTools listening on (ws:\/\/\S+)/); if (m) { clearTimeout(t); ok(m[1]); } }); });
  const ws = new WebSocket(url); await new Promise((ok, fail) => { ws.onopen = ok; ws.onerror = fail; });
  let id = 0; const pending = new Map();
  ws.onmessage = e => { const m = JSON.parse(e.data); if (!m.id || !pending.has(m.id)) return; const p = pending.get(m.id); pending.delete(m.id); m.error ? p.fail(new Error(m.error.message)) : p.ok(m.result); };
  const send = (method, params = {}, sessionId) => new Promise((ok, fail) => { const n = ++id; pending.set(n, { ok, fail }); ws.send(JSON.stringify({ id: n, method, params, ...(sessionId ? { sessionId } : {}) })); });
  return { send, close: () => { try { ws.close(); } catch {} proc.kill('SIGKILL'); setTimeout(() => { try { rmSync(dir, { recursive: true, force: true }); } catch {} }, 500); } };
}

const cdp = await launch();
async function open(t) {
  const [file, query] = t.file.split(/\?(.*)/s);
  const url = pathToFileURL(resolve(SCREENS, file)).href + (query ? '?' + query : '');
  const { targetId } = await cdp.send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await cdp.send('Target.attachToTarget', { targetId, flatten: true });
  const s = (m, p) => cdp.send(m, p, sessionId);
  await s('Emulation.setDeviceMetricsOverride', { width: t.w, height: 900, deviceScaleFactor: 1, mobile: t.w < 700 });
  await s('Page.enable'); await s('Page.navigate', { url });
  await s('Runtime.evaluate', { expression: 'new Promise(r => { const go = () => document.fonts.ready.then(() => setTimeout(r, 900)); document.readyState === "complete" ? go() : addEventListener("load", go); })', awaitPromise: true });
  if (t.click) await s('Runtime.evaluate', { expression: t.click + '; new Promise(r => setTimeout(r, 400))', awaitPromise: true });
  return { s, targetId };
}
const all = [];
for (const t of targets) {
  const { s, targetId } = await open(t);
  const res = await s('Runtime.evaluate', { expression: '(' + COLLECT + ')(' + JSON.stringify(SYS) + ',' + JSON.stringify(STATE) + ',' + JSON.stringify(IGNORE) + ')', returnByValue: true });
  if (res.exceptionDetails) { console.error(t.id, res.exceptionDetails.exception?.description); await cdp.send('Target.closeTarget', { targetId }); continue; }
  const v = res.result.value;
  for (const c of v.list) all.push({ ...c, screen: t.id, file: t.file, vw: t.w });
  console.error(t.id, v.list.length);
  await cdp.send('Target.closeTarget', { targetId });
}

// ---- group by kind and viewport class, list every look --------------------------------------
const lookKey = l => Object.entries(l).map(([k, v]) => k + ':' + v).join(' ');
const groups = new Map();
for (const c of all) {
  const vp = c.vw < 700 ? 'phone' : 'desktop';
  const g = groups.get(c.kind + '|' + vp) || { kind: c.kind, vp, looks: new Map() };
  const k = lookKey(c.look); const L = g.looks.get(k) || { look: c.look, n: 0, screens: new Set(), sample: c };
  L.n++; L.screens.add(c.file.split('?')[0].replace('.html', '')); g.looks.set(k, L); groups.set(c.kind + '|' + vp, g);
}
const report = [];
let crop = 0;
const want = new Map();   // screen id -> [{c, name}]
for (const g of groups.values()) {
  if (g.looks.size < 2) continue;
  const looks = [...g.looks.values()].sort((a, b) => b.n - a.n);
  const base = looks[0].look;
  const out = [];
  for (const L of looks) {
    const diff = Object.keys({ ...base, ...L.look }).filter(k => String(base[k]) !== String(L.look[k]));
    const c = L.sample; const name = 'c' + (++crop) + '.png';
    const pad = 40, x = Math.max(0, c.rect.x - pad), y = Math.max(0, c.rect.y - pad);
    (want.get(c.screen) || want.set(c.screen, []).get(c.screen)).push({ dlg: c.dlg, clip: { x, y, width: Math.min(c.vw - x, c.rect.w + pad * 2), height: c.rect.h + pad * 2, scale: 1 }, name });
    out.push({ look: L.look, n: L.n, screens: [...L.screens], diff, sample: { screen: c.screen, file: c.file, text: c.text, rect: c.rect, html: c.html }, crop: 'crops/' + name });
  }
  report.push({ kind: g.kind, vp: g.vp, total: looks.reduce((a, L) => a + L.n, 0), looks: out });
}
for (const t of targets) {
  const list = want.get(t.id); if (!list) continue;
  const { s, targetId } = await open(t);
  for (const w of list) { try { await s('Runtime.evaluate', { expression: `(() => { const D = [...document.querySelectorAll('.modal-bg,[role="dialog"]')].filter(d => d.hidden || d.closest('[hidden]') || d.dataset.ctlOpen); D.forEach(d => { if (d.dataset.ctlOpen) { d.closest('[data-ctl-top]').hidden = true; } }); const d = D[${w.dlg}]; if (d) { const t = d.closest('[hidden]'); t.dataset.ctlTop = 1; d.dataset.ctlOpen = 1; t.hidden = false; } })()` }); const shot = await s('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: w.clip }); writeFileSync(join(OUT, 'crops', w.name), Buffer.from(shot.data, 'base64')); } catch (e) { console.error('crop', w.name, e.message); } }
  await cdp.send('Target.closeTarget', { targetId });
}
report.sort((a, b) => b.total - a.total);
writeFileSync(join(OUT, 'all.json'), JSON.stringify(all.map(c => ({ ...c, html: undefined })), null, 0));
writeFileSync(join(OUT, 'controls.json'), JSON.stringify(report, null, 1));
for (const g of report) {
  console.log(`\n${g.kind}  [${g.vp}]  ${g.total} controls, ${g.looks.length} looks`);
  for (const L of g.looks) console.log(`  ${String(L.n).padStart(4)}×  ${lookKey(L.look)}  ${L.diff.length ? '≠ ' + L.diff.join(',') : '(most used)'}  ${L.screens.join(', ')}  "${L.sample.text}"`);
}
cdp.close(); process.exit(0);
