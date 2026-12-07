# Depth and layering: why a design "feels flat" and how to fix it

"It feels flat" is among the most common reactions to a first draft of a dark,
product-style UI (launchers, dashboards, game front ends, media apps). Flatness
comes from every surface being one fill with one hairline border. The fix is
layering, done with a small, consistent recipe, not with louder colour.

## The recipe

Use all of these together; each alone is weak.

1. **A real backdrop.** Photography, product shots or in-product art behind the
   UI, with a scrim where text sits. Keep the art's own colour, lightly
   desaturated and darkened (`filter: saturate(.75) brightness(.7)`). Don't
   recolour it into the palette with `mix-blend-mode: color` or a hue overlay:
   it turns every image into a monochrome wash that users read as "the colour
   scheme is wrong".
2. **Frosted surfaces.** Panels are the surface colour at 70–90% over
   `backdrop-filter: blur(12–20px) saturate(1.2)`, with a vertical gradient from
   a slightly lighter top (`s2`) to the base (`s1`).
3. **A top highlight on every raised surface.**
   `box-shadow: inset 0 1px 0 oklch(1 0 0 / .09)`. This single line does more
   than any border.
4. **Two-part shadows.** A tight contact shadow plus a large soft one, tinted
   toward the background hue, never pure black:
   `0 1px 2px oklch(.05 .02 260 / .5), 0 24px 48px -16px oklch(.04 .02 260 / .85)`.
5. **A lit primary button.** Vertical gradient light → accent → darker accent,
   an inner top highlight, an inner bottom shade
   (`inset 0 -3px 0 oklch(0 0 0 / .15)`), and a soft glow of the accent
   underneath (`0 12px 30px -10px color-mix(in oklch, var(--accent) 45%, transparent)`).
6. **Recessed wells for grouped controls** (tab strips, segmented controls,
   inputs). A well sits one step darker than its container, with an inner
   shadow and a faint bottom highlight. It should be neither pitch black
   (looks like a hole cut in the UI) nor raised to match its container (it
   disappears into the bar).
7. **Film grain.** A fixed SVG `feTurbulence` noise layer at 5–7% opacity,
   `mix-blend-mode: overlay`, breaks up large flat fills.
8. **Surface steps, not borders.** Three surface levels (`s1`, `s2`, `s3`)
   express height. Borders are the line colour mixed down to 35–45% alpha.

## Neutrals

Tint neutrals slightly (chroma under 0.02) and keep them cool or neutral by
default. Warm-tinted neutrals combined with an amber accent and warm imagery
read as a "sandy haze". Offer temperature as part of the palette axis
(`live-variants.md`) rather than committing to warm.

## Rounding

Sharp 0–4px corners on everything read as harsh in this kind of UI, and
users often ask for "smoother edges". Default scale: surfaces 20px, cards 15px,
rows and inputs 12px, small tags 6px, buttons, tabs, chips and avatars
fully round. Users who ask for "rounder" usually settle about 15% below their
first overshoot, so step in small increments.

## Check

Render at 1440 and 390 and look for any surface that is one flat colour with a
hairline border. Each panel, button and tile should show at least a highlight
and a shadow; the page should show at least backdrop, frost and grain.
