import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { L } from './layout.js';
import { rng } from './core/rng.js';
import { makeMaterials } from './core/materials.js';
import { makeFoliage } from './core/leaves.js';
import { makeSky, SKY } from './core/sky.js';
import { Pipeline } from './core/pipeline.js';
import { makeFilm, FPS } from './shots.js';
import * as ground from './world/ground.js';
import * as pagoda from './world/pagoda.js';
import * as pond from './world/pond.js';
import * as bridge from './world/bridge.js';
import * as trees from './world/trees.js';
import * as hall from './world/hall.js';
import * as gate from './world/gate.js';
import * as corridor from './world/corridor.js';
import * as belltower from './world/belltower.js';
import * as lanterns from './world/lanterns.js';

// URL parameters:
//   ?render=1      film mode, driven frame by frame by tools/render.py
//   ?spp=16        sub-frames per frame (default 16 in film mode, 1 in preview)
//   ?play=1        preview the film's cameras in real time
const params = new URLSearchParams(window.location.search);
const renderMode = params.has('render');
const spp = Math.max(1, Number(params.get('spp') || (renderMode ? 16 : 1)));
const W = window.innerWidth;
const H = window.innerHeight;

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);
renderer.setSize(W, H);
renderer.autoClear = false;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
document.body.appendChild(renderer.domElement);

// Sky, fog and image-based light from the same sky
const scene = new THREE.Scene();
const sunDir = new THREE.Vector3(-0.8, 0.48, 0.36).normalize(); // late-afternoon sun from the west-south-west, ~27 degrees up
const sky = makeSky(sunDir);
scene.add(sky);
scene.fog = new THREE.Fog(SKY.horizon, 90, 520);
const pmrem = new THREE.PMREMGenerator(renderer);
const envScene = new THREE.Scene();
envScene.add(makeSky(sunDir));
scene.environment = pmrem.fromScene(envScene, 0.03, 0.1, 2000).texture;
scene.environmentIntensity = 0.65;

const sun = new THREE.DirectionalLight(0xfff0dc, 3.3);
sun.target.position.set(8, 6, 2); // covers the pond (west) to the hall (east)
sun.position.copy(sunDir).multiplyScalar(140).add(sun.target.position);
sun.castShadow = true;
sun.shadow.mapSize.set(4096, 4096);
Object.assign(sun.shadow.camera, { left: -62, right: 62, top: 62, bottom: -62, near: 1, far: 300 });
sun.shadow.bias = -0.0003;
sun.shadow.normalBias = 0.05;
scene.add(sun, sun.target);
scene.add(new THREE.HemisphereLight(0xbcd4f0, 0x6b5f4a, 0.35));

// Build the world. Each module returns { object, update? }; later modules and the
// shots read earlier results from ctx.modules.
const wind = { value: 0 };
const sunView = { view: { value: new THREE.Vector3() }, color: { value: new THREE.Color(1.0, 0.78, 0.5) } };
const M = makeMaterials(rng);
const ctx = { THREE, L, M, rng, modules: {}, size: { w: W, h: H }, foliage: makeFoliage(rng, wind, sunView) };
const updates = [];
const t0 = performance.now();
const MODULES = [
  ['ground', ground], ['pagoda', pagoda], ['pond', pond], ['bridge', bridge], ['hall', hall],
  ['gate', gate], ['corridor', corridor], ['belltower', belltower], ['lanterns', lanterns], ['trees', trees],
];
for (const [name, mod] of MODULES) {
  const result = mod.build(ctx);
  ctx.modules[name] = result;
  scene.add(result.object);
  if (result.update) updates.push(result.update);
}
const buildMs = Math.round(performance.now() - t0);

const camera = new THREE.PerspectiveCamera(40, W / H, 0.05, 3000);
camera.filmGauge = 36;
const film = makeFilm(ctx.modules);
const pipe = new Pipeline(renderer, scene, camera, sun, { width: W, height: H, spp, fps: FPS, sunDir });

const play = params.has('play');
const freeCamera = !renderMode && !play;

function animate(t) {
  sky.material.uniforms.uTime.value = t;
  wind.value = t;
  for (const u of updates) u(t);
}

// Renders film time T. Motion-blur sub-frames stay inside the current shot, so blur
// never spans a cut.
function sunToView() {
  camera.updateMatrixWorld();
  sunView.view.value.copy(sunDir).transformDirection(camera.matrixWorldInverse);
}

function renderAt(T, frame) {
  const shot = film.shotAt(T);
  pipe.render(T, (t) => {
    const tc = THREE.MathUtils.clamp(t, shot.start, shot.end - 1e-4);
    animate(tc);
    const lensInfo = shot.apply(camera, tc - shot.start);
    sunToView();
    return lensInfo;
  }, frame);
}

let triangles = 0;
scene.traverse((o) => {
  if (o.isMesh && o.geometry.index) triangles += (o.geometry.index.count / 3) * (o.isInstancedMesh ? o.count : 1);
});
window.__info = {
  fps: FPS,
  frames: Math.round(film.duration * FPS),
  shots: film.shots.map((s) => ({ name: s.name, start: Math.round(s.start * FPS), end: Math.round(s.end * FPS) })),
  spp,
  triangles: Math.round(triangles),
  buildMs,
  height: ctx.modules.pagoda.height,
};

window.__debug = { renderer, scene, camera, pipe };

if (renderMode) {
  window.__renderFrame = (f) => renderAt(f / FPS, f);
  window.__renderTime = (t) => renderAt(t, Math.round(t * FPS));
  window.__renderFrame(0);
} else {
  camera.position.set(28, 6, 36);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(0, 13, 0);
  controls.enabled = freeCamera;
  const clock = new THREE.Clock();
  let frame = 0;
  renderer.setAnimationLoop(() => {
    const t = clock.getElapsedTime();
    if (freeCamera) {
      controls.update();
      animate(t);
      sunToView();
      pipe.render(t, () => ({ focus: 10, aperture: 0 }), frame++);
    } else {
      renderAt(t % film.duration, frame++);
    }
  });
}

window.__ready = true;
