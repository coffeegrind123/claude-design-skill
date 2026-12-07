# image-slot.js

`<image-slot>`: an image placeholder the viewer fills by dropping a file on
it or clicking to pick one. The choice and its framing are saved in
`localStorage`, so they survive a reload. Plain JavaScript, no dependencies,
works from `file://` and http.

```html
<style>image-slot:not(:defined) { visibility: hidden; }</style>

<image-slot id="hero" placeholder="Hero photo" shape="rounded" radius="20" height="450"></image-slot>
<image-slot id="avatar" placeholder="Avatar" shape="circle" width="120" height="120"></image-slot>
<image-slot id="team" src="team.jpg" shape="rounded"></image-slot>

<script src="image-slot.js"></script>
```

## Attributes

| Attribute | Default | Effect |
|---|---|---|
| `id` | required for saving | Storage key part; give every slot a distinct id |
| `placeholder` | `Image` | Label in the empty state (also the image `alt` unless `alt` is set) |
| `shape` | `rect` | `rect`, `rounded`, `circle`, `pill` |
| `radius` | `16` for `rounded` | Corner radius (number = px, or any CSS length) |
| `src` | none | Initial image; a viewer's image replaces it until removed |
| `fit` | `cover` | `cover` or `contain` |
| `width`, `height` | fill the parent | Number = px, or any CSS length |
| `storage-key` | `image-slot:<path>#<id>` | Override the localStorage key |
| `locked` | off | No picking, dropping, panning or controls (final deliverables) |
| `alt` | placeholder | Alt text |

Sizing: with no size the slot fills its parent (`width/height: 100%`); when
the parent has no height it falls back to full width at 3:2 (1:1 for
`circle`). `height` alone keeps full width; `width` alone keeps 3:2. Plain
CSS sizing (`style="aspect-ratio:16/9;height:auto"`) also works.

## Behaviour

- **Empty:** diagonal stripes, monospace label, live `W × H` size, and a
  "drop an image or click" hint on hover. Click or Enter opens the file picker.
- **Drop / pick:** image files (and image URLs dragged from another page)
  fill the slot. Files are downscaled to at most 1600px on the long side and
  stored as WebP (JPEG over white where the browser can't encode WebP).
- **Quota:** if storage is full it retries at 1200, 900 and 640px; if
  nothing fits, the image is still shown and a note says it was not saved.
- **Hover controls:** Replace and Remove (Remove restores `src` or the
  placeholder and deletes the saved entry). Hidden in print.
- **Reframe:** drag the image to pan along whichever axis overflows;
  double-click recentres. The `object-position` is saved too, including for
  `src` images.
- Animated GIFs are stored as their first frame.

## API

- `setFile(file)` → `Promise<boolean saved>`, `setUrl(url)`, `clear()`
- `position` (get/set, `"x% y%"`), `currentSrc`, `storageKey`
- Event `imageslotchange` (bubbles): `detail { id, src, position, saved }`
- Styling: `--slot-bg`, `--slot-stripe`, `--slot-fg`, `--slot-accent`,
  `--slot-control-bg`, `--slot-control-fg`; parts `frame`, `placeholder`,
  `image`, `controls`.

## Verified (Chrome headless + Playwright, `file://` and http)

- Click-to-pick a 3000×1500 PNG → saved as `image/webp` 1600×800 (16 KB).
- Synthetic drop of a 1200×2400 PNG saved and shown in a circle slot.
- Dragging 60px on a wide image moved framing to `0% 50%`, saved.
- Reload restored both images and the framing.
- Remove deleted the key and restored the placeholder.
- With localStorage filled to quota, a 1600×1000 noise image was shown with
  "Shown, not saved: browser storage is full." and no exception.
- No console errors on either origin.
