# HTML email

**When to use:** the user wants an email design (newsletter, announcement, receipt, onboarding mail) that can actually be sent.

The deliverable is one self-contained `.html` file that survives real mail clients. A mail client is not a browser. Gmail, Outlook and Apple Mail each remove or rewrite a different set of features, and what follows is the subset that survives all three. Where a rule contradicts normal web habits, the rule wins.

## Layout and styling

- Lay out with nested tables, each one `<table role="presentation" cellpadding="0" cellspacing="0" border="0">`. Never flexbox, grid, floats or positioning. One centred wrapper table, at most 600px wide, single column; rows stacked vertically break far less often than columns placed next to each other.
- Put each style inline, on the element it affects. A `<style>` block in `<head>` may carry only what cannot be inlined (media queries, dark-mode adjustments), and some clients discard that block, so the message has to look right with inline styles only.
- No JavaScript (every client strips it), no external stylesheets, no web fonts. Stick to fonts every client has: Arial, Helvetica, Georgia, Verdana, Tahoma or `'Courier New'`, with a generic family at the end of each stack.
- Make the visual design from coloured cells, borders, spacer cells and type, not images. Local project files won't exist for recipients, and nothing here hosts images. When a picture is unavoidable, put in a clearly labelled placeholder cell carrying alt text, and ask the user to point it at an image hosted on `https://` before the send.
- Make buttons bulletproof: the colour and rounding live on a padded `<td>` (`bgcolor` plus inline `border-radius`), and the `<a>` inside is `display:block` with its own inline colour. Never an image button, never a styled `<button>`.

```html
<table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center">
  <tr>
    <td bgcolor="#1f5f4a" style="border-radius:6px;">
      <a href="https://example.com/start" style="display:block;padding:14px 28px;font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:20px;color:#ffffff;text-decoration:none;font-weight:bold;">Get started</a>
    </td>
  </tr>
</table>
```

## Client quirks

- Outlook on Windows renders with Word: set explicit widths on every table and cell, pin line heights with `mso-line-height-rule:exactly`, and put Outlook-only fixes inside `<!--[if mso]> ... <![endif]-->` conditional comments.
- Gmail clips a message past roughly 100 KB of HTML. Stay well below that.
- Declare both schemes with `<meta name="color-scheme" content="light dark">`. Clients invert colours in dark mode, so steer clear of pure `#000` or `#fff` backgrounds and check how text reads on mid-tone fills.

## Deliverability and accessibility

- The first element in `<body>` is a hidden preheader of about 85 characters; clients show it beside the subject line.
- `lang` on `<html>`, alt text on every image, real `<a href>` targets (no dead `#` links).
- Anything marketing-shaped gets a footer with a plausible unsubscribe line and a postal address.

## Check and deliver

Render it at 600px wide with headless Chrome (`references/craft/headless-rendering.md`; add the 87 px compensation to the height) and `Read` the PNG. Confirm there are no `<script>` tags, no `<link rel="stylesheet">`, no relative image paths, and check the file size (`wc -c`) against the Gmail limit. Give the user the absolute path and say that the file is send-ready HTML they can paste or import into their email tool.
