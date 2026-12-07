# 3D object

**When to use:** the user wants a 3D model they can orbit, inspect and download (OBJ + MTL or GLB), built with three.js.

## Page shell

The page is plain HTML with ordinary `<script>` tags: an import map in `<head>`, a viewer, and one module script that builds the model.

Put this import map in `<head>` ahead of every `<script type="module">`, and load three.js through nothing else. Keep the versions, URLs and hashes exactly as written, load no second copy of three.js, and import no addon beyond these three: the map is a closed set on purpose, so anything else fails to resolve instead of loading unchecked.

```html
<script type="importmap">
{
  "imports": {
    "three": "https://unpkg.com/three@0.184.0/build/three.module.js",
    "three/addons/controls/OrbitControls.js": "https://unpkg.com/three@0.184.0/examples/jsm/controls/OrbitControls.js",
    "three/addons/exporters/OBJExporter.js": "https://unpkg.com/three@0.184.0/examples/jsm/exporters/OBJExporter.js",
    "three/addons/exporters/GLTFExporter.js": "https://unpkg.com/three@0.184.0/examples/jsm/exporters/GLTFExporter.js"
  },
  "integrity": {
    "https://unpkg.com/three@0.184.0/build/three.module.js": "sha384-8FCZ1eVO6it4+pbec2aDtnTrwjWXZLJRC+MAGCIPDgsYnUrl/E0A2YlF8ioMKI/J",
    "https://unpkg.com/three@0.184.0/build/three.core.js": "sha384-dw2ooPewaEIrAgl6oFDBmmBWCE9oW9LxRGcfwZ0hLvEprzo202wXl7vCYHRlSnOT",
    "https://unpkg.com/three@0.184.0/examples/jsm/controls/OrbitControls.js": "sha384-4rziNxOBZKQ69i+w+f89KJ55TCYquwchVbByQwmaOeIOXdOU2PLDn3kOfXHwIJC9",
    "https://unpkg.com/three@0.184.0/examples/jsm/exporters/OBJExporter.js": "sha384-nbwtoZENJD3Vq+ACK0CuGQdPMuDWHkamC2KJD70EV5nfg6jQjfppKOea07YJN+N3",
    "https://unpkg.com/three@0.184.0/examples/jsm/exporters/GLTFExporter.js": "sha384-VofkvpG6HERhFCYbsUOHeNXBCqID2nfqkQqnVzE1jc/oPcz+qJ13ADdXH08hE+cQ"
  }
}
</script>
```

### With `<three-d-stage>`

```bash
cp <skill>/components/three-d-stage.js <project>/three-d-stage.js
```

`<skill>` is this skill's own folder; the API is in `components/three-d-stage.md`. The stage supplies everything around the model: renderer, studio lighting, ground shadow, orbit controls, auto-framed camera, resize handling, and a toolbar with Reset view, OBJ + MTL and GLB. It imports three.js through the import map above, so the map must come first. Load it with a classic `<script src="three-d-stage.js">`, then write only the module that builds the model and hands it over (`const { THREE } = await stage.ready; ... stage.setObject(group)`). Attributes: `name` (export file basename), `background` (a colour or `transparent`), `autorotate` (a number sets the speed), `toolbar="none"`. The element defaults to the full window height; size it with ordinary CSS. It names unnamed or duplicate materials uniquely in the export and writes an MTL with real colours. The stage has no environment map, so high metalness renders near-black: keep metalness around 0.3–0.4 and carry the metal look with a brighter base colour.

### Hand-rolled viewer

When you need lighting or controls the stage doesn't offer, write the viewer yourself with the same import map (sketch; adjust lights and framing to the object):

```js
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { OBJExporter } from 'three/addons/exporters/OBJExporter.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';

const NAME = 'lamp';
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
document.body.prepend(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color('#efe9df');
const camera = new THREE.PerspectiveCamera(35, 1, 0.01, 100);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;

scene.add(new THREE.HemisphereLight('#ffffff', '#b9b2a6', 1.2));
const key = new THREE.DirectionalLight('#ffffff', 2.2);
key.position.set(2, 4, 3);
key.castShadow = true;
scene.add(key);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(20, 20), new THREE.ShadowMaterial({ opacity: 0.18 }));
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

const model = buildModel();          // your THREE.Group of named parts
scene.add(model);

function frame(obj) {                // fit the camera to the object's bounds
  const box = new THREE.Box3().setFromObject(obj);
  const c = box.getCenter(new THREE.Vector3());
  const d = box.getSize(new THREE.Vector3()).length() / 2 / Math.sin(THREE.MathUtils.degToRad(camera.fov / 2));
  camera.position.copy(c).add(new THREE.Vector3(0.6, 0.45, 1).normalize().multiplyScalar(d));
  controls.target.copy(c);
  camera.near = d / 100;
  camera.far = d * 100;
  camera.updateProjectionMatrix();
}
function resize() {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();
frame(model);
renderer.setAnimationLoop(() => { controls.update(); renderer.render(scene, camera); });

const save = (blob, file) => Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: file }).click();
function exportObj() {
  save(new Blob([`mtllib ${NAME}.mtl\n` + new OBJExporter().parse(model)]), `${NAME}.obj`);
  const mats = new Set();
  model.traverse(o => o.isMesh && mats.add(o.material));
  const mtl = [...mats].map(m => `newmtl ${m.name}\nKd ${m.color.r.toFixed(4)} ${m.color.g.toFixed(4)} ${m.color.b.toFixed(4)}\nd ${m.opacity}\n`);
  save(new Blob([mtl.join('\n')]), `${NAME}.mtl`);
}
async function exportGlb() {
  save(new Blob([await new GLTFExporter().parseAsync(model, { binary: true })]), `${NAME}.glb`);
}
```

Wire `exportObj` and `exportGlb` to two small toolbar buttons. `OBJExporter` writes `o <mesh name>` and `usemtl <material name>` lines; the MTL file (which three.js does not generate) supplies the colours. `preserveDrawingBuffer` keeps the last frame readable for screenshots. More three.js technique: `references/skills/threejs/SKILL.md`.

## Modelling rules

Build the model in code as a `THREE.Group` of named parts.

- Compose primitives first (`BoxGeometry`, `CylinderGeometry`, `SphereGeometry`, `TorusGeometry`, `LatheGeometry`, `ExtrudeGeometry` from a `Shape`) and drop to raw `BufferGeometry` only when they can't express a form. Real objects break down into many more primitives than you'd expect.
- Give each mesh and each material a name (`"hull"`, `"walnut"`, `"brass"`). The OBJ writes them as its `o` / `usemtl` lines and the GLB as node names; without them the download is an anonymous soup of triangles in Blender.
- `MeshStandardMaterial` only, from a small shared palette of 3–5 materials, with roughness and metalness chosen on purpose. Textures don't survive OBJ export, so get detail from geometry and colour, not textures.
- Real-world metres, y-up, centred on the origin, with the base resting at the lowest y. Push faces that would be coplanar apart by about 0.001 so nothing z-fights.
- Curved feature surfaces need enough segments to look smooth full-screen (32 or more radial segments); don't spend triangles on surfaces nobody sees.

## Formats

OBJ + MTL is the universal option (geometry plus per-material colour). GLB keeps the part hierarchy and PBR materials and imports cleanly into Blender, Maya, Cinema 4D, Unity and Unreal. Those are the two formats on offer: if the user asks for FBX, USDZ or STEP, say plainly that the page exports OBJ + MTL and GLB.

## Iterate on the silhouette

Render the page to PNG with headless Chrome (WebGL needs SwiftShader in headless mode) and `Read` it:

```bash
google-chrome --headless=new --no-sandbox --enable-unsafe-swiftshader --hide-scrollbars \
  --virtual-time-budget=5000 --window-size=1200,887 --screenshot=/abs/out.png "file:///abs/Model.html"
```

(The extra 87 px is the headless viewport compensation in `references/craft/headless-rendering.md`.) Judge it from the default framing first: proportion, silhouette and material separation carry the object. Re-render after every edit; a fresh process never serves a cached module. Give the user the absolute path of the HTML.
