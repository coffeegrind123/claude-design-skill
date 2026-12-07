# three-d-stage.js: 3D object viewer and exporter

Original, MIT-licensed replacement for the 3D stage starter. A
`<three-d-stage>` custom element in plain JavaScript (one classic
`<script>`), no build step. Works from `file://` and http.

It owns the renderer, studio lighting (hemisphere + key/fill/rim), a soft
ground shadow, OrbitControls, an auto-framing camera, resize handling, and
a toolbar: **Reset view**, **OBJ + MTL**, **GLB**.

## Minimal page

Put the pinned import map from `references/claude-design/3d-object.md` in
`<head>` first. The element imports `three` and `three/addons/...` through
it, so the page keeps one SRI-checked copy of three.js.

```html
<style>body{margin:0} three-d-stage:not(:defined){visibility:hidden}</style>
<three-d-stage name="mug" autorotate></three-d-stage>
<script src="three-d-stage.js"></script>
<script type="module">
  const stage = document.querySelector('three-d-stage');
  const { THREE } = await stage.ready;
  const mug = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.1, 48),
                              new THREE.MeshStandardMaterial({ color: '#d97757', name: 'glaze' }));
  body.name = 'body';
  body.position.y = 0.05;
  mug.add(body);
  stage.setObject(mug);
</script>
```

Model in metres, y-up, centred on the origin. There is no environment map:
keep metalness around 0.3 and carry metal with a brighter base colour.

## API

**Attributes**
- `name`: export file basename (default `model`).
- `background`: CSS colour (default `#efe9df`), or `transparent`.
- `autorotate`: present to spin; a number sets the speed (default 1.5).
- `toolbar="none"`: hide the toolbar.

All are live except `name`, which is read at export time. The element
defaults to `width: 100%; height: 100vh`; size it with ordinary CSS.

**Properties and methods**
- `ready`: Promise of `{ THREE, scene, camera, renderer, controls, stage }`.
  Rejects (and shows the message in the element) when three.js can't be
  imported, for example with no import map.
- `setObject(object3d)`: replaces the shown object, turns on shadows for
  its meshes, puts the ground at its lowest point, scales lights and the
  shadow camera to its bounds, and frames it. Safe to call before `ready`
  settles (it is queued).
- `frame()`: re-fit the camera to the object (3/4 view, fits both the
  vertical and horizontal field of view).
- `exportOBJ()` → `{ obj, mtl }` strings; `exportGLB()` → ArrayBuffer.
- `downloadOBJ()`, `downloadGLB()`: what the toolbar buttons call.
- `object`, `scene`, `camera`, `renderer`, `controls`, `THREE`.
- Events: `ready`, and `export` with `detail { format, files }`.

**Export details**
- OBJ + MTL are two downloads (`<name>.obj`, `<name>.mtl`). The OBJ starts
  with `mtllib <name>.mtl` and a comment line per material (Kd, roughness,
  metalness), so colours survive even if the MTL is lost.
- MTL per material: `Kd` (linear RGB, as Blender reads and writes it),
  `Ks`, `Ns` from roughness, `Ke`, `d`, `Pr`/`Pm` (PBR extension), `illum 2`.
- Unnamed or duplicate-named materials get unique names (`material_3`,
  `glaze_2`) for the export only; your materials are left unchanged.
- The exporters load on first use from the import map
  (`three/addons/exporters/OBJExporter.js`, `GLTFExporter.js`).

## Verified behaviour

Chrome 158 headless with `--enable-unsafe-swiftshader --use-angle=swiftshader`
(with `--disable-gpu` the canvas stays empty), Playwright 1.65, a
4-mesh mug (3 materials, one unnamed), `file://` and `http://localhost`:

- `THREE.REVISION` 184 from the pinned import map on both origins; no
  console errors or warnings (one favicon 404 over http).
- Rendered and framed (screenshot read; centre pixel is the mug colour),
  with a soft ground shadow. Ground at y = min.y.
- **GLB** button: Playwright download event `mug.glb`, 99,120 bytes,
  magic `glTF`, version 2. Re-imported with three's `GLTFLoader.parseAsync`:
  meshes `body, base, lining, handle`; materials `glaze #d97757`,
  `inner #f3ece0`, `material_3 #d97757`.
- **OBJ + MTL** button: two download events, `mug.obj` (2,273 vertices,
  `o`/`usemtl` per mesh) and `mug.mtl` (3 `newmtl` blocks).
- Material names restored after both exports.
- Resize 1000×700 → 600×800: drawing buffer 600×800, aspect 0.75, object
  still framed.
- Setting `autorotate` and `background` at runtime took effect (camera
  moved, background `#202020`).
- No import map: `ready` rejects and the element shows
  "three-d-stage could not import three.js (Failed to resolve module
  specifier 'three' ...). Add the pinned three.js import map ...".
- Headless SwiftShader renders slowly (about 2 to 14 fps here), so
  autorotation looks choppy in headless captures only.
