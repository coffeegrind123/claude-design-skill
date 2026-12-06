# Hosted Claude Design → Claude Code: tool and format mapping

The hosted Claude Design product runs inside its own editor: a live preview
pane, a streaming component format, a background verifier and export
dialogs. None of that exists here. This skill keeps the product's design
discipline and maps every hosted mechanism onto Claude Code's own tools.

## Output format

| Hosted | Here |
|---|---|
| Design Components (`Name.dc.html`: template + logic class + props, assembled by the host's runtime) | **Plain, self-contained HTML**: `Name.html` with its own `<head>`, `<style>`, and `<script>`. It must open from disk in a browser with nothing else running. |
| Inline-styles-only rule (exists so the host can stream paint) | Not required. Use a `<style>` block with CSS custom properties for tokens; keep tokens in one place so a preview contract can be diffed. |
| `{{ hole }}` templates, `<sc-for>`, `<sc-if>`, `DCLogic` | Plain DOM, or React 18 + Babel standalone for stateful prototypes (`react-babel.md`). |
| `<dc-import>` child components | Split into separate files only when the user asks for reusable parts; otherwise one file. |
| `<x-import>` of a starter component | Web components (`.js`): a normal `<script src>` next to the page; works from `file://`. JSX: paste the component into an inline `<script type="text/babel">` block, because Babel's `src` fetch is blocked on `file://` (CORS) and fails silently; `src=` works only when the folder is served over http. See `references/claude-design/starter-components.md`. |
| Host Tweaks overlay (props with editors) | An in-page tweaks panel: the `tweaks-panel.jsx` starter when present, else `tweaks-protocol.md`. |
| Canvas mode (`design_doc_mode`, host pan/zoom) | A wide page the user scrolls; `options.md` gives the layout. |
| `support.js`, comment anchors, `<mentioned-element>`, edit-override styles | Do not exist. Ignore any instruction about them. |

## Tools

| Hosted tool | Claude Code |
|---|---|
| `read_file`, `list_files`, `grep` | `Read`, `Glob`, `Grep` |
| `write_file`, `str_replace_edit`, `dc_write`, `dc_*_str_replace` | `Write`, `Edit` |
| `copy_files`, `delete_file` | `Bash` (`cp`, `rm`) |
| `view_image`, `image_metadata` | `Read` (images), `file` / `python3` (dimensions) |
| `run_script` | `Bash` running `node` or `python3`; also for random picks (font/colour lottery) |
| `update_todos` | `TodoWrite` |
| `ask_user` | `AskUserQuestion`: up to 4 questions per call, 2–4 options each; "Other" is added automatically. Ask a full opening round in 1–3 calls. For "which of these candidates", build the candidates as files, render them, then ask. |
| `read_skill_prompt` | `Read` the matching `references/claude-design/<name>.md` |
| `copy_starter_component` | `cp` from this skill's `starter-components/` folder into the project (see `starter-components.md`); when the folder is absent, use the fallback named there |
| `show_to_user`, `show_html` | Give the absolute path, and render it to PNG and `Read` the PNG so the user sees it in the conversation |
| `save_screenshot`, `multi_screenshot`, `screenshot`, `snapshot_element` | Headless Chrome, following `references/craft/headless-rendering.md`; or the `browser` MCP tools (`navigate` to `file://…`, `screenshot`) when connected |
| `eval_js`, `eval_js_user_view`, `get_webview_logs` | Headless Chrome with `--enable-logging=stderr --v=0`, or the `browser` MCP `execute_javascript`; read console errors from its output |
| `ready_for_verification` + background verifier | Verify step: render, read console errors, fix; then a `Task` subagent reviews against the craft docs and reports problems |
| `gen_pptx` | `python-pptx` (or `pptxgenjs` through `npx`) via `Bash`; see `export-as-pptx-*.md` |
| `super_inline_html`, `bundle_project` | An inlining script (see `save-as-standalone-html.md`) |
| `show_pdf_export_dialog` | Headless Chrome `--print-to-pdf`, or tell the user to print from their browser (see `save-as-pdf.md`) |
| `present_fs_item_for_download`, `get_public_file_url` | Give the absolute path (zip with `Bash` when it is a folder). Never upload anywhere. |
| `web_search`, `web_fetch` | `WebSearch`, `WebFetch` |
| `github_*` | `gh` (`gh api repos/…/contents/…`, `gh repo clone`) |
| `local_*` | The project and any folder the user names, through the normal file tools |
| `fig_*` (Figma files), `.napkin` sketches | Not available. Ask for exports (PNG/SVG) or screenshots instead. |
| `get_comments`, `resolve_comments`, `snip`, `set_project_title`, `connect_github`, `tool_search` | Not available; nothing to do. |
