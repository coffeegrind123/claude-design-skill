# Options page

**When to use:** presenting several design options (or wireframes) side by side across rounds of feedback, so the user can point at any of them by a short id. For choosing a whole screen's font, palette, imagery or layout, use `live-variants.md` instead: the user cycles them on the real page with keys.

## Structure

One HTML file, opened from disk, laid out as a stack of **turns**:

- Each round of options is one `<section>` placed directly in `<body>`, no wrapper.
- **The newest turn goes on top.** A new round is inserted above the existing sections. Earlier turns are never reordered, renumbered, edited or deleted.
- Turn sections get ids `t1`, `t2`, `t3`…
- Each option gets a permanent id made of turn number plus letter: `1a`, `1b`, `1c`, `2a`… The id sits on the option's **outermost wrapper**, not on its badge; that way `#1b` brings the full option on screen. Ids are never reused.
- Every option displays its id in a badge the user can quote in chat ("1b").
- Every mention of an option id inside the file (turn title, option label, follow-up line, any prose) is a link: `<a class="ref" href="#1b">1b</a>`. In chat replies, write the plain id.
- Options in a turn sit next to each other in a wrapping row.
- Each turn ends with one line of 2–3 follow-up requests the user could paste back, written in plain words.
- Size each option card to its content; an explicit width is fine, `height:100%` is not.

There is no pan/zoom canvas here. The page is wide and scrolls: rows wrap on narrow windows, and a card wider than the viewport scrolls horizontally inside its row. Browser zoom gives the overview.

## Template

```html
<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Checkout header: options</title>
<style>
  :root { --paper:#efede8; --ink:#1c1b19; --muted:rgba(28,27,25,.55); --line:rgba(28,27,25,.1); --hit:#2f6fd0; }
  body { margin:0; background:var(--paper); color:var(--ink); font:14px/1.45 system-ui, sans-serif; }
  .turn { padding:40px 44px 30px; border-bottom:1px solid var(--line); scroll-margin-top:16px; }
  .turn-head { display:flex; gap:12px; align-items:baseline; margin-bottom:18px; }
  .turn-no { font:600 10px ui-monospace, monospace; padding:3px 7px; border-radius:4px; background:var(--ink); color:#fff; text-decoration:none; }
  .turn-title { font-weight:600; font-size:13px; }
  .row { display:flex; flex-wrap:wrap; align-items:start; gap:32px 24px; overflow-x:auto; }
  .opt { flex:0 0 auto; display:grid; gap:8px; max-width:100%; scroll-margin-top:16px; }
  .opt-label { display:flex; gap:8px; align-items:baseline; font-size:11px; color:var(--muted); }
  .ref { font:600 10.5px ui-monospace, monospace; padding:3px 7px; border-radius:5px; background:var(--line); color:var(--ink); text-decoration:none; }
  .opt:target > .opt-label .ref { background:var(--hit); color:#fff; }
  .card { background:#fff; border:1px solid var(--line); border-radius:10px; box-shadow:0 2px 6px rgba(0,0,0,.05); overflow:hidden; }
  .next { margin:20px 0 0; font-size:12px; color:var(--muted); }
</style>
</head>
<body>

<section class="turn" id="t2">
  <div class="turn-head"><a class="turn-no" href="#t2">2</a>
    <span class="turn-title">Variations on <a class="ref" href="#1c">1c</a></span></div>
  <div class="row">
    <div class="opt" id="2a">
      <div class="opt-label"><a class="ref" href="#2a">2a</a> Condensed, logo left</div>
      <div class="card" style="width:420px"><!-- design --></div>
    </div>
    <div class="opt" id="2b"><!-- same shape --></div>
  </div>
  <p class="next">Next: "<a class="ref" href="#2a">2a</a> with the progress bar from <a class="ref" href="#1a">1a</a>" · "make <a class="ref" href="#2b">2b</a> dark" · "three new directions"</p>
</section>

<section class="turn" id="t1"><!-- turn 1, untouched --></section>

</body>
</html>
```

The chrome of the page (badges, labels, background) stays quiet and neutral so it never competes with the designs. Each design inside a `.card` carries its own styles; scope them under the option id (`#2a .hero {…}`) so options do not leak into each other.

## Working with it

- Start the first round with three or more options, ordered from safe to adventurous (`references/claude-design/hi-fi-design.md`, "Variations").
- On feedback, add a new turn above: riffs on the picked option, combinations ("2a's layout with 1c's type"), or fresh directions. Name the source options in the turn title as links.
- Show each round: give the absolute path, render the page to PNG (`references/craft/headless-rendering.md`, 1440 wide, tall enough for the new turn) and `Read` it. For detailed options, render each card on its own as well.
- Then ask with `AskUserQuestion`: one question listing the new turn's ids as options (2–4 per question; with more, list the strongest and let the user type any id under "Other").
- When an option is chosen for real build-out, it becomes the preview in `references/authoring/preview-contract.md`.
