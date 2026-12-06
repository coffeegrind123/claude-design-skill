# Web research

**When to use:** the user wants findings based on current, real sources rather
than prior knowledge: market or competitor scans, "what's the state of X",
data for a report or deck, fact-checking claims before they go into a design.

Research with `WebSearch` and `WebFetch` before designing anything.
(`WebFetch` only takes full URLs with a scheme, can't pass logins, and
returns a model-processed summary. For a page you need verbatim, or a GitHub
file, use `gh` or `curl` via `Bash` instead.)

## Method: go wide, then synthesise

- **Search many times.** At least four searches, typically up to ten, and
  more if new queries keep turning up new facts. Stop when they stop.
  A single search stakes everything on your first wording.
- **Vary the queries.** Break the request into concrete sub-questions;
  specific beats broad. Attack the important ones from several directions:
  other terms, other kinds of source (official docs, filings, papers,
  trade press, forums). Keep queries short.
- **Read a lot.** Fetch many results, not only the top one. Go to the
  primary source behind a hit (the paper, the filing, the announcement, the
  docs) instead of someone's summary of it. Extract specifics: figures,
  dates, names, exact wording.
- **Cross-check every figure the conclusion depends on** against
  independent sources. When they disagree, report the disagreement; don't
  average it or quietly pick one.
- **Keep a trail** as you go: which source said what, with its URL and
  date.

## Honesty in the deliverable

- Every substantive claim carries an inline link to where it came from.
- Put a date on cited material ("per the 2025 annual report"). An old number shown as
  current is worse than none.
- Mark what the sources establish versus what you infer from them.
- When evidence is thin or contradictory, the report says so plainly. A gap
  dressed up as confidence is the failure to avoid.
- Quote sparingly and briefly; put findings in your own words and cite
  sources with links.

## Deliverable

Unless the user asks for something else: a single-file HTML research report,
designed like an editorial broadsheet. Key takeaways at the top, then each
finding with its evidence, then a linked list of sources. Strong
typographic hierarchy (`references/craft/typography-hierarchy-editorial.md`),
pull quotes for the headline numbers, and charts only where the data
justifies one. Render it and check it before handing over the absolute path.
