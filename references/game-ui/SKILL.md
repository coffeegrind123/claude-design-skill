---
name: gameuidatabase
description: Browse, search, and pull game UI reference screenshots from gameuidatabase.com and feed them to the agent as viewable images. Finds UI screens by game, by UI-element category (HUD, inventory, settings, main menu...), by genre/theme/art-style filter, by on-screen text (OCR), or by colour, then downloads the full-res images locally so the agent can SEE them. Use whenever the user wants game UI references, UI/UX inspiration, screenshots of a game's menus/HUD, "how does game X do its inventory", design examples for a UI element, or to browse/search the Game UI Database, even if they don't name the site.
allowed-tools: mcp__browser__* Bash(bash:*) Bash(cd:*) Bash(curl:*) Bash(wget:*) Bash(grep:*) Bash(sed:*) Bash(awk:*) Bash(cat:*) Bash(ls:*) Bash(mkdir:*) Bash(rm /tmp/guidb:*) Bash(file:*) Bash(wc:*) Bash(head:*) Bash(tail:*) Bash(find:*) Bash(jq:*) Bash(python3:*) Bash(date:*) Bash(pgrep:*) Bash(Xvfb:*) Bash(xdpyinfo:*) Read Write Edit
argument-hint: "[game name, UI element, genre, or search term]"
---

# Game UI Database Browser Skill

Drives **gameuidatabase.com** (Edd Coates' archive of 1,790+ games / 72,000+ UI screenshots) for an agent. The site has **no API and no LLM-friendly access** — it is a Cloudflare-challenged, server-rendered PHP site. This skill reverse-engineers its internal endpoints and tile data model so the agent can search/browse the full feature set and, above all, **pull the actual UI screenshots and view them**.

## ⛔ READ FIRST (before any browser/curl action)

1. Read [references/api-map.md](references/api-map.md) **in full** — the endpoint contract this whole skill depends on.
2. Skim [references/selectors.md](references/selectors.md) (the screen-tile `data-*` model you parse) and [references/tags.md](references/tags.md) (filter vocabulary).
3. Internalise the **two-channel rule** below. Getting it wrong is the #1 way this skill fails.

### The two-channel rule (the core architecture)

| Channel | What | How | Why |
|---------|------|-----|-----|
| **Metadata** | HTML/PHP pages (`index.php`, `gameData.php`, `search.php`, `inspector.php`) | **Browser only** (`mcp__browser__*`, see the `browser-automation` skill) | Behind a Cloudflare *managed challenge* — plain `curl`/WebFetch get HTTP 403. A real headed browser clears it once per session. |
| **Images** | full-res screenshots under `/uploads/**.jpg` | **plain `curl`/`wget`** (browser UA, no cookies) | Static image assets are **NOT** challenged. `curl` is fast and parallel; never round-trip images through the browser. |

So: **discover with the browser → parse tiles to get full-res `href` URLs → `curl` the images to disk → `Read` them to feed the UI to the agent / user.** Never `curl` an HTML page; never `Read`-via-browser a static image.

## Setup (once per session)

The browser is the `browser` MCP server (zendriver-mcp-next). Only its core tools are listed;
the rest (`get_page_info`, `wait`, `wait_for_network`, the Cloudflare tools) are called through
`mcp__browser__call_tool(name=..., arguments={...})` or as steps of `mcp__browser__batch`.

```bash
# The server always launches headed, so it needs an X display.
pgrep -x Xvfb >/dev/null || Xvfb :99 -screen 0 1920x1080x24 >/dev/null 2>&1 &
```
1. `mcp__browser__start_browser(window_size="1920x1080")`. Leave `low_memory` off: its
   `--disable-gpu` / software-WebGL flags are a bot signal Cloudflare reacts to.
2. `mcp__browser__navigate("https://www.gameuidatabase.com/index.php")`. It waits for the page
   to settle; don't add a wait after it.
3. `call_tool("is_cloudflare_challenge_present", {"timeout": 5})`. A headed browser usually
   passes with no interaction; if `present` is true, `call_tool("bypass_cloudflare",
   {"timeout": 30})`. Confirm with `call_tool("get_page_info")`: the title is the site name,
   not "Just a moment...". On `challenge_unsolved`, `screenshot()` before anything else and
   follow the browser-automation skill's Cloudflare notes; never re-navigate in a loop.

All downloads go to `/tmp/guidb/<slug>/`. Output dir is yours to name per request.

## Decision tree

```
What does the user want?
├─ Screenshots of a SPECIFIC game ........ Workflow A (gameData.php?id=) — one request, ALL screens
├─ A named UI element across games ....... Workflow B (search → screen-type → browse grid)
│   (HUD, inventory, main menu, settings, skill tree, map, dialogue, ...)
├─ By genre/theme/art-style/layout ....... Workflow C (index.php?tag=… filters, combinable)
├─ Find screens containing some TEXT ..... Workflow D (index.php?text=…  OCR search)
├─ Find screens by COLOUR ................ index.php?hex=RRGGBB&set=1  (see api-map)
├─ Just "search X" / unsure .............. Workflow E (search.php?t=  — universal entry point)
└─ Deep info on ONE screen ............... inspector.js (UI-region annotations + palette)
```

In every workflow the end is the same: **collect full-res image URLs → `fetch-images.sh` → `Read`**.

## Scripts

`.js` scripts are pasted as the `script` argument of `mcp__browser__execute_javascript` (each is a self-contained IIFE that returns `JSON.stringify(...)`; edit the `CONFIG` line at the top first). They use synchronous XHR, so the default 20 s `timeout` is plenty except for `extract-game.js` on very large games (pass `timeout=60`). The `.sh` script runs in Bash. See [references/scripts.md](references/scripts.md) for the full table; quick reference:

| Script | Channel | Purpose |
|--------|---------|---------|
| `scripts/search.js` | browser | `search.php?t=Q` → `{games, screenTypes, filters, series, textSearch}` structured results |
| `scripts/extract-game.js` | browser | `gameData.php?id=N` → every screen, **grouped into the game's category sections** (Title and Settings, Game States, Stats and Resources, Information & Extras, HUD and Overlays, Modals and Text…) + game meta |
| `scripts/scroll-grid.js` | browser | load more tiles on a screens grid (~50 per page) |
| `scripts/extract-grid.js` | browser | parse the **current** page's grid → screen tiles JSON (after navigate/filter/`scroll-grid.js`) |
| `scripts/inspector.js` | browser | `inspector.php?id=IMAGEID` → UI-region annotations + colour palette |
| `scripts/fetch-images.sh` | bash | `curl` a list of full-res URLs → `/tmp/guidb/<dir>/` for `Read` |

### Paging the screens grid (`set=1` / `scrn=` / `text=` / `hex=` / `tag=` views)
These views render ~50 tiles by script after the page loads, then append ~50 more each time the grid is scrolled to the bottom. The site scrolls `<body>`, not the window, so the `scroll` tool does nothing here. Run `scripts/scroll-grid.js` (set `PAGES`, pass `timeout=110`): it waits for the first tiles, pages, and returns `{before, after, done}`. Then run `extract-grid.js` once (it reads the whole accumulated DOM, deduped). Per-game pages (`gameData.php`) need **no** paging: `extract-game.js` gets everything in one shot.

### Video tiles
Some screens are short clips. Their tiles have `kind: "video"` and a `full` URL ending in `.mp4`; their `thumb` is a still frame from the clip. Download `thumb` for those (or pull frames from the `.mp4` with `ffmpeg` when it's installed); only `kind: "image"` `full` URLs are JPEGs you can `Read`.

## Workflow A — one game's UI screens (the common case)

1. Resolve the game id: run `scripts/search.js` with the game name → take the `gameData.php?id=N` hit. (Or the user gave a URL/id.)
2. Run `scripts/extract-game.js` (set `GAME_ID`) → all screens **grouped by category section**, each with its `full` URL and `title` (the screen's fine-grained UI-element labels). A game page carries *every* screen in one response — sections like "HUD and Overlays", "Stats and Resources", "Title and Settings", "Game States", "Information & Extras", "Modals and Text" (which sections appear depends on what's been catalogued for that game).
3. Pick the relevant screens: filter by `section` (e.g. only "HUD and Overlays" if the user wants the HUD) and/or by `title`. Write the chosen `full` URLs to a file.
4. `bash scripts/fetch-images.sh <outdir> <urlfile>` → images land in `/tmp/guidb/<outdir>/`.
5. `Read` each downloaded image so it renders for you/the user. **Lead with the visuals**, then describe patterns.

**Success criteria**: the requested game's screens are downloaded as valid JPEGs and `Read` into the conversation.

## Workflow B — a UI element across many games

1. `scripts/search.js` with the element term (e.g. `inventory`, `skill tree`, `pause menu`). The results include **SCREEN TYPE** entries → `index.php?scrn=<typeID>` (e.g. Inventory = 100). Pick the best-matching type.
2. `navigate` to `https://www.gameuidatabase.com/index.php?scrn=<typeID>` (it settles on its own).
3. `scroll-grid.js` for more than the first ~50 tiles (see "Paging the screens grid" above), then `extract-grid.js`.
4. Choose a spread of examples (vary games/art-styles), then `fetch-images.sh` → `Read`.

## Workflow C — by genre / theme / art-style / layout

1. Look up tag id(s) in [references/tags.md](references/tags.md) (e.g. Horror = 64, Pixel = 103, Radial Menu = 130). **Tags combine** for AND-filtering: `index.php?set=1&tag=64&tag=234`.
2. `navigate` to the filtered screens URL (`set=1` = screens grid) → `scroll-grid.js` (see "Paging the screens grid") → `extract-grid.js` → `fetch-images.sh` → `Read`.
   - Add `&plat=N` to constrain platform (1 PC&Console, 2 Mobile&Tablet, 3 Retro Handheld, 4 VR, 5 Playdate).

## Workflow D — find screens by on-screen text (OCR)

`navigate` to `https://www.gameuidatabase.com/index.php?text=<urlencoded>&set=1` → `scroll-grid.js` (see "Paging the screens grid") → `extract-grid.js` → `fetch-images.sh` → `Read`. (The site OCRs every screenshot; this searches that text — great for finding specific labels/strings in real UIs.)

## Workflow E — universal search

`scripts/search.js` with any query. It returns three buckets: **games** (`gameData.php?id=`), **screen types** (`index.php?scrn=`), and a **text-in-screenshots** count (`index.php?text=…&set=1`). Branch into Workflow A / B / D from the bucket that fits.

## Workflow F — verify a convention before designing it

When a design decision depends on genre convention ("do shooter menus put icons
on buttons?", "where does the play button go?", "do lobbies show the party on
the left?"), check it instead of guessing:

1. Pull a spread of 12–24 screens of that screen type from the genre's most
   popular games first. The cross-game grid (`index.php?scrn=<typeID>&tag=<genreID>&set=1`,
   main menu = `scrn=2`, shooter = `tag=1`) is alphabetical, so its first
   pages are A–C titles; start from the popular games' own pages instead
   (`gameData.php?id=N`, filtered to the screen type) and use the grid only to
   widen the spread. Pick at most two or three screens per game. When the user
   names a franchise to focus on, take every catalogued title
   of it.
2. Compose them into contact sheets (6 per sheet, 760×428 each) with Pillow and
   `Read` the sheets, not each image. Label each tile with its game.
3. State the finding as counts and examples ("text menu items carry no icons
   in Halo Infinite, Doom, Far Cry 6, BF V...; icons appear only on utility
   buttons, the key-hint footer and mobile bottom rows"), then design to it.
4. Record the finding in the project's `DESIGN.md` Decisions so it isn't
   re-litigated.
5. Cover the whole surface: a screen with tabs gets a pass per tab, each under
   its own screen type (a profile: "Game Totals and Progress", "Logs and
   History", "Challenges & Achievements", "Missions and Quests", "Daily & Timed
   Rewards", "Profile Customization"). When no category exists (account,
   sign-in, codes), search the screenshots' text with exact phrases ("redeem
   code", "sign out", "log out", "account id") and keep the popular games.

Findings that held across shooter menus (24 screens): text menu items and
buttons carry no icons; modes needing visuals use art tiles; icons appear in
icon-only utility clusters (friends, chat, settings, store), the controller
key-hint footer, and mobile bottom rows; a top tab rail with one filled active
tab; a single signal accent colour.

Findings that held across profile and career screens (140 screens): see
`craft/app-ui-feel.md` "Profile and career pages (games)"; badges as pills in 0
of 24 games, stats split into sections from a left list in 8, challenges one
period at a time with the reward in a block at the row's end in 12 of 14.

Findings that held across competitive menus (54 screens, 14 popular games):
the party and Play are one screen in 16 of 18 lobbies; only present members
get a body, open places are small "+" (no game draws empty frames); a season
pass is a horizontal track of numbered tiers (9 of 12) with checks and locks,
never pills; global leaderboards pin your own row (3 of 4); match history rows
start with the result as a coloured block and end with the map's art (4 of 4).
Server browsers with on/off filters draw them as checkboxes (4 of 4).

Further findings (FPS, MOBA and other competitive games, 150+ screens): every
season-pass tier shows the reward's picture (15 of 15) and the picked reward is
shown big (7); a match's page leads with the score as one line ("2 DEFEAT 7",
6 of 6); patch notes are never colour-coded by kind (0 of 13) and news readers
lead with art made for the post (11 of 13); stats pages chart time played as
labelled bars with the value written on each, never as heatmaps (0 of 9);
libraries of player-made content put "yours" and "browse" side by side as tabs
(7) and show items as picture cards with a side panel for the picked one.

## Rules

- **Lead with images.** This skill exists to put real UI screenshots in front of the agent/user. Download and `Read` them — don't just hand back URLs or describe from memory.
- **Browser for HTML, curl for images.** Never `curl` `index.php`/`gameData.php` (403). Never pull `/uploads/` images through the browser when `curl` works.
- **Stealth.** The server is always headed; keep `low_memory` off (its flags get Cloudflare-blocked).
- **Download full-res, not thumbs.** Use the tile `href` (full image), not `data-thumb`, when feeding the agent — thumbnails are too small to read UI detail. Use thumbs only for quick wide surveys.
- **Respect the source.** robots.txt allows browsing (`Content-Signal: ai-train=no`): use these images as **on-screen reference for design analysis**, do not present them as training data or republish in bulk. Always credit Game UI Database (Edd Coates) when surfacing images to the user.
- **Don't re-fetch.** Cache to `/tmp/guidb/`; re-`Read` from disk rather than re-downloading.
- **Pick a spread.** When sampling an element/genre across games, vary the games and art styles rather than grabbing 20 near-identical screens.
- **Verify downloads.** `fetch-images.sh` reports per-file byte size + `file` type; a 5KB "JPEG" that's actually an HTML error page means the URL was wrong — re-extract.
- **Session end**: optionally `rm -rf /tmp/guidb/*` and `stop_browser`.

## Pitfalls


- After the browser is restarted (or another tool replaced it), the next
  navigation lands on the Cloudflare page again: call `bypass_cloudflare` once
  before running any script, or the grid extract silently returns nothing.
- Grid tiles render by script after `navigate` settles; poll for
  `[data-imageid]` (up to ~15s) inside the extract script instead of
  extracting immediately.
- The browser is shared. A heavy page (a WebGL app, a game client) loaded in it
  earlier can make `navigate`/`screenshot` time out for everything after;
  `stop_browser` and `start_browser` fixes it.
See [references/api-map.md](references/api-map.md) for the full list. The ones that bite:
- `scrn=` is **overloaded**: a small id (e.g. `scrn=100`) is a *screen-type filter*; a large id (e.g. `scrn=100623`) is a *single-image permalink*. Use the value `search.js` hands you.
- `data-title` means different things per view: on `gameData.php` it's the **UI-element categories** of that screen; on the `set=1` screens grid it's the **game name + link**. `extract-game.js` and `extract-grid.js` handle each correctly.
- `inspector_OCR.php` 404s for screens with no OCR layer — that's normal, not an error.
- The screens grid renders 50 tiles at a time and grows as `<body>` is scrolled; the window never scrolls. Use `scroll-grid.js`, then `extract-grid.js`.
- Video tiles (`kind: "video"`) link an `.mp4`; download their `thumb` instead.
- Cloudflare clearance is bound to this container's IP + the browser's UA; you cannot reuse it from `curl` for HTML. (Doesn't matter — images don't need it.)
