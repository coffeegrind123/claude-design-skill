// detail-audit.mjs: load each screen state in headless Chrome, run detail checks, save findings + full-page screenshots.
//   node detail-audit.mjs <out-dir> <screens-dir> '<targets json>' [--scale 12,13,14,17] [--ignore sel] [--panel sel]
//        [--carousel sel] [--placeholder sel] [--btn btn] [--tabs sel] [--menu sel] [--icon sel]
// targets: [{"id":"home-390","file":"Home.html?tab=x","w":390,"click":"optional JS run before measuring"}]
// Checks: default scrollbars, frosted-in-frosted, off-centre labels, cut-off text, spills, sideways page scroll,
// ragged right / left edges, three button styles in a group, icons on text buttons, off-scale font sizes (with
// --scale), phone tap targets, invisible controls taking room, overlapping text. See references/craft/consistency-sweep.md.
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const OUT = process.argv[2], SCREENS = process.argv[3], targets = JSON.parse(process.argv[4]);
const CFG = { scale: null, ignore: '.vc-hud', panel: 'section,aside,dialog,.card,.panel,.modal,.glass,.tile', carousel: '.carousel,[data-carousel]',
  placeholder: '.placeholder', btn: 'btn', tabs: '[role="tablist"],.seg,.tabs,.utabs,.well', menu: '[role="menu"]', icon: 'i,svg,.icon' };
for (let i = 5; i < process.argv.length; i += 2) { const k = process.argv[i].replace(/^--/, ''), v = process.argv[i + 1]; CFG[k] = k === 'scale' ? v.split(',').map(Number) : v; }
mkdirSync(OUT, { recursive: true });

const AUDIT = function (CFG) {
  const F = [], vw = innerWidth;
  const vis = e => { const r = e.getBoundingClientRect(); if (r.width < 2 || r.height < 2) return false; const cs = getComputedStyle(e); return cs.visibility !== 'hidden' && cs.display !== 'none' && +cs.opacity > 0.05 && !e.closest('[hidden],' + CFG.ignore); };
  const R = e => { const r = e.getBoundingClientRect(); return { x: Math.round(r.left + scrollX), y: Math.round(r.top + scrollY), w: Math.round(r.width), h: Math.round(r.height) }; };
  const name = e => { const c = (typeof e.className === 'string' ? e.className : '').trim().split(/\s+/).filter(Boolean).slice(0, 3).join('.'); return e.tagName.toLowerCase() + (c ? '.' + c : '') + (e.id ? '#' + e.id : ''); };
  const path = e => { const p = []; let n = e; for (let i = 0; i < 3 && n && n !== document.body; i++, n = n.parentElement) p.unshift(name(n)); return p.join(' > '); };
  const txt = e => (e.innerText || e.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ').slice(0, 60);
  const add = (kind, e, detail, extra) => F.push(Object.assign({ kind, path: path(e), text: txt(e), rect: R(e), detail }, extra || {}));
  const all = [...document.querySelectorAll('body *')].filter(e => !e.closest('script,style,svg'));
  const layer = e => { for (let n = e; n && n !== document.body; n = n.parentElement) { const p = getComputedStyle(n).position; if (p === 'fixed' || p === 'sticky') return n; } return null; };
  const clipped = e => { const r = e.getBoundingClientRect(); for (let n = e.parentElement; n && n !== document.body; n = n.parentElement) { const cs = getComputedStyle(n); if (cs.overflow !== 'visible' || cs.overflowX !== 'visible' || cs.overflowY !== 'visible') { const q = n.getBoundingClientRect(); if (r.right > q.right + 1 || r.left < q.left - 1 || r.bottom > q.bottom + 1 || r.top < q.top - 1) return true; } } return false; };
  const inScroller = (e, stop) => { for (let n = e.parentElement; n && n !== stop; n = n.parentElement) { const cs = getComputedStyle(n); if (/(auto|scroll|hidden)/.test(cs.overflowX)) return true; } return false; };
  const panelOf = e => e.parentElement && e.parentElement.closest(CFG.panel);
  // 1 default scrollbars
  for (const e of all) { const cs = getComputedStyle(e); if (!/(auto|scroll)/.test(cs.overflowY + cs.overflowX) || !vis(e)) continue;
    const sy = e.scrollHeight > e.clientHeight + 4 && /(auto|scroll)/.test(cs.overflowY), sx = e.scrollWidth > e.clientWidth + 4 && /(auto|scroll)/.test(cs.overflowX);
    const gut = sy ? e.offsetWidth - e.clientWidth - parseFloat(cs.borderLeftWidth) - parseFloat(cs.borderRightWidth) : e.offsetHeight - e.clientHeight - parseFloat(cs.borderTopWidth) - parseFloat(cs.borderBottomWidth);
    // a styled ::-webkit-scrollbar shows as a narrower gutter than the browser's own (15px); overlay bars take none
    if ((sy || sx) && cs.scrollbarWidth === 'auto' && cs.scrollbarColor === 'auto' && gut >= 12) add('scrollbar', e, 'Scrolls with the browser\'s default (bright) scrollbar' + (sx && !sy ? ' (sideways)' : ''));
  }
  // 2 frosted inside frosted
  for (const e of all) { const cs = getComputedStyle(e); if (cs.backdropFilter === 'none' || !vis(e)) continue; const a = e.parentElement && e.parentElement.closest('*'); let p = e.parentElement, hit = null; while (p && p !== document.body) { if (getComputedStyle(p).backdropFilter !== 'none') { hit = p; break; } p = p.parentElement; }
    if (hit) { const bg = cs.backgroundColor.match(/[\d.]+/g) || []; const al = bg.length > 3 ? +bg[3] : (cs.backgroundColor.includes('oklch') && cs.backgroundColor.includes('/') ? +cs.backgroundColor.split('/').pop().replace(')', '') : 1); if (al < 0.95) add('glassnest', e, 'Frosted surface inside another frosted surface: its blur cannot work, so it reads see-through (alpha ' + al.toFixed(2) + ')'); } }
  // 3 off-centre labels in equal-width siblings
  for (const p of all) { const kids = [...p.children].filter(k => /^(BUTTON|A)$/.test(k.tagName) && vis(k)); if (kids.length < 2 || kids.length !== p.children.length) continue;
    const ws = kids.map(k => k.getBoundingClientRect().width); if (Math.max(...ws) - Math.min(...ws) > 2 || ws[0] < 60 || !p.matches(CFG.tabs)) continue;
    for (const k of kids) { const r = k.getBoundingClientRect(), rg = document.createRange(); rg.selectNodeContents(k); const t = rg.getBoundingClientRect(); const off = (t.left + t.right) / 2 - (r.left + r.right) / 2; if (Math.abs(off) > 4) { add('offcentre', k, 'Label sits ' + Math.round(off) + 'px off the centre of an equal-width button'); break; } } }
  // 4 cut-off text
  for (const e of all) { if (!vis(e) || !e.firstChild || e.children.length > 2) continue; const cs = getComputedStyle(e); if (cs.textOverflow === 'ellipsis' && e.scrollWidth > e.clientWidth + 6 && !e.closest('[title]')) add('cutoff', e, 'Text cut short with "…": ' + e.scrollWidth + 'px of text in ' + e.clientWidth + 'px'); }
  // 5 spills out of its panel
  for (const e of all) { if (!vis(e) || e.children.length || /^(TEXTAREA|INPUT|SELECT)$/.test(e.tagName)) continue; const pn = panelOf(e); /* a field's value is not laid-out text */ if (!pn || !vis(pn)) continue; const rg = document.createRange(); rg.selectNodeContents(e); const a = e.textContent.trim() ? rg.getBoundingClientRect() : e.getBoundingClientRect(), b = pn.getBoundingClientRect(); const pcs = getComputedStyle(pn); if (pcs.overflow === 'hidden' || pcs.overflowX !== 'visible' || inScroller(e, pn) || e.closest(CFG.carousel)) continue;
    if (a.right > b.right + 1 || a.left < b.left - 1) add('spill', e, 'Sticks out of its panel by ' + Math.round(Math.max(a.right - b.right, b.left - a.left)) + 'px'); }
  if (document.documentElement.scrollWidth > vw + 1) F.push({ kind: 'hscroll', path: 'page', text: '', rect: { x: 0, y: 0, w: vw, h: 300 }, detail: 'The page scrolls sideways: ' + document.documentElement.scrollWidth + 'px wide at ' + vw });
  // 7 right edges: row-end buttons in the same panel
  const ends = new Map();
  for (const b of all) { if (!/^(BUTTON|A)$/.test(b.tagName) || !b.classList.contains(CFG.btn) || !vis(b)) continue; const row = b.parentElement; if (!row || row.lastElementChild !== b) continue; const pn = panelOf(b); if (!pn) continue; const k = pn; if (!ends.has(k)) ends.set(k, []); ends.get(k).push(b); }
  for (const [pn, bs] of ends) { if (bs.length < 2) continue; const rs = bs.map(b => Math.round(b.getBoundingClientRect().right)); const cnt = {}; rs.forEach(v => cnt[v] = (cnt[v] || 0) + 1); const mode = +Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a])[0]; if (cnt[mode] < 2) continue;
    bs.forEach((b, i) => { const d = mode - rs[i]; if (d >= 2 && d <= 16) add('rightedge', b, 'Stops ' + d + 'px short of the right edge its neighbours share'); }); }
  // 8 left edges of headings and labels in a panel
  const lefts = new Map();
  for (const e of all) { if (!/^(H1|H2|H3|H4|LABEL|P)$/.test(e.tagName) && !e.classList.contains('eyebrow') || !vis(e)) continue; const pn = panelOf(e); if (!pn) continue; if (!lefts.has(pn)) lefts.set(pn, []); lefts.get(pn).push(e); }
  for (const [pn, es] of lefts) { if (es.length < 3) continue; const ls = es.map(e => Math.round(e.getBoundingClientRect().left)); const cnt = {}; ls.forEach(v => cnt[v] = (cnt[v] || 0) + 1); const mode = +Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a])[0]; if (cnt[mode] < 2) continue;
    es.forEach((e, i) => { const d = ls[i] - mode; if (Math.abs(d) >= 2 && Math.abs(d) <= 8) add('leftedge', e, 'Starts ' + Math.abs(d) + 'px ' + (d > 0 ? 'right' : 'left') + ' of the edge the rest of its panel uses'); }); }
  // 9 three button styles in one group
  for (const p of all) { const bs = [...p.children].filter(k => k.classList && k.classList.contains(CFG.btn) && vis(k)); if (bs.length < 3) continue; const v = new Set(bs.map(b => ['primary', 'secondary', 'ghost', 'danger'].find(x => b.classList.contains(x)) || 'plain')); if (v.size >= 3) add('mixedbtn', p, 'One group mixes ' + v.size + ' button styles: ' + [...v].join(', ')); }
  // 10 icons on text buttons
  for (const b of all) { if (!b.classList.contains(CFG.btn) || !vis(b)) continue; const i = b.querySelector(CFG.icon); if (i && vis(i) && b.textContent.trim().length > 1) add('btnicon', b, 'A text button carries an icon (the system keeps icons to icon-only buttons)'); }
  // 11 off-scale font sizes
  const scale = CFG.scale ? new Set(CFG.scale) : null;
  const seenFs = new Set();
  for (const e of all) { if (!vis(e) || ![...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) continue; if (!scale || e.closest(CFG.ignore)) continue; const fs = parseFloat(getComputedStyle(e).fontSize); const k = fs + path(e); if (!scale.has(Math.round(fs * 100) / 100) && !seenFs.has(k)) { seenFs.add(k); add('fontsize', e, 'Font size ' + (Math.round(fs * 100) / 100) + 'px is not on the type scale'); } }
  // 12 small targets on phones
  if (vw < 500) for (const b of all) { if (!/^(BUTTON|A|SELECT|INPUT)$/.test(b.tagName) || !vis(b) || b.closest(CFG.menu)) continue; const hit = b.closest('label') || b; const r = hit.getBoundingClientRect(); if (r.height < 32 && r.width < 200 && (b.tagName !== 'A' || b.classList.contains(CFG.btn) || b.getAttribute('role') === 'button')) add('target', b, 'Tap target ' + Math.round(r.width) + ' × ' + Math.round(r.height) + 'px on a phone (44px wanted, 34px for dense controls)'); }
  // 14 invisible controls taking room
  for (const e of all) { const cs = getComputedStyle(e); if (+cs.opacity < 0.05 && cs.visibility !== 'hidden' && cs.display !== 'none' && cs.position !== 'absolute' && /^(BUTTON|A)$/.test(e.tagName)) { const r = e.getBoundingClientRect(); if (r.width > 8 && r.height > 8 && !e.closest('[hidden]')) add('ghostspace', e, 'Invisible control still takes ' + Math.round(r.width) + 'px of the row'); } }
  // 16 overlapping text
  const leaves = all.filter(e => vis(e) && !layer(e) && !clipped(e) && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim().length > 1) && !e.closest(CFG.ignore));
  for (let i = 0; i < leaves.length; i++) for (let j = i + 1; j < leaves.length; j++) { const a = leaves[i], b = leaves[j]; if (a.contains(b) || b.contains(a) || a.matches(CFG.placeholder) || b.matches(CFG.placeholder)) continue; const p = a.getBoundingClientRect(), q = b.getBoundingClientRect(); const w = Math.min(p.right, q.right) - Math.max(p.left, q.left), h = Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top); if (w > 4 && h > 4 && getComputedStyle(a).position !== 'fixed' && getComputedStyle(b).position !== 'fixed') { add('overlap', a, 'Text overlaps "' + txt(b).slice(0, 30) + '"'); if (F.length > 400) break; } }
  // dedupe: one finding per kind + path
  const seen = new Set(); return { h: document.documentElement.scrollHeight, w: vw, findings: F.filter(f => { const k = f.kind + '|' + f.path; if (seen.has(k)) return false; seen.add(k); return true; }) };
};

async function launch() {
  const dir = mkdtempSync(join(tmpdir(), 'audit-'));
  const proc = spawn(process.env.CHROME || 'google-chrome', ['--headless=new', '--disable-gpu', '--no-sandbox', '--remote-debugging-port=0', `--user-data-dir=${dir}`, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  const url = await new Promise((ok, fail) => { let buf = ''; const t = setTimeout(() => fail(new Error('no chrome')), 20000); proc.stderr.on('data', d => { buf += d; const m = buf.match(/DevTools listening on (ws:\/\/\S+)/); if (m) { clearTimeout(t); ok(m[1]); } }); });
  const ws = new WebSocket(url); await new Promise((ok, fail) => { ws.onopen = ok; ws.onerror = fail; });
  let id = 0; const pending = new Map();
  ws.onmessage = e => { const m = JSON.parse(e.data); if (!m.id || !pending.has(m.id)) return; const p = pending.get(m.id); pending.delete(m.id); m.error ? p.fail(new Error(m.error.message)) : p.ok(m.result); };
  const send = (method, params = {}, sessionId) => new Promise((ok, fail) => { const n = ++id; pending.set(n, { ok, fail }); ws.send(JSON.stringify({ id: n, method, params, ...(sessionId ? { sessionId } : {}) })); });
  return { send, close: () => { try { ws.close(); } catch {} proc.kill('SIGKILL'); setTimeout(() => { try { rmSync(dir, { recursive: true, force: true }); } catch {} }, 500); } };
}
const cdp = await launch();
const results = [];
for (const t of targets) {
  const [file, query] = t.file.split(/\?(.*)/s);
  const url = pathToFileURL(resolve(SCREENS, file)).href + (query ? '?' + query : '');
  const { targetId } = await cdp.send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await cdp.send('Target.attachToTarget', { targetId, flatten: true });
  const s = (m, p) => cdp.send(m, p, sessionId);
  await s('Emulation.setDeviceMetricsOverride', { width: t.w, height: 900, deviceScaleFactor: 1, mobile: t.w < 700 });
  await s('Page.enable'); await s('Page.navigate', { url });
  await s('Runtime.evaluate', { expression: 'new Promise(r => { const go = () => document.fonts.ready.then(() => setTimeout(r, 900)); document.readyState === "complete" ? go() : addEventListener("load", go); })', awaitPromise: true });
  if (t.click) await s('Runtime.evaluate', { expression: t.click + '; new Promise(r => setTimeout(r, 400))', awaitPromise: true });
  const res = await s('Runtime.evaluate', { expression: '(' + AUDIT + ')(' + JSON.stringify(CFG) + ')', returnByValue: true });
  if (res.exceptionDetails) { console.error(t.id, res.exceptionDetails.exception?.description); await cdp.send('Target.closeTarget', { targetId }); continue; }
  const v = res.result.value; const H = Math.min(v.h, 6000);
  const shot = await s('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: 0, y: 0, width: t.w, height: H, scale: 1 } });
  writeFileSync(join(OUT, t.id + '.png'), Buffer.from(shot.data, 'base64'));
  results.push({ id: t.id, file: t.file, w: t.w, h: H, findings: v.findings });
  console.error(t.id, v.findings.length);
  await cdp.send('Target.closeTarget', { targetId });
}
writeFileSync(join(OUT, 'findings.json'), JSON.stringify(results, null, 1));
cdp.close(); process.exit(0);
