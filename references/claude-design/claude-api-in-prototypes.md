# Calling Claude from a prototype

**When to use:** a prototype needs live model output (generated copy, a chat, summarising user input, an agent using page functions as tools).

## The interface

Write the prototype against one async function, `window.claude.complete`:

```js
const reply = await window.claude.complete('Suggest three names for a reading app.');

const reply2 = await window.claude.complete({
  system: 'You write UI microcopy. Answer in one short line.',
  messages: [{ role: 'user', content: 'Empty state for a saved-articles list' }],
});
```

It takes either a prompt string or a Messages API request body, and resolves to the reply's text. Defaults: model `claude-haiku-5-5`, `max_tokens` 1024 (capped at 32000). The body may also carry `model`, `system`, `tool_choice` and `tools`. Each tool is a normal tool definition plus a `run: async (input) => string` function; the helper executes the calls in the page and loops until the model stops asking for tools, with at most 8 model calls. A `run` that throws is sent back to the model as an error result. No streaming.

Some hosts inject this function. A page opened from disk has nothing, so include the shim below; it does nothing when a host already provides `window.claude`. Background: `references/authoring/calling-claude.md`.

## The shim

```html
<script>
(() => {
  if (window.claude && window.claude.complete) { return; }

  const KEY_STORE = 'prototype.anthropicKey';
  const MAX_CALLS = 8;

  function apiKey() {
    let key = localStorage.getItem(KEY_STORE);
    if (!key) {
      key = (prompt('Anthropic API key (kept in this browser only)') || '').trim();
      if (key) { localStorage.setItem(KEY_STORE, key); }
    }
    if (!key) { throw new Error('No API key supplied'); }
    return key;
  }

  async function complete(input) {
    const req = typeof input === 'string'
      ? { messages: [{ role: 'user', content: input }] }
      : input;
    const runners = {};
    const tools = (req.tools || []).map(({ run, ...def }) => { runners[def.name] = run; return def; });
    const body = {
      model: req.model || 'claude-haiku-5-5',
      max_tokens: Math.min(req.max_tokens || 1024, 32000),
      messages: [...req.messages],
    };
    if (req.system) { body.system = req.system; }
    if (tools.length) { body.tools = tools; }
    if (req.tool_choice) { body.tool_choice = req.tool_choice; }

    for (let call = 0; call < MAX_CALLS; call++) {
      const res = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-api-key': apiKey(),
          'anthropic-version': '2026-10-21',
          'anthropic-dangerous-direct-browser-access': 'true',
        },
        body: JSON.stringify(body),
      });
      const msg = await res.json();
      if (!res.ok) { throw new Error(msg.error ? msg.error.message : 'HTTP ' + res.status); }
      if (msg.stop_reason === 'refusal') { throw new Error('The model declined this request'); }

      const text = msg.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
      if (msg.stop_reason !== 'tool_use') { return text; }

      // Send the assistant turn back unchanged, then every tool result in one user turn.
      body.messages.push({ role: 'assistant', content: msg.content });
      const results = await Promise.all(msg.content.filter((b) => b.type === 'tool_use').map(async (use) => {
        try {
          return { type: 'tool_result', tool_use_id: use.id, content: String(await runners[use.name](use.input)) };
        } catch (err) {
          return { type: 'tool_result', tool_use_id: use.id, content: String(err && err.message || err), is_error: true };
        }
      }));
      body.messages.push({ role: 'user', content: results });
    }
    throw new Error('Stopped after ' + MAX_CALLS + ' model calls');
  }

  window.claude = { complete };
})();
</script>
```

## Rules

- **Never write a key into the file.** The shim asks once and keeps it in the browser's `localStorage`. Tell the user the key is readable by anything running on that page, so this is for local prototypes only, and that calls bill their account.
- Only client tools with a `run` function. Server tools (web search and the like) are not supported by this helper.
- Use `claude-haiku-5-5` unless the user asks for more capability; then `claude-sonnet-5-5`. Keep the haiku/sonnet families for prototype calls.
- Design the waiting and failure states: a loading indicator while a call runs, a readable error with a retry, and a fallback (canned sample output) so the prototype still demonstrates its flow with no key or no network.
- Keep calls user-triggered and few. Do not fire a request on every keystroke or render; debounce, and cache results in state.
- Verify with a real call when the user has supplied a key; otherwise verify the fallback path renders and say that the live path was not exercised.
