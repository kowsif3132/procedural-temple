import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { TexturePass } from 'three/examples/jsm/postprocessing/TexturePass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';

// Film renderer. Each frame is the weighted average of `spp` sub-frames, and every
// sub-frame changes four things at once:
//   - a sub-pixel projection offset          -> anti-aliasing
//   - a point on the lens aperture           -> depth of field (focus plane stays sharp)
//   - a point on the sun's disc              -> soft shadows that widen with distance
//   - a moment inside the shutter            -> motion blur
// The patterns depend only on the sub-frame index, never on the frame number, so a
// still part of the picture renders identical pixels from one frame to the next
// (no shimmer). Technique after Golden Temple (MIT); this is our own implementation.

function halton(i, base) {
  let f = 1;
  let r = 0;
  while (i > 0) {
    f /= base;
    r += f * (i % base);
    i = Math.floor(i / base);
  }
  return r;
}
const gcd = (a, b) => (b ? gcd(b, a % b) : a);

export function subframePattern(spp, sunRadius = 0.006) {
  if (spp === 1) return [{ jx: 0, jy: 0, lx: 0, ly: 0, sx: 0, sy: 0, dt: 0, w: 1 }];
  const mult = [7, 5, 3, 11, 13].find((m) => gcd(m, spp) === 1);
  const golden = Math.PI * (3 - Math.sqrt(5));
  const out = [];
  let sum = 0;
  for (let k = 0; k < spp; k++) {
    const jx = 2 * halton(k + 1, 2) - 1; // pixels
    const jy = 2 * halton(k + 1, 3) - 1;
    const w = Math.exp(-(jx * jx + jy * jy) / (2 * 0.5 * 0.5)); // Gaussian reconstruction
    const r = Math.sqrt((k + 0.5) / spp); // Vogel disc: aperture
    const a = k * golden + 0.7;
    const k2 = (k * mult) % spp; // decorrelated disc: sun
    const r2 = Math.sqrt((k2 + 0.5) / spp);
    const a2 = k2 * golden + 2.1;
    const dt = (((k * mult + 3) % spp) + 0.5) / spp - 0.5; // shutter moment
    out.push({ jx, jy, w, lx: r * Math.cos(a), ly: r * Math.sin(a), sx: sunRadius * r2 * Math.cos(a2), sy: sunRadius * r2 * Math.sin(a2), dt });
    sum += w;
  }
  for (const p of out) p.w /= sum;
  return out;
}

const GradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uRes: { value: new THREE.Vector2(1, 1) },
    uSeed: { value: 0 },
    uSat: { value: 1.06 },
    uContrast: { value: 1.06 },
    uVignette: { value: 0.32 },
    uGrain: { value: 0.035 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform vec2 uRes;
    uniform float uSeed, uSat, uContrast, uVignette, uGrain;
    varying vec2 vUv;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main() {
      vec3 c = max(texture2D(tDiffuse, vUv).rgb, 0.0);
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c = max(mix(vec3(l), c, uSat), 0.0); // extrapolating saturation can go below zero; pow() of that is NaN
      c = pow(c / 0.18, vec3(uContrast)) * 0.18;           // contrast around mid-grey
      vec2 d = vUv - 0.5; d.x *= uRes.x / uRes.y;
      c *= 1.0 - uVignette * smoothstep(0.3, 1.05, length(d));
      c *= 1.0 + uGrain * (hash(vUv * uRes + fract(uSeed * 0.6180339) * 97.0) - 0.5);
      gl_FragColor = vec4(c, 1.0);
    }`,
};

export class Pipeline {
  constructor(renderer, scene, camera, sun, { width, height, spp, fps, sunDir, shutter = 0.5 }) {
    Object.assign(this, { renderer, scene, camera, sun, width, height, spp, fps, shutter });
    this.pattern = subframePattern(spp);
    this.sunDir = sunDir.clone().normalize();
    this.sunTarget = sun.target.position.clone();
    this.sunDist = sun.position.distanceTo(this.sunTarget);
    this.sunU = new THREE.Vector3().crossVectors(this.sunDir, new THREE.Vector3(0, 1, 0)).normalize();
    this.sunV = new THREE.Vector3().crossVectors(this.sunU, this.sunDir).normalize();

    const hf = { type: THREE.HalfFloatType };
    this.sceneRT = new THREE.WebGLRenderTarget(width, height, { ...hf, samples: spp === 1 ? 4 : 0 });
    this.accumRT = new THREE.WebGLRenderTarget(width, height, { ...hf, depthBuffer: false });
    this.accMat = new THREE.ShaderMaterial({
      uniforms: { tex: { value: null }, weight: { value: 1 } },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: 'uniform sampler2D tex; uniform float weight; varying vec2 vUv; void main() { gl_FragColor = vec4(texture2D(tex, vUv).rgb * weight, 1.0); }',
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneFactor,
      blendEquation: THREE.AddEquation,
      depthTest: false,
      depthWrite: false,
    });
    this.quad = new FullScreenQuad(this.accMat);

    this.composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(width, height, hf));
    this.composer.addPass(new TexturePass(this.accumRT.texture));
    if (!new URLSearchParams(location.search).has('nobloom')) this.composer.addPass(new UnrealBloomPass(new THREE.Vector2(width, height), 0.2, 0.6, 1.6));
    this.grade = new ShaderPass(GradeShader);
    this.grade.uniforms.uRes.value.set(width, height);
    this.composer.addPass(this.grade);
    this.composer.addPass(new OutputPass());

    this._right = new THREE.Vector3();
    this._up = new THREE.Vector3();
    this._dir = new THREE.Vector3();
  }

  // setup(t) places the camera and animates the scene for time t, and returns
  // { focus, aperture } in metres (aperture = lens radius; 0 turns depth of field off).
  render(T, setup, frame) {
    const { renderer, scene, camera } = this;
    renderer.setRenderTarget(this.accumRT);
    renderer.setClearColor(0x000000, 0);
    renderer.clear(true, false, false);

    for (const p of this.pattern) {
      const lens = setup(T + (p.dt * this.shutter) / this.fps);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      const e = camera.projectionMatrix.elements;
      if (lens.aperture > 0 && (p.lx || p.ly)) {
        const dx = lens.aperture * p.lx;
        const dy = lens.aperture * p.ly;
        this._right.setFromMatrixColumn(camera.matrixWorld, 0);
        this._up.setFromMatrixColumn(camera.matrixWorld, 1);
        camera.position.addScaledVector(this._right, dx).addScaledVector(this._up, dy);
        camera.updateMatrixWorld();
        e[8] -= (e[0] * dx) / lens.focus; // keep the focus plane fixed on screen
        e[9] -= (e[5] * dy) / lens.focus;
      }
      e[8] += (p.jx * 2) / this.width;
      e[9] += (p.jy * 2) / this.height;
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();

      this._dir.copy(this.sunDir).addScaledVector(this.sunU, p.sx).addScaledVector(this.sunV, p.sy).normalize();
      this.sun.position.copy(this.sunTarget).addScaledVector(this._dir, this.sunDist);

      renderer.setRenderTarget(this.sceneRT);
      renderer.clear();
      renderer.render(scene, camera);

      this.accMat.uniforms.tex.value = this.sceneRT.texture;
      this.accMat.uniforms.weight.value = p.w;
      renderer.setRenderTarget(this.accumRT);
      this.quad.render(renderer);
    }

    this.grade.uniforms.uSeed.value = frame;
    this.composer.render();
  }
}
