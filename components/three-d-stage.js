/*!
 * three-d-stage.js: <three-d-stage> custom element, a three.js object viewer
 * and exporter. Plain JavaScript (classic script), no build step; works from
 * file:// and http.
 *
 * three.js comes from the page's import map (bare specifiers 'three' and
 * 'three/addons/...'), loaded with dynamic import(), so the page keeps one
 * pinned, SRI-checked copy. Needed entries:
 *   three
 *   three/addons/controls/OrbitControls.js
 *   three/addons/exporters/OBJExporter.js    (on first OBJ download)
 *   three/addons/exporters/GLTFExporter.js   (on first GLB download)
 *
 *   <three-d-stage name="mug" autorotate background="#efe9df"></three-d-stage>
 *   <script src="three-d-stage.js"></script>
 *   <script type="module">
 *     const stage = document.querySelector('three-d-stage');
 *     const { THREE } = await stage.ready;
 *     const mug = new THREE.Group(); ...
 *     stage.setObject(mug);
 *   </script>
 *
 * License: MIT. Original code.
 */
(function () {
  'use strict';

  const TAG = 'three-d-stage';
  const DEFAULT_NAME = 'model';
  const DEFAULT_BACKGROUND = '#efe9df';
  const CAMERA_FOV = 35;
  const VIEW_DIRECTION = [0.6, 0.45, 1];
  const FRAME_MARGIN = 1.15;
  const SHADOW_MAP_SIZE = 2048;
  const SHADOW_OPACITY = 0.2;
  const AUTOROTATE_SPEED = 1.5;

  const IMPORT_HINT = 'Add the pinned three.js import map (three, OrbitControls, OBJExporter, ' +
    'GLTFExporter) to <head> before any script; see references/claude-design/3d-object.md.';

  const STYLE = `
:host { display: block; position: relative; width: 100%; height: 100vh; min-height: 240px; overflow: hidden; contain: content; }
canvas { display: block; width: 100%; height: 100%; touch-action: none; outline: none; }
.bar { position: absolute; right: 12px; bottom: 12px; display: flex; gap: 6px; }
:host([toolbar="none"]) .bar { display: none; }
button { font: 500 12px/1 system-ui, -apple-system, "Segoe UI", sans-serif; padding: 8px 11px; border-radius: 8px;
  border: 1px solid rgba(0,0,0,.14); background: rgba(255,255,255,.86); color: #1d1b16; cursor: pointer;
  backdrop-filter: blur(6px); box-shadow: 0 1px 2px rgba(0,0,0,.08); }
button:hover { background: #fff; }
button:focus-visible { outline: 2px solid #1d1b16; outline-offset: 2px; }
button[disabled] { opacity: .5; cursor: progress; }
.msg { position: absolute; inset: 0; display: grid; place-items: center; padding: 24px; text-align: center;
  font: 14px/1.5 system-ui, sans-serif; color: #7a2e1f; }
.msg:empty { display: none; }
`;

  function saveBlob(blob, file) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = file;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }

  const fmt = (n) => (+n).toFixed(4);

  class ThreeDStage extends HTMLElement {
    static get observedAttributes() {
      return ['background', 'autorotate'];
    }

    constructor() {
      super();
      this.ready = new Promise((resolve, reject) => {
        this._resolveReady = resolve;
        this._rejectReady = reject;
      });
      // Callers that never await ready should not see an unhandled rejection;
      // the error is also shown in the element and logged.
      this.ready.catch(() => {});

      const root = this.attachShadow({ mode: 'open' });
      root.innerHTML = `<style>${STYLE}</style>
        <div class="msg" role="alert"></div>
        <div class="bar" part="toolbar">
          <button type="button" data-act="frame" title="Reset the view">Reset view</button>
          <button type="button" data-act="obj" title="Download OBJ + MTL">OBJ + MTL</button>
          <button type="button" data-act="glb" title="Download GLB">GLB</button>
        </div>`;
      this._msg = root.querySelector('.msg');
      root.querySelector('.bar').addEventListener('click', (e) => this._onToolbar(e));

      this.object = null;
      this._pending = null;
      this._started = false;
    }

    get name() {
      return (this.getAttribute('name') || DEFAULT_NAME).trim().replace(/[\\/:*?"<>|]+/g, '_') || DEFAULT_NAME;
    }

    connectedCallback() {
      if (!this._started) {
        this._started = true;
        this._init().catch((err) => this._fail(err));
        return;
      }
      if (this.renderer) {
        this.renderer.setAnimationLoop(() => this._frame());
      }
    }

    disconnectedCallback() {
      if (this.renderer) {
        this.renderer.setAnimationLoop(null);
      }
    }

    attributeChangedCallback(attr) {
      if (!this.scene) {
        return;
      }
      if (attr === 'background') {
        this._applyBackground();
      }
      if (attr === 'autorotate') {
        this._applyAutorotate();
      }
    }

    _fail(err) {
      const text = String(err && err.message || err);
      console.error('[three-d-stage] ' + text);
      this._msg.textContent = text;
      this._rejectReady(err);
    }

    async _init() {
      let THREE;
      let OrbitControls;
      try {
        [THREE, { OrbitControls }] = await Promise.all([
          import('three'),
          import('three/addons/controls/OrbitControls.js'),
        ]);
      } catch (err) {
        throw new Error('three-d-stage could not import three.js (' + err.message + '). ' + IMPORT_HINT);
      }
      this.THREE = THREE;

      const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFShadowMap;
      renderer.toneMapping = THREE.NeutralToneMapping;
      renderer.domElement.setAttribute('tabindex', '0');
      renderer.domElement.setAttribute('aria-label', '3D view: drag to orbit, scroll to zoom');
      this.shadowRoot.insertBefore(renderer.domElement, this._msg);

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(CAMERA_FOV, 1, 0.01, 100);
      camera.position.set(...VIEW_DIRECTION);
      const controls = new OrbitControls(camera, renderer.domElement);
      controls.enableDamping = true;
      controls.dampingFactor = 0.08;

      // Studio lighting: soft sky/ground fill, a shadow-casting key, a cool
      // fill from the other side and a rim from behind to separate the
      // silhouette from the background. Positions scale with the object.
      const lights = new THREE.Group();
      lights.name = '__stage_lights';
      const hemi = new THREE.HemisphereLight('#ffffff', '#b8b0a2', 1.1);
      const key = new THREE.DirectionalLight('#fff4e6', 2.4);
      key.castShadow = true;
      key.shadow.mapSize.set(SHADOW_MAP_SIZE, SHADOW_MAP_SIZE);
      key.shadow.radius = 6;
      key.shadow.bias = -0.0004;
      key.shadow.normalBias = 0.02;
      const fill = new THREE.DirectionalLight('#e6efff', 0.7);
      const rim = new THREE.DirectionalLight('#ffffff', 1.4);
      lights.add(hemi, key, key.target, fill, fill.target, rim, rim.target);
      scene.add(lights);

      const ground = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShadowMaterial({ opacity: SHADOW_OPACITY }));
      ground.name = '__stage_ground';
      ground.rotation.x = -Math.PI / 2;
      ground.receiveShadow = true;
      scene.add(ground);

      Object.assign(this, { renderer, scene, camera, controls, _lights: { hemi, key, fill, rim }, _ground: ground });
      this._applyBackground();
      this._applyAutorotate();
      this._layout(1);

      this._resizeObserver = new ResizeObserver(() => this._resize());
      this._resizeObserver.observe(this);
      this._resize();
      renderer.setAnimationLoop(() => this._frame());

      if (this._pending) {
        const obj = this._pending;
        this._pending = null;
        this.setObject(obj);
      }

      this._resolveReady({ THREE, scene, camera, renderer, controls, stage: this });
      this.dispatchEvent(new CustomEvent('ready'));
    }

    _frame() {
      this.controls.update();
      this.renderer.render(this.scene, this.camera);
    }

    _resize() {
      const w = Math.max(1, this.clientWidth);
      const h = Math.max(1, this.clientHeight);
      this.renderer.setSize(w, h, false);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      if (this.object && !this._userMoved) {
        this.frame();
      }
    }

    _applyBackground() {
      const THREE = this.THREE;
      const bg = this.getAttribute('background') || DEFAULT_BACKGROUND;
      if (bg === 'transparent' || bg === 'none') {
        this.scene.background = null;
        this.renderer.setClearAlpha(0);
        return;
      }
      this.scene.background = new THREE.Color(bg);
    }

    _applyAutorotate() {
      const v = this.getAttribute('autorotate');
      this.controls.autoRotate = v !== null && v !== 'false';
      this.controls.autoRotateSpeed = v && !isNaN(+v) ? +v : AUTOROTATE_SPEED;
    }

    // Place lights, ground and shadow camera around a bounding sphere.
    _layout(radius, center) {
      const THREE = this.THREE;
      const c = center || new THREE.Vector3();
      const r = Math.max(radius, 1e-4);
      const { key, fill, rim } = this._lights;

      key.position.set(c.x + 2.5 * r, c.y + 4 * r, c.z + 3 * r);
      fill.position.set(c.x - 3 * r, c.y + 1.5 * r, c.z + 2 * r);
      rim.position.set(c.x - 1 * r, c.y + 3 * r, c.z - 4 * r);
      [key, fill, rim].forEach((l) => l.target.position.copy(c));

      const sc = key.shadow.camera;
      sc.left = -1.6 * r;
      sc.right = 1.6 * r;
      sc.top = 1.6 * r;
      sc.bottom = -1.6 * r;
      sc.near = 0.5 * r;
      sc.far = 12 * r;
      sc.updateProjectionMatrix();
      key.shadow.needsUpdate = true;
    }

    // Fit the camera to the object's bounds from a 3/4 view.
    frame() {
      if (!this.object) {
        return;
      }
      const THREE = this.THREE;
      const box = new THREE.Box3().setFromObject(this.object);
      if (box.isEmpty()) {
        return;
      }
      const sphere = box.getBoundingSphere(new THREE.Sphere());
      const cam = this.camera;
      const vFov = THREE.MathUtils.degToRad(cam.fov);
      const hFov = 2 * Math.atan(Math.tan(vFov / 2) * cam.aspect);
      const dist = (sphere.radius * FRAME_MARGIN) / Math.sin(Math.min(vFov, hFov) / 2);
      const dir = new THREE.Vector3(...VIEW_DIRECTION).normalize();

      cam.position.copy(sphere.center).addScaledVector(dir, dist);
      cam.near = dist / 100;
      cam.far = dist * 100;
      cam.updateProjectionMatrix();
      this.controls.target.copy(sphere.center);
      this.controls.minDistance = sphere.radius * 0.2;
      this.controls.maxDistance = dist * 8;
      this.controls.update();
      this._userMoved = false;
    }

    // Replace the displayed object. Meshes get shadows; the ground moves to
    // the object's lowest point; the camera reframes.
    setObject(object) {
      if (!this.scene) {
        this._pending = object;
        return;
      }
      const THREE = this.THREE;
      if (this.object) {
        this.scene.remove(this.object);
      }
      this.object = object;
      if (!object) {
        return;
      }

      object.traverse((o) => {
        if (o.isMesh) {
          o.castShadow = true;
          o.receiveShadow = true;
        }
      });
      this.scene.add(object);
      object.updateMatrixWorld(true);

      const box = new THREE.Box3().setFromObject(object);
      const sphere = box.isEmpty() ? new THREE.Sphere(new THREE.Vector3(), 1) : box.getBoundingSphere(new THREE.Sphere());
      this._layout(sphere.radius, sphere.center);
      const ground = this._ground;
      ground.position.set(sphere.center.x, box.isEmpty() ? 0 : box.min.y - sphere.radius * 1e-4, sphere.center.z);
      ground.scale.setScalar(sphere.radius * 20);

      if (!this._controlsHooked) {
        this._controlsHooked = true;
        this.controls.addEventListener('start', () => { this._userMoved = true; });
      }
      this.frame();
    }

    // ---- export ---------------------------------------------------------------

    _requireObject() {
      if (!this.object) {
        throw new Error('three-d-stage: nothing to export; call setObject(group) first');
      }
      return this.object;
    }

    // Unique, file-safe names for every material, applied only for the
    // duration of fn so the caller's materials are left as they were.
    _withMaterialNames(fn) {
      const object = this._requireObject();
      const mats = [];
      object.traverse((o) => {
        if (!o.isMesh) {
          return;
        }
        (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => {
          if (m && !mats.includes(m)) {
            mats.push(m);
          }
        });
      });

      const used = new Set();
      const original = mats.map((m) => m.name);
      mats.forEach((m, i) => {
        let base = (m.name || 'material_' + (i + 1)).replace(/\s+/g, '_');
        let n = base;
        for (let k = 2; used.has(n); k++) {
          n = base + '_' + k;
        }
        used.add(n);
        m.name = n;
      });
      const restore = () => mats.forEach((m, i) => { m.name = original[i]; });
      let result;
      try {
        result = fn(mats);
      } catch (err) {
        restore();
        throw err;
      }
      if (result && typeof result.then === 'function') {
        return result.finally(restore);
      }
      restore();
      return result;
    }

    // Returns { obj, mtl } as strings. Kd/Ks/Ke are linear RGB (what Blender
    // reads and writes); Pr/Pm carry roughness/metalness (PBR MTL extension).
    async exportOBJ() {
      const { OBJExporter } = await import('three/addons/exporters/OBJExporter.js');
      const name = this.name;
      return this._withMaterialNames((mats) => {
        const mtl = ['# ' + name + '.mtl, written by three-d-stage', ''];
        const notes = [];
        for (const m of mats) {
          const kd = m.color || { r: 0.8, g: 0.8, b: 0.8 };
          const rough = m.roughness !== undefined ? m.roughness : 0.5;
          const metal = m.metalness !== undefined ? m.metalness : 0;
          const ke = m.emissive ? m.emissive.clone().multiplyScalar(m.emissiveIntensity ?? 1) : null;
          const opacity = m.transparent ? m.opacity : 1;
          const ns = Math.round(Math.pow(1 - rough, 2) * 1000);
          const ks = 0.04 + 0.96 * metal;
          mtl.push(
            'newmtl ' + m.name,
            'Ka 0.0000 0.0000 0.0000',
            'Kd ' + fmt(kd.r) + ' ' + fmt(kd.g) + ' ' + fmt(kd.b),
            'Ks ' + fmt(ks) + ' ' + fmt(ks) + ' ' + fmt(ks),
            'Ns ' + ns,
            ke ? 'Ke ' + fmt(ke.r) + ' ' + fmt(ke.g) + ' ' + fmt(ke.b) : 'Ke 0.0000 0.0000 0.0000',
            'd ' + fmt(opacity),
            'Pr ' + fmt(rough),
            'Pm ' + fmt(metal),
            'illum 2',
            '',
          );
          notes.push('# material ' + m.name + ': Kd ' + fmt(kd.r) + ' ' + fmt(kd.g) + ' ' + fmt(kd.b) +
            ', roughness ' + fmt(rough) + ', metalness ' + fmt(metal));
        }
        const header = ['# ' + name + '.obj, written by three-d-stage (y-up, metres)', ...notes, 'mtllib ' + name + '.mtl', ''].join('\n');
        return { obj: header + new OBJExporter().parse(this.object), mtl: mtl.join('\n') };
      });
    }

    // Returns the GLB as an ArrayBuffer.
    async exportGLB() {
      const { GLTFExporter } = await import('three/addons/exporters/GLTFExporter.js');
      const object = this._requireObject();
      return this._withMaterialNames(() => new GLTFExporter().parseAsync(object, { binary: true }));
    }

    async downloadOBJ() {
      const { obj, mtl } = await this.exportOBJ();
      const files = [this.name + '.obj', this.name + '.mtl'];
      saveBlob(new Blob([obj], { type: 'text/plain' }), files[0]);
      saveBlob(new Blob([mtl], { type: 'text/plain' }), files[1]);
      this.dispatchEvent(new CustomEvent('export', { detail: { format: 'obj', files } }));
      return files;
    }

    async downloadGLB() {
      const buf = await this.exportGLB();
      const file = this.name + '.glb';
      saveBlob(new Blob([buf], { type: 'model/gltf-binary' }), file);
      this.dispatchEvent(new CustomEvent('export', { detail: { format: 'glb', files: [file], bytes: buf.byteLength } }));
      return [file];
    }

    async _onToolbar(e) {
      const btn = e.target.closest('button');
      if (!btn) {
        return;
      }
      const act = btn.dataset.act;
      if (act === 'frame') {
        this.frame();
        return;
      }
      btn.disabled = true;
      try {
        if (act === 'obj') {
          await this.downloadOBJ();
        } else if (act === 'glb') {
          await this.downloadGLB();
        }
      } catch (err) {
        console.error('[three-d-stage] export failed: ' + (err && err.message || err) +
          (/import|resolve|specifier/i.test(String(err)) ? ' ' + IMPORT_HINT : ''));
      } finally {
        btn.disabled = false;
      }
    }
  }

  if (!customElements.get(TAG)) {
    customElements.define(TAG, ThreeDStage);
  }
})();
