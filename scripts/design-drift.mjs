#!/usr/bin/env node
// design-drift.mjs: list every value in a design artifact that isn't in the project's DESIGN.md.
//
//   node scripts/design-drift.mjs [--design DESIGN.md] [--spacing] [--json] file.html [more files…]
//
// Tokens come from Google's own parser (`npx @google/design.md export --format dtcg`), so whatever
// the spec accepts, this accepts. Checked in each file, with file:line:
//   error  colours (hex, rgb/rgba, hsl/hsla, oklch) not in `colors`
//   error  font families not in `typography` (generic families like serif, system-ui are fine)
//   warn   border-radius values not in `rounded` (0, 50%, and pill values ≥ 999px are fine)
//   warn   font-size values not in the typography scale
//   warn   gap/padding/margin values not in `spacing`, only with --spacing (noisy on purpose)
//   warn   pure white/black when the system doesn't define them
//   error  `@path#fragment` references in DESIGN.md whose file or anchor is missing (the published
//          design.md CLI, 0.4.0, doesn't check these yet; the spec added them in Nov 2026)
// Exit code 1 when any error is found, so it can gate a verify step.

import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';

const argv = process.argv.slice(2);
const opt = { design: 'DESIGN.md', spacing: false, json: false, files: [] };
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (a === '--design') { opt.design = argv[++i]; continue; }
  if (a === '--spacing') { opt.spacing = true; continue; }
  if (a === '--json') { opt.json = true; continue; }
  opt.files.push(a);
}
if (!opt.files.length) {
  console.error('usage: design-drift.mjs [--design DESIGN.md] [--spacing] [--json] file…');
  process.exit(2);
}

// ---- tokens ---------------------------------------------------------------------------------

let dtcg;
try {
  dtcg = JSON.parse(execFileSync('npx', ['-y', '@google/design.md', 'export', '--format', 'dtcg', opt.design],
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 64 << 20 }));
} catch (e) {
  console.error(`could not read tokens from ${opt.design} with \`npx @google/design.md export\`:\n${e.stderr || e.message}`);
  process.exit(2);
}

const PX_PER = { px: 1, rem: 16, em: 16, pt: 4 / 3 };
const toPx = d => (d && typeof d === 'object' && 'value' in d) ? +(d.value * (PX_PER[d.unit] ?? NaN)).toFixed(2) : NaN;
const groups = Object.entries(dtcg).filter(([k]) => !k.startsWith('$'));
const leaves = (node, path = []) => Object.entries(node).filter(([k]) => !k.startsWith('$'))
  .flatMap(([k, v]) => v && typeof v === 'object' && '$value' in v ? [[[...path, k].join('.'), v]] : leaves(v ?? {}, [...path, k]));

const tokens = { colors: new Map(), fonts: new Set(), radii: new Set(), sizes: new Set(), spacing: new Set() };
for (const [group, node] of groups) {
  for (const [name, leaf] of leaves(node)) {
    const v = leaf.$value;
    if (group === 'color' && v?.hex) { tokens.colors.set(v.hex.toLowerCase().slice(0, 7), name); continue; }
    if (group === 'rounded') { tokens.radii.add(toPx(v)); continue; }
    if (group === 'spacing') { tokens.spacing.add(toPx(v)); continue; }
    if (group === 'typography' && v && typeof v === 'object') {
      for (const f of String(v.fontFamily ?? '').split(',')) { const n = cleanFont(f); if (n) tokens.fonts.add(n); }
      if (v.fontSize) tokens.sizes.add(toPx(v.fontSize));
    }
  }
}

// ---- colour parsing -------------------------------------------------------------------------

const hex2 = n => Math.round(Math.min(255, Math.max(0, n))).toString(16).padStart(2, '0');
const rgbHex = (r, g, b) => `#${hex2(r)}${hex2(g)}${hex2(b)}`;

function hslHex(h, s, l) {
  s /= 100; l /= 100;
  const k = n => (n + h / 30) % 12, a = s * Math.min(l, 1 - l);
  const f = n => l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1));
  return rgbHex(f(0) * 255, f(8) * 255, f(4) * 255);
}

function oklchHex(L, C, H) { // OKLCH -> OKLab -> linear sRGB -> sRGB (gamut-clipped)
  const hr = H * Math.PI / 180, a = C * Math.cos(hr), b = C * Math.sin(hr);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.2914855480 * b) ** 3;
  const lin = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s];
  const enc = c => 255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);
  return rgbHex(...lin.map(enc));
}

const num = (s, pct = 1) => s.trim().endsWith('%') ? parseFloat(s) / 100 * pct : parseFloat(s);
const COLOR = /#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})\b|\b(?:rgba?|hsla?|oklch)\(\s*[^)]*\)/gi;

function toHex(raw) {
  const s = raw.toLowerCase();
  if (s.startsWith('#')) {
    const h = s.slice(1);
    return h.length <= 4 ? `#${[...h.slice(0, 3)].map(c => c + c).join('')}` : `#${h.slice(0, 6)}`;
  }
  const parts = s.slice(s.indexOf('(') + 1, -1).replace(/\//g, ' ').split(/[\s,]+/).filter(Boolean);
  if (parts.some(p => p.startsWith('var(') || p === 'from' || p === 'none')) return null;
  if (s.startsWith('rgb')) return rgbHex(num(parts[0], 255), num(parts[1], 255), num(parts[2], 255));
  if (s.startsWith('hsl')) return hslHex(parseFloat(parts[0]), parseFloat(parts[1]), parseFloat(parts[2]));
  if (s.startsWith('oklch')) return oklchHex(num(parts[0], 1), num(parts[1], 0.4), parseFloat(parts[2]));
  return null;
}

// Two hexes within this per-channel distance are treated as the same colour (oklch/hsl round-trips).
const near = (a, b) => [1, 3, 5].every(i => Math.abs(parseInt(a.slice(i, i + 2), 16) - parseInt(b.slice(i, i + 2), 16)) <= 2);
const inSystem = hex => [...tokens.colors.keys()].find(t => near(t, hex));

// ---- fonts and dimensions -------------------------------------------------------------------

const GENERIC = new Set(['serif', 'sans-serif', 'monospace', 'cursive', 'fantasy', 'system-ui', 'ui-serif',
  'ui-sans-serif', 'ui-monospace', 'ui-rounded', 'emoji', 'math', 'fangsong', 'inherit', 'initial', 'unset',
  'revert', '-apple-system', 'blinkmacsystemfont']);
function cleanFont(f) { return f.trim().replace(/^['"]|['"]$/g, '').toLowerCase(); }

const dimPx = v => { const m = v.match(/^(-?[\d.]+)(px|rem|em|pt)$/); return m ? +(m[1] * PX_PER[m[2]]).toFixed(2) : NaN; };

// ---- scan -----------------------------------------------------------------------------------

const findings = [];
const add = (file, line, severity, kind, value, note) => findings.push({ file, line, severity, kind, value, note });

for (const file of opt.files) {
  const lines = readFileSync(file, 'utf8').split('\n');
  lines.forEach((text, i) => {
    const line = i + 1;
    if (text.length > 4000) { return; }                     // minified library code: not authored design
    const clean = text.replace(/data:[^"')\s]+/g, '').replace(/url\([^)]*\)/g, '');

    for (const m of clean.matchAll(COLOR)) {
      const raw = m[0];
      // "Player#602496", "Hidden #4117": a tag or number in text, not a colour (a colour follows : , ( = or a quote)
      if (raw[0] === '#' && /(\w|[A-Za-z] )$/.test(clean.slice(Math.max(0, m.index - 2), m.index))) { continue; }
      const hex = toHex(raw);
      if (!hex || inSystem(hex)) { continue; }
      if (hex === '#ffffff' || hex === '#000000') { add(file, line, 'warn', 'color', raw, 'pure white/black is not a system token'); continue; }
      add(file, line, 'error', 'color', raw, `not in DESIGN.md colors (${hex})`);
    }

    for (const m of clean.matchAll(/font-family\s*:\s*([^;}"]+)|fontFamily\s*:\s*['"`]([^'"`]+)['"`]/gi)) {
      for (const f of (m[1] ?? m[2]).split(',')) {
        const n = cleanFont(f.replace(/!important/, ''));
        if (!n || n.startsWith('var(') || GENERIC.has(n) || tokens.fonts.has(n)) { continue; }
        add(file, line, 'error', 'font', n, 'font family not in DESIGN.md typography');
      }
    }

    for (const m of clean.matchAll(/border-radius\s*:\s*([^;}"]+)/gi)) {
      for (const v of m[1].trim().split(/\s+/)) {
        const px = dimPx(v);
        if (isNaN(px) || px === 0 || px >= 999 || tokens.radii.has(px)) { continue; }
        add(file, line, 'warn', 'radius', v, 'not in DESIGN.md rounded');
      }
    }

    for (const m of clean.matchAll(/font-size\s*:\s*([\d.]+(?:px|rem|em|pt))/gi)) {
      const px = dimPx(m[1]);
      if (!tokens.sizes.size || tokens.sizes.has(px)) { continue; }
      add(file, line, 'warn', 'font-size', m[1], 'not in the DESIGN.md type scale');
    }

    if (opt.spacing && tokens.spacing.size) {
      for (const m of clean.matchAll(/\b(?:gap|row-gap|column-gap|padding|margin)(?:-[a-z]+)?\s*:\s*([^;}"]+)/gi)) {
        for (const v of m[1].trim().split(/\s+/)) {
          const px = dimPx(v);
          if (isNaN(px) || px === 0 || tokens.spacing.has(Math.abs(px))) { continue; }
          add(file, line, 'warn', 'spacing', v, 'not in DESIGN.md spacing');
        }
      }
    }
  });
}

// ---- DESIGN.md external references ---------------------------------------------------------

const designText = readFileSync(opt.design, 'utf8');
const designDir = dirname(resolve(opt.design));
const slug = s => s.toLowerCase().trim().replace(/[^\w\s-]/g, '').replace(/\s+/g, '-');
designText.split('\n').forEach((text, i) => {
  for (const [, ref] of text.matchAll(/`@([^`\s]+\.[a-z0-9]+(?:#[^`\s]*)?)`/gi)) {
    const [path, frag] = ref.split('#');
    const abs = resolve(designDir, path);
    if (path.startsWith('/') || relative(designDir, abs).startsWith('..')) {
      add(opt.design, i + 1, 'error', 'ref', `@${ref}`, 'resolves outside the DESIGN.md folder'); continue;
    }
    if (!existsSync(abs)) { add(opt.design, i + 1, 'error', 'ref', `@${ref}`, 'file not found'); continue; }
    if (!frag) { continue; }
    const body = readFileSync(abs, 'utf8');
    const found = /\.(md|markdown)$/i.test(path)
      ? body.split('\n').some(l => /^#{1,6}\s/.test(l) && slug(l.replace(/^#+\s*/, '')) === frag)
      : /\.html?$/i.test(path)
        ? new RegExp(`\\bid=["']${frag}["']|<!--\\s*COMPONENT:\\s*${frag}\\s*-->`).test(body)
        : true;
    if (!found) { add(opt.design, i + 1, 'error', 'ref', `@${ref}`, `anchor #${frag} not found`); }
  }
});

// ---- report ---------------------------------------------------------------------------------

const errors = findings.filter(f => f.severity === 'error').length;
if (opt.json) {
  console.log(JSON.stringify({ design: opt.design, errors, warnings: findings.length - errors, findings }, null, 2));
} else {
  for (const f of findings) { console.log(`${f.file}:${f.line}  ${f.severity.padEnd(5)} ${f.kind.padEnd(9)} ${f.value}  ${f.note}`); }
  console.log(`\n${opt.design}: ${tokens.colors.size} colours, ${tokens.fonts.size} font families, ` +
    `${tokens.radii.size} radii, ${tokens.sizes.size} type sizes, ${tokens.spacing.size} spacing steps`);
  console.log(`${errors} error(s), ${findings.length - errors} warning(s)`);
}
process.exitCode = errors ? 1 : 0;
