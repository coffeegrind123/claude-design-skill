# Hand a design off for implementation

**When to use:** the design is settled and the user wants it built in a real
codebase: "hand this off", "write it up for the devs", "prepare this for
implementation", "make a spec Claude Code can build from".

The user is already in Claude Code, so there is no export step. The handoff
is a self-contained package written to disk: a spec, the HTML references and
the assets. A later implementation session (this user's, a teammate's, or a
fresh Claude Code session with no memory of this conversation) builds from it
alone.

## Where it goes

Name the folder after the feature: `design_handoff_<feature>/`
(`design_handoff_onboarding_flow`, `design_handoff_settings_redesign`).

- If the target codebase is the current repo, or the user names one, put it
  where that repo keeps design or planning material (`docs/design/`,
  `context/`, `design/`), or at the repo root when nothing fits. Look before
  choosing.
- Otherwise put it beside the design files in the current project.

## Steps

1. Create the folder.
2. Write `README.md` with the structure below.
3. Copy in the HTML prototypes and everything they load (JSX, CSS, fonts,
   images, icons), keeping relative paths working. Open the copied entry
   file from its new location (render it per
   `references/craft/headless-rendering.md`) to confirm nothing broke.
4. Give the user the folder's absolute path. If it will travel outside the
   repo, also zip it with `Bash`
   (`cd <parent> && zip -r design_handoff_<feature>.zip design_handoff_<feature>`)
   and give that path.
5. Ask whether they want screenshots of each screen included. Don't add them
   unasked; when wanted, render PNGs into `screenshots/` and list them in the
   README.

## README.md structure

```markdown
# Handoff: <Feature name>

## Overview
What the design is for and what it lets the user do.

## About these files
The files here are design references built in HTML: prototypes of the
intended look and behaviour, not production code to paste in. The job is to
rebuild them in the target codebase using its existing stack, components and
patterns (React, Vue, SwiftUI, native ...). If there is no codebase yet,
choose the framework that best fits the project and build there.

## Fidelity
One of:
- High fidelity: final colours, type, spacing and interactions. Match it
  pixel for pixel using the codebase's existing libraries.
- Low fidelity: wireframes for structure and flow. Follow the layout and
  behaviour; take styling from the codebase's design system.

## Screens / views
Per screen:
- Name, and purpose (what the user does here)
- Layout: grid or flex structure, direction, widths, heights, margins,
  padding
- Components, each with position and size; colours (exact hex for hi-fi);
  type (family, size, weight, line-height, letter-spacing); radius, shadow,
  border; hover, active and focus states; exact copy

## Interactions & behaviour
Click targets and navigation; animations and transitions (duration, easing,
properties); hover; loading; empty and error states; form validation rules;
responsive behaviour.

## State
State variables needed, what changes them, and any data to fetch.

## Design tokens
Every value used: colours (hex), spacing scale, type scale, radii, shadows.
If the design came from a DESIGN.md, point to it and list any overrides.

## Assets
Each image, icon and font: what it is, where it came from, licence notes.

## Files
Each file in this folder and which screen or part it holds.
```

## Rules

- **Be exact.** The implementer works from these numbers: real hex values,
  pixel sizes, font weights and easing curves, not "large" or "soft blue".
- **Say up front that the HTML is a reference** to be rebuilt in the target
  stack (or the best-fitting one if none exists), never shipped as is.
- **The README must stand on its own.** Someone who never saw this
  conversation should be able to build the design from it plus the files.
  Restate decisions made in conversation (chosen tweak values, rejected
  options worth avoiding) rather than referring to them.
- If the design uses a brand's assets and the target codebase already has
  that brand's system, say to use the codebase's versions.
- If the target repo is known, read enough of it to name its real
  equivalents (its Button, its token file, its routing) in the relevant
  sections. That turns the spec into a mapping, which is what the
  implementer needs.
