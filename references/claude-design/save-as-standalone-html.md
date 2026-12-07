# Save as standalone HTML

**When to use:** the user wants the design as one self-contained HTML file that opens offline, with no external dependencies.

## What the inliner can and cannot see

The script below inlines everything a page references through HTML or CSS: `img` `src`/`srcset`, `<source>`, `<video>`/`<audio>`/`<track>` `src`, `poster`, SVG `<image>`/`<use>` `href`, `<link>` stylesheets and icons, `<script src>` (including `type="text/babel"` and CDN libraries), CSS `url()` and `@import` (Google Fonts included), and `url()` inside `style` attributes. Remote files are downloaded and embedded too, so the result works with no network.

It cannot find a URL that exists only as a string in JavaScript or JSX: `<img src={"./hero.png"} />`, `style={{ backgroundImage: "url(./grain.png)" }}`, a CSS-in-JS `url()`, a `fetch()` of a JSON file, audio or video sources set from code, a dynamic `import()`. Preparing the page for those is the real work.

## 1. Work on a copy and find code-referenced assets

Copy the HTML file (and keep its folder layout so relative paths still resolve). Read it and every script it loads, inline and external, including imported `.jsx` files and any script that itself references assets. List every asset URL that appears in code rather than in markup.

If the page calls the Claude API at runtime (`references/authoring/calling-claude.md`), that part cannot work offline. If it is central to the design, stop and tell the user before going further.

## 2. Lift those URLs into meta tags

For each one, add a tag to `<head>`; `content` is relative to the HTML file (or absolute), `data-id` a short unique name:

```html
<meta name="inline-asset" data-id="hero" content="./img/hero.png">
<meta name="inline-asset" data-id="grain" content="./img/grain.svg">
```

Then read the URL from the map the inliner injects, keeping the original path as the fallback so the unbundled page still works:

```jsx
<img src={window.__assets?.hero ?? './img/hero.png'} />
<div style={{ backgroundImage: `url(${window.__assets?.grain ?? './img/grain.svg'})` }} />
```

`window.__assets[id]` holds a `data:` URI. A `fetch()` of a data URI works, so JSON loaded with `fetch(window.__assets?.data ?? './data.json')` keeps working. Be thorough: one missed reference is one broken image in the export.

ES modules and import maps are handled (as in `references/claude-design/3d-object.md`). The script follows every static `import`/`export … from` and literal `import()` from the page's module scripts and import map, checks each file against the map's `integrity` hashes (a mismatch fails the run), rewrites each specifier to an opaque `https://standalone.invalid/mN.js` key, and writes one import map from those keys to `data:` copies. Relative imports inside libraries (three.js's `three.module.js` → `./three.core.js`) keep working, and no local file path reaches the output. Not covered: `import()` with a computed specifier, import-map `scopes` (flatten them into `imports`), workers, and WebAssembly fetched at runtime; the script lists any it meets. Verified offline (all DNS blocked) on a three.js page with a pinned import map, an inline module and a local two-file module chain.

## 3. Run the inliner

Node 22, no packages. Save as `inline-html.mjs` in a scratch folder:

```js
// node inline-html.mjs in.html out.html — inline every asset as data: URIs / inline text
import { readFile, writeFile } from 'node:fs/promises';
import { extname, resolve } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';

const MIME = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif',
  '.webp': 'image/webp', '.avif': 'image/avif', '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
  '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.otf': 'font/otf',
  '.mp4': 'video/mp4', '.webm': 'video/webm', '.mp3': 'audio/mpeg', '.wav': 'audio/wav',
  '.vtt': 'text/vtt', '.json': 'application/json', '.css': 'text/css', '.js': 'text/javascript' };
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131 Safari/537.36';
const missing = [];
const skip = u => !u || /^(data:|blob:|#|about:|javascript:|mailto:)/i.test(u) || u.includes('${');

async function load(url) { // -> { buf, type } or null
  try {
    if (url.startsWith('file:')) {
      const p = fileURLToPath(url);
      return { buf: await readFile(p), type: MIME[extname(p).toLowerCase()] ?? 'application/octet-stream' };
    }
    const r = await fetch(url, { headers: { 'user-agent': UA } });
    if (!r.ok) throw new Error(r.status);
    return { buf: Buffer.from(await r.arrayBuffer()),
      type: (r.headers.get('content-type') ?? '').split(';')[0] || MIME[extname(new URL(url).pathname)] };
  } catch (e) { missing.push(`${url} (${e.message})`); return null; }
}
const dataUri = async (url, base) => {
  if (skip(url)) return url;
  const abs = new URL(url, base).href, r = await load(abs);
  if (!r) return url;
  if (r.type === 'text/css') return `data:text/css;base64,${Buffer.from(await css(r.buf.toString(), abs)).toString('base64')}`;
  return `data:${r.type};base64,${r.buf.toString('base64')}`;
};
async function replaceAsync(s, re, fn) {
  const parts = await Promise.all([...s.matchAll(re)].map(m => fn(...m)));
  let i = 0; return s.replace(re, () => parts[i++]);
}
async function css(text, base) { // @import first, then url()
  text = await replaceAsync(text, /@import\s+(?:url\()?\s*['"]?([^'")\s;]+)['"]?\s*\)?\s*([^;]*);/g, async (m, u, media) => {
    if (skip(u)) return m;
    const abs = new URL(u, base).href, r = await load(abs);
    if (!r) return m;
    const inner = await css(r.buf.toString(), abs);
    return media.trim() ? `@media ${media}{${inner}}` : inner;
  });
  return replaceAsync(text, /url\(\s*(['"]?)([^'")]+)\1\s*\)/g, async (m, q, u) => `url("${await dataUri(u.trim(), base)}")`);
}

const [inPath, outPath] = process.argv.slice(2);
const base = pathToFileURL(resolve(inPath)).href;
let html = await readFile(inPath, 'utf8');

// <link rel=stylesheet href> -> <style>
html = await replaceAsync(html, /<link\b[^>]*rel=["']?stylesheet["']?[^>]*>/gi, async tag => {
  const href = tag.match(/href=["']([^"']+)["']/i)?.[1];
  if (skip(href)) return tag;
  const abs = new URL(href, base).href, r = await load(abs);
  return r ? `<style>${await css(r.buf.toString(), abs)}</style>` : tag;
});
// <style> blocks and style="" attributes
html = await replaceAsync(html, /(<style\b[^>]*>)([\s\S]*?)(<\/style>)/gi, async (m, o, body, c) => o + await css(body, base) + c);
html = await replaceAsync(html, /\bstyle=(["'])((?:(?!\1)[^>])*?url\((?:(?!\1)[^>])*)\1/gi, async (m, q, body) => `style=${q}${await css(body, base)}${q}`);
// src / poster / href(<image>, <use>, icons) / srcset
html = await replaceAsync(html, /<(img|source|video|audio|track|image|use|link|input|embed)\b[^>]*>/gi, async tag => {
  tag = await replaceAsync(tag, /\s(src|poster|href|xlink:href)=(["'])([^"']+)\2/gi, async (m, k, q, u) =>
    /^<(a|link)\b/i.test(tag) && k === 'href' && !/rel=["'][^"']*(icon|preload)/i.test(tag) ? m : ` ${k}=${q}${await dataUri(u, base)}${q}`);
  return replaceAsync(tag, /\ssrcset=(["'])([^"']+)\1/gi, async (m, q, set) =>
    ` srcset=${q}${(await Promise.all(set.split(',').map(async s => { const [u, d] = s.trim().split(/\s+/);
      return `${await dataUri(u, base)}${d ? ' ' + d : ''}`; }))).join(', ')}${q}`);
});
// <meta name="inline-asset" data-id=id content=url> -> window.__assets[id] (for URLs that live in code)
const deps = [...html.matchAll(/<meta\b[^>]*name=["']inline-asset["'][^>]*>/gi)].map(([t]) =>
  [t.match(/data-id=["']([^"']+)/i)?.[1], t.match(/content=["']([^"']+)/i)?.[1]]);
const res = Object.fromEntries(await Promise.all(deps.map(async ([k, u]) => [k, await dataUri(u, base)])));
html = html.replace(/<head\b[^>]*>/i, h => `${h}<script>window.__assets=${JSON.stringify(res)};</script>`);

// ES modules + import maps: crawl the module graph, verify pinned integrity, rewrite every specifier
// to an absolute URL, and emit one import map from those URLs to data: copies. Relative imports inside
// libraries (three.module.js -> ./three.core.js) keep working because their absolute URLs are mapped.
const imTag = html.match(/<script\b[^>]*type=["']importmap["'][^>]*>([\s\S]*?)<\/script>/i);
const im = imTag ? JSON.parse(imTag[1]) : { imports: {} };
if (im.scopes) missing.push('importmap "scopes" (not supported; flatten into "imports")');
const mapped = Object.entries(im.imports ?? {}).map(([k, v]) => [k, new URL(v, base).href])
  .sort((x, y) => y[0].length - x[0].length);
const integrity = Object.fromEntries(Object.entries(im.integrity ?? {}).map(([k, v]) => [new URL(k, base).href, v]));
const resolveSpec = (spec, parent) => {
  for (const [k, v] of mapped) {
    if (spec === k) return v;
    if (k.endsWith('/') && spec.startsWith(k)) return v + spec.slice(k.length);
  }
  return /^(\.{0,2}\/|[a-z][a-z0-9+.-]*:)/i.test(spec) ? new URL(spec, parent).href : null;
};
const SPEC = /(\bimport\s*(?:[\w$*{}\s,]+?\s*from\s*)?|\bexport\s*(?:\*(?:\s+as\s+[\w$]+)?|\{[^}]*\})\s*from\s*|\bimport\s*\(\s*)(['"])([^'"\n]+)\2/g;
const graph = new Map();                                       // absolute URL -> rewritten source
const ids = new Map();          // absolute URL -> opaque key, so local file paths never reach the output
const key = url => ids.get(url) ?? (ids.set(url, `https://standalone.invalid/m${ids.size}.js`), ids.get(url));
const rewrite = (src, parent, todo) => src.replace(SPEC, (m, head, q, spec) => {
  const abs = resolveSpec(spec, parent);
  if (!abs) { missing.push(`bare import "${spec}" in ${parent} (no importmap entry)`); return m; }
  todo.push(abs); return `${head}${q}${key(abs)}${q}`;
});
const { createHash } = await import('node:crypto');
async function crawl(urls) {
  for (const url of urls) {
    if (graph.has(url)) continue;
    graph.set(url, null);
    const r = await load(url);
    if (!r) continue;
    const want = integrity[url];
    if (want) {
      const [alg, hash] = want.split('-');
      const got = createHash(alg).update(r.buf).digest('base64');
      if (got !== hash) { missing.push(`${url} (integrity mismatch: ${alg}-${got})`); continue; }
    }
    const next = [];
    graph.set(url, rewrite(r.buf.toString(), url, next));
    await crawl(next);
  }
}
const entries = [];
html = await replaceAsync(html, /<script\b([^>]*)type=["']module["']([^>]*)>([\s\S]*?)<\/script>/gi, async (tag, a, b, body) => {
  const src = (a + b).match(/\bsrc=["']([^"']+)["']/i)?.[1];
  if (src && skip(src)) return tag;
  if (src) { const abs = new URL(src, base).href; entries.push(abs); return `<script type="module">import ${JSON.stringify(key(abs))};</script>`; }
  const next = []; const out = rewrite(body, base, next); entries.push(...next);
  return `<script type="module">${out.replace(/<\/script/gi, '<\\/script')}</script>`;
});
await crawl(entries);
if (graph.size) {
  const imports = {};
  for (const [url, src] of graph) if (src != null) imports[key(url)] = `data:text/javascript;base64,${Buffer.from(src).toString('base64')}`;
  const tag = `<script type="importmap">${JSON.stringify({ imports })}</script>`;
  html = imTag ? html.replace(imTag[0], tag) : html.replace(/<head\b[^>]*>/i, h => h + tag);
}

// <script src> -> inline body, last so later regexes never scan library code (keeps type=, drops integrity/crossorigin)
html = await replaceAsync(html, /<script\b([^>]*)\bsrc=["']([^"']+)["']([^>]*)><\/script>/gi, async (tag, a, src, b) => {
  if (skip(src) || /type=["']module/i.test(a + b)) return tag;
  const r = await load(new URL(src, base).href);
  if (!r) return tag;
  const attrs = (a + b).replace(/\s(integrity|crossorigin)=["'][^"']*["']/gi, '');
  return `<script${attrs}>${r.buf.toString().replace(/<\/script/gi, '<\\/script')}</script>`;
});

await writeFile(outPath, html);
console.log(`${outPath}: ${(Buffer.byteLength(html) / 1024).toFixed(0)} KiB`);
if (missing.length) { console.error(`${missing.length} asset(s) not inlined:\n- ${missing.join('\n- ')}`); process.exitCode = 1; }
```

```bash
node inline-html.mjs "/abs/project/Design.html" "/abs/project/Design (standalone).html"
```

Give the output a friendly human name. The script exits non-zero and lists every asset it could not embed (`N asset(s) not inlined: ...`); that list is authoritative. Fix each reference and run it again until it is empty.

## 4. Verify it offline

Copy the output alone into an empty folder (so stray relative paths cannot resolve) and render it with the network blocked, reading console errors:

```bash
mkdir -p /tmp/standalone-check && cp "Design (standalone).html" /tmp/standalone-check/
google-chrome --headless=new --no-sandbox --host-resolver-rules="MAP * ~NOTFOUND" \
  --enable-logging=stderr --v=0 --virtual-time-budget=5000 --hide-scrollbars \
  --window-size=1440,987 --screenshot=/tmp/standalone-check/shot.png \
  "file:///tmp/standalone-check/Design (standalone).html" 2>&1 | grep -iE 'console|uncaught|net::ERR'
```

`Read` the PNG and compare it with a render of the source. Missing images, fallback fonts or a blank stage mean something was not inlined: fix the source, not the output, and re-run. This check is for you, not the user.

## 5. Deliver

Always end by giving the user the absolute path of the standalone file; that is the handoff, not a preview. Don't ask whether they want it. Mention the file size (`ls -lh`); large media make large files. If they asked for the whole project instead, zip the folder (`cd /abs/project && zip -r "/abs/Project.zip" .`) and give that path. Never upload it anywhere.
