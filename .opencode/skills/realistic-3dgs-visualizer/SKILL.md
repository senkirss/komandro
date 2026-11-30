---
name: realistic-3dgs-visualizer
description: "Build photorealistic 3D Gaussian Splatting (3DGS) engineering visualizations and real-time physics simulations in a single HTML file with Three.js: custom Gaussian GLSL splat shader, ACES filmic tone mapping, UnrealBloom, OrbitControls 360, Raycaster hover/click, X-Ray cutaway, and live simulation sliders. Use for plant/process/machine visualizers that must look photographic and stay interactive."
allowed-tools: Read Write Edit Glob Grep Bash
---

# Realistic 3DGS Visualizer

One HTML file, no build step. Three.js from CDN, custom GLSL Gaussian splats layered on top of PBR geometry, filmic post-processing, orbit camera, picking, X-Ray cutaway, and a physically-derived live simulation.

## When to use

- User wants a 3DGS / Gaussian splatting look without training a real splat model.
- Engineering process simulation (power plant, factory line, water network) that must be readable and photoreal, not a flat diagram.
- Deliverable is a single shareable `.html`.

Do not use for: data charts, 2D dashboards, anything needing a build pipeline or npm install.

## Stack

```html
<script type="importmap">
{ "imports": {
  "three": "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js",
  "three/addons/": "https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/"
}}
</script>
<script type="module">
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
</script>
```

Pin one version. Never mix CDN versions, duplicate `three` instances break `instanceof` checks.

## Renderer + filmic look

```js
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.localClippingEnabled = true;
```

ACES on the renderer, never on the composer output twice. Put `OutputPass` last; it applies tone mapping + sRGB. Remove `renderer.outputColorSpace` fiddling when `OutputPass` is present.

```js
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.55, 0.55, 0.85);
composer.addPass(bloom);
composer.addPass(new OutputPass());
```

Bloom threshold high enough that only emissive lamps, arcs and splat highlights glow. Strength 0.4–0.7. More than that reads as "game trailer", not engineering.

## Lighting + environment

```js
scene.environment = new THREE.PMREMGenerator(renderer)
  .fromScene(new RoomEnvironment(), 0.04).texture;   // PBR reflections
scene.fog = new THREE.FogExp2(0x0a121a, 0.006);

const sun = new THREE.DirectionalLight(0xfff0dd, 3.0);
sun.position.set(38, 46, 18);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -60; /* right/top/bottom likewise */
sun.shadow.camera.far = 160;
sun.shadow.bias = -0.0008;
scene.add(sun);

scene.add(new THREE.HemisphereLight(0x9fc4e8, 0x1a2418, 0.55));
```

Warm sun + cool hemisphere + fog = depth. Keep at most one shadow-casting light.

## Photoreal geometry rules

- PBR everywhere: `MeshStandardMaterial` / `MeshPhysicalMaterial`, `roughness` 0.35–0.95, `metalness` 0.0–0.85. Wet/glass surfaces: `transmission`, `ior`, `clearcoat`.
- Never flat untextured neon boxes. Add: chamfers, greebles, instanced bolts, edge lines, ground contact shadows, displacement on terrain.
- Break silhouettes: roof overhangs, handrails, ladders, pipe elbows (`TubeGeometry` on `CatmullRomCurve3`), cable catenaries (`QuadraticBezierCurve3`).
- Terrain: `PlaneGeometry(120,120,160,160)`, displace vertices with layered sine/value noise, vertex colors by height + slope, `flatShading:false`, `roughness:1`.
- Water: custom `ShaderMaterial` — animated normal from two scrolling sine gradients, Fresnel term, `mix(deepColor, skyColor, fresnel)`, one specular highlight. Depth-write on, transparent off.
- Emissive is a light source story: lamp = emissive + point light + bloom, not emissive alone.
- Reuse geometry/materials; instance repeated props (`InstancedMesh` for trees, bolts, fence posts).

## Custom Gaussian splat shader (the 3DGS part)

Render splats as `THREE.Points` with the standard EWA projection: 3D covariance from per-point rotation/scale, projected to 2D by the view Jacobian, then a rotated 2D gaussian evaluated per fragment. This is the real 3DGS math, not a glow sprite.

```js
const geo = new THREE.BufferGeometry();
geo.setAttribute('position', new THREE.Float32BufferAttribute(centers, 3));
geo.setAttribute('aScale',   new THREE.Float32BufferAttribute(scales, 3));   // world units
geo.setAttribute('aRot',     new THREE.Float32BufferAttribute(quats, 4));    // x,y,z,w
geo.setAttribute('aColor',   new THREE.Float32BufferAttribute(colors, 3));
geo.setAttribute('aOpacity', new THREE.Float32BufferAttribute(opacities, 1));

const mat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  depthTest: true,
  blending: THREE.CustomBlending,
  blendSrc: THREE.SrcAlphaFactor,
  blendDst: THREE.OneMinusSrcAlphaFactor,
  uniforms: {
    uViewport: { value: new THREE.Vector2(innerWidth, innerHeight) },
    uFocus:    { value: 1.0 },   // de-focus far splats
  },
  vertexShader: /* glsl */`
    attribute vec3 aScale; attribute vec4 aRot;
    attribute vec3 aColor; attribute float aOpacity;
    uniform vec2 uViewport;
    varying vec3 vColor; varying float vAlpha;
    varying float vL1; varying float vL2; varying vec2 vAxis; varying float vHalf;

    mat3 quatToMat(vec4 q) {
      float x=q.x, y=q.y, z=q.z, w=q.w;
      return mat3(
        1.0-2.0*(y*y+z*z), 2.0*(x*y+w*z),   2.0*(x*z-w*y),
        2.0*(x*y-w*z),     1.0-2.0*(x*x+z*z), 2.0*(y*z+w*x),
        2.0*(x*z+w*y),     2.0*(y*z-w*x),   1.0-2.0*(x*x+y*y));
    }
    void main() {
      vec4 viewPos = modelViewMatrix * vec4(position, 1.0);
      vec4 clip = projectionMatrix * viewPos;
      gl_Position = clip;

      mat3 S = mat3(aScale.x,0.,0., 0.,aScale.y,0., 0.,0.,aScale.z);
      mat3 M = quatToMat(aRot) * S;
      mat3 Sigma = M * transpose(M);

      float z = viewPos.z;
      mat3 J = mat3(
        1.0/max(-z,0.1), 0.0, 0.0,
        0.0, 1.0/max(-z,0.1), 0.0,
        -viewPos.x/(z*z), -viewPos.y/(z*z), 0.0);
      Sigma = transpose(J * mat3(viewMatrix)) * Sigma * (J * mat3(viewMatrix));
      Sigma[0][0] += 0.3; Sigma[1][1] += 0.3;

      float a = Sigma[0][0], b = Sigma[0][1], c = Sigma[1][1];
      float mid = 0.5 * (a + c);
      float rad = length(vec2((a - c) * 0.5, b));
      float l1 = mid + rad, l2 = max(mid - rad, 0.05);
      vAxis = normalize(vec2(b, l1 - a) + vec2(1e-5));
      vL1 = l1; vL2 = l2;

      float px = 2.0 * sqrt(2.0 * l1) * uViewport.y / (2.0 * -z * tan(0.5 * 0.85));
      gl_PointSize = clamp(px, 1.0, 220.0);
      vHalf = gl_PointSize * 0.5;

      vColor = aColor;
      vAlpha = aOpacity * (clip.w > 0.0 ? 1.0 : 0.0);
      if (clip.w <= 0.0 || gl_PointSize < 1.0) vAlpha = 0.0;
    }`,
  fragmentShader: /* glsl */`
    varying vec3 vColor; varying float vAlpha;
    varying float vL1; varying float vL2; varying vec2 vAxis; varying float vHalf;
    void main() {
      vec2 p = (gl_PointCoord * 2.0 - 1.0) * vHalf;
      vec2 ax = vAxis, ay = vec2(-vAxis.y, vAxis.x);
      vec2 q = vec2(dot(p, ax), dot(p, ay));
      float e = -0.5 * (q.x*q.x/vL1 + q.y*q.y/vL2);
      float alpha = vAlpha * exp(e);
      if (alpha < 0.008) discard;
      // subtle view-independent shading so splats read as volume
      float lum = 0.85 + 0.15 * q.y / max(vHalf, 1.0);
      gl_FragColor = vec4(vColor * lum, alpha);
    }`,
});
```

Rules that matter:

- `depthWrite:false`, `depthTest:true` so splats hug geometry without z-fighting.
- Alpha-blend splats need back-to-front order. Sort on the CPU only when the camera moves meaningfully (throttle ~120 ms or delta dot < 0.9999), otherwise artifacts. 20k–60k splats sorts fine; 200k does not.
- Keep splat radius 0.03–0.25 world units. Bigger reads as fog, not detail.
- `uViewport` must update on resize and on `setPixelRatio`.

### Sampling a splat cloud from real geometry

Do not hand-place splats. Sample triangles of the meshes you want to photograph:

```js
function sampleMesh(mesh, count, spread = 0.08) {
  const g = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry;
  const pos = g.attributes.position;
  const col = g.attributes.color;
  const c = new THREE.Color();
  for (let i = 0; i < count; i++) {
    const t = Math.floor(Math.random() * (pos.count / 3)) * 3;
    const a = new THREE.Vector3().fromBufferAttribute(pos, t);
    const b = new THREE.Vector3().fromBufferAttribute(pos, t + 1);
    const d = new THREE.Vector3().fromBufferAttribute(pos, t + 2);
    const u = Math.random(), v = Math.random();
    if (u + v > 1) { /* mirror into triangle */ }
    const p = a.clone().multiplyScalar(1 - u - v).addScaledVector(b, u).addScaledVector(d, v);
    p.applyMatrix4(mesh.matrixWorld);
    // color: vertex color, else material color, jittered
    ...
  }
}
```

Weight the sample count by surface area (big terrain gets most splats). Add 3–8% outliers off the surface for a photographic "loose dust" halo. Darken splats in crevices with an AO-ish term (`1 - 0.35 * exp(-height)`), brighten upward-facing ones to fake bounced light.

## Interaction

### OrbitControls 360

```js
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.minDistance = 12;
controls.maxDistance = 150;
controls.maxPolarAngle = Math.PI * 0.495;   // never under the ground
controls.autoRotate = false;
controls.autoRotateSpeed = 0.35;
controls.target.set(0, 6, 0);
```

Call `controls.update()` each frame. Focus moves must tween both `camera.position` and `controls.target`, else the orbit spins wrong.

### Raycaster hover / click

```js
const ray = new THREE.Raycaster();
const ptr = new THREE.Vector2();
let hovered = null;

function pick(e) {
  const r = renderer.domElement.getBoundingClientRect();
  ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ptr, camera);
  return ray.intersectObjects(pickables, false)[0] || null;
}
```

- `pickables`: only real component meshes, never the splat cloud (it would swallow every ray).
- Hover: boost `emissiveIntensity`, show cursor + tooltip, restore on leave. Cheap and reversible — cache the original value.
- Click: select (persistent outline) + fill the info panel with live values + optional camera focus.
- Touch: use `pointerdown`/`pointerup` with a movement threshold (<6 px) so orbiting never counts as a click.

## X-Ray cutaway

Two variants, pick one:

1. **Shell dissolve** — shells become translucent and internal parts become visible. Good for turbines, generators, transformers.
   ```js
   function setXRay(on) {
     shells.forEach(m => {
       m.material.transparent = on;
       m.material.opacity = on ? 0.14 : 1;
       m.material.depthWrite = !on;
       m.material.needsUpdate = true;
     });
     internals.forEach(o => o.visible = on || o.userData.always);
     edges.forEach(l => l.visible = on);      // LineSegments(EdgesGeometry) blueprint look
   }
   ```
2. **Section plane** — slide a global clipping plane through the model; `renderer.localClippingEnabled = true` and assign `clippingPlanes: [plane]` to shell materials. Cap the cut with a backface shell so it does not look hollow.

Shell + edges + internals reads best on engineering subjects and needs no cap geometry. Keep the toggle in a clearly labeled control with `aria-pressed`.

## Live physics simulation

Derive every readout from a small set of sliders; never fake independent numbers.

```js
const RHO = 1000, G = 9.81;

function simulate(s) {                 // s = { head, flow, eff, gate }
  const q = s.flow * s.gate;           // m3/s actually admitted
  const powerMW = RHO * G * s.head * q * (s.eff / 100) / 1e6;
  const jet = Math.sqrt(2 * G * s.head);          // m/s
  const pressureBar = RHO * G * s.head / 1e5;
  const rpm = 300 * Math.sqrt(s.head / 117) * Math.min(1, s.gate * 1.2);
  const hertz = rpm * 20 / 120;                     // 20-pole synchronous machine
  return { q, powerMW, jet, pressureBar, rpm, hertz };
}
```

Mapping physics to animation:

- Particle speed ∝ `q`; particle count ∝ `q`; stop at `q = 0`.
- Turbine/generator angular speed ∝ `rpm`, visually scaled ~0.02–0.05.
- Emissive intensity, spark rate, power-line packet speed ∝ `powerMW`.
- Bloom strength may rise slightly with output, but clamp it.
- Show one derived value per physical law in the panel (pressure, frequency, efficiency), so the numbers are checkable.

Sliders: `input[type=range]` with live `<output>` and `aria-label`. Debounce nothing — update on `input`, recompute is trivial. Clamp and round display values; keep full precision internally.

## UI shell

- Fullscreen canvas, floating glass panels (left: controls + metrics, right: selection info, bottom: step chips).
- Numbers in `font-variant-numeric: tabular-nums` mono, so they do not jitter.
- One accent color. Cyan for energy/water, amber for heat, green for online. No gradient soup.
- Labels via `CSS2DRenderer`, one DOM node per component; `pointer-events:none` on the label layer.
- Loading overlay until the first rendered frame (`requestAnimationFrame` twice), then fade.
- Responsive: under 900 px collapse side panels into one sheet; canvas stays fullscreen.
- Keyboard: arrows orbit steps, `X` toggles X-Ray, `R` resets camera.

## Performance budget

- 60 fps at 1080p on integrated GPU: ≤ 25k splats, ≤ 250 draw calls, one shadow light, 2 post passes.
- Instancing for repeats. Merge static geometry when a group never moves.
- Cap `pixelRatio` at 1.75; drop to 1.25 when `innerWidth < 900`.
- Resize: update camera, renderer, composer, bloom resolution, and `uViewport`.
- Pause rendering when the tab is hidden (`document.hidden`).
- Never allocate inside the render loop: preallocate `Vector3`, `Color`, arrays.

## Verification checklist

1. `node --check` on the extracted module (save as `.mjs`) — catches syntax errors before opening a browser.
2. Open in a browser, console must be clean (no shader compile warnings, no 404 on CDN).
3. Verify: 6 plants / steps or every scene variant renders; no `NaN` in DOM metrics; slider at 0 stops flow and power; at max stays clamped.
4. Hover every labeled component → tooltip; click → info panel updates; OrbitControls still work after focus.
5. X-Ray on/off twice → materials restore exactly (opacity 1, depthWrite true) and no console error.
6. Resize narrow → layout collapses, no horizontal scrollbar, canvas fills.
7. Grep the file for `undefined`, `NaN`, `[object Object]` in visible strings.

## Pitfalls

- Two copies of `three` (one via importmap, one hardcoded URL) → `Raycaster` silently misses.
- `OutputPass` plus `renderer.outputColorSpace` recolorization → washed out or double-gamma.
- Point sprites ignore `gl_PointSize` above driver limits (often 255–1024 px); clamp.
- Splats with `depthWrite:true` punch holes in water/glass.
- Sorting splats every frame at 100k points kills the frame budget.
- `controls.target` not tweened with camera during focus → orbit jumps to a different pivot.
- Enabling `transparent` without `needsUpdate = true` leaves the material opaque.
- Attribute name `color` collides with Three's built-in vertex colors; use `aColor` in custom shaders.
