import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { Builder } from '../core/builder.js';

// The mirror pond south-west of the pagoda: an irregular oval whose long axis points
// at the pagoda, so from its near end the water reflects the pagoda. Planar
// reflection with wind ripples and a Fresnel blend, a wet bank with stones, and lotus:
// floating pads, standing leaves and flowers, with one hero flower for the pond shot.

const WaterShader = {
  name: 'PondWater',
  uniforms: {
    color: { value: null },
    tDiffuse: { value: null },
    textureMatrix: { value: null },
    uTime: { value: 0 },
  },
  vertexShader: /* glsl */ `
    uniform mat4 textureMatrix;
    varying vec4 vUv;
    varying vec3 vWorld;
    void main() {
      vUv = textureMatrix * vec4(position, 1.0);
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorld = wp.xyz;
      gl_Position = projectionMatrix * viewMatrix * wp;
    }`,
  fragmentShader: /* glsl */ `
    uniform vec3 color;
    uniform sampler2D tDiffuse;
    uniform float uTime;
    varying vec4 vUv;
    varying vec3 vWorld;
    void main() {
      vec2 p = vWorld.xz;
      vec2 g = vec2(
        sin(p.x * 1.7 + uTime * 1.1) + 0.6 * sin(p.y * 2.3 - uTime * 0.9 + p.x * 0.4) + 0.3 * sin(p.x * 6.1 + p.y * 4.3 + uTime * 2.1),
        cos(p.y * 1.9 + uTime * 1.3) + 0.6 * sin(p.x * 2.9 + p.y * 1.1 + uTime * 0.7) + 0.3 * cos(p.y * 5.7 - p.x * 3.9 + uTime * 1.8));
      vec4 uv = vUv;
      uv.xy += g * 0.004 * uv.w;
      vec3 refl = texture2DProj(tDiffuse, uv).rgb;
      vec3 V = normalize(cameraPosition - vWorld);
      float fres = 0.04 + 0.96 * pow(1.0 - clamp(V.y, 0.0, 1.0), 5.0);
      vec3 c = mix(color, refl, clamp(0.35 + fres, 0.0, 0.95));
      gl_FragColor = vec4(c, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
};

export function build({ L, M, rng, size }) {
  const R = rng('pond');
  const P = L.pond;
  const center = new THREE.Vector3(P.center[0], 0, P.center[1]);
  const dir = center.clone().negate().normalize(); // toward the pagoda
  const side = new THREE.Vector3(-dir.z, 0, dir.x); // right of someone looking at the pagoda
  const [A, B] = P.semi;
  const w1 = R.range(0, 6.28);
  const w2 = R.range(0, 6.28);
  const wobble = (th) => 1 + 0.07 * Math.sin(3 * th + w1) + 0.04 * Math.sin(5 * th + w2);
  const toWorld = (u, v) => center.clone().addScaledVector(dir, u).addScaledVector(side, v);

  const outline = [];
  for (let i = 0; i < 96; i++) {
    const th = (i / 96) * Math.PI * 2;
    const k = wobble(th);
    outline.push(toWorld(Math.cos(th) * A * k, Math.sin(th) * B * k));
  }
  const local = (x, z) => {
    const d = new THREE.Vector3(x - center.x, 0, z - center.z);
    return [d.dot(dir), d.dot(side)];
  };
  const contains = (x, z, margin = 0) => {
    const [u, v] = local(x, z);
    const th = Math.atan2(v / B, u / A);
    const k = wobble(th);
    return (u / (A * k + margin)) ** 2 + (v / (B * k + margin)) ** 2 < 1;
  };

  const group = new THREE.Group();
  group.name = 'pond';

  // Water
  const shapeOf = (pts, scale = 1) => new THREE.Shape(pts.map((p) => {
    const q = center.clone().lerp(p, scale);
    return new THREE.Vector2(q.x, -q.z);
  }));
  const water = new Reflector(new THREE.ShapeGeometry(shapeOf(outline), 1), {
    textureWidth: Math.round(size.w / 2),
    textureHeight: Math.round(size.h / 2),
    clipBias: 0.003,
    color: new THREE.Color(0x203a3a),
    shader: WaterShader,
  });
  water.rotation.x = -Math.PI / 2;
  water.position.y = 0.05;
  group.add(water);

  // Wet bank: a ring of dark earth around the water
  const bankShape = shapeOf(outline, 1.07);
  bankShape.holes.push(new THREE.Path(shapeOf(outline, 0.99).getPoints()));
  const bank = new THREE.Mesh(new THREE.ShapeGeometry(bankShape, 1), M.mud);
  bank.rotation.x = -Math.PI / 2;
  bank.position.y = 0.025;
  bank.receiveShadow = true;
  group.add(bank);

  const b = new Builder();
  // Bank stones
  for (let i = 0; i < outline.length; i += 2) {
    const p = center.clone().lerp(outline[i], R.range(1.0, 1.06));
    const s = R.range(0.22, 0.55);
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(R.range(0, 1), R.range(0, 6.28), R.range(0, 1)));
    b.add(M.rock, new THREE.DodecahedronGeometry(1, 0), new THREE.Matrix4().compose(new THREE.Vector3(p.x, s * 0.15, p.z), q, new THREE.Vector3(s * R.range(1, 1.6), s * 0.55, s)));
  }

  // Lotus
  const padGeo = new THREE.CircleGeometry(1, 24, 0.2, Math.PI * 2 - 0.4);
  padGeo.rotateX(-Math.PI / 2);
  const bowl = new THREE.LatheGeometry([[0, 0], [0.15, 0.02], [0.3, 0.06], [0.42, 0.13], [0.47, 0.17]].map(([x, y]) => new THREE.Vector2(x, y)), 24);
  const petal = new THREE.SphereGeometry(1, 10, 8);
  const m4 = () => new THREE.Matrix4();
  const pad = (x, z, s) => b.add(M.lotusLeaf, padGeo, m4().compose(new THREE.Vector3(x, 0.07 + R.range(0, 0.01), z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), R.range(0, 6.28)), new THREE.Vector3(s, 1, s)));
  const standing = (x, z, s) => {
    const h = R.range(0.45, 0.95) * s;
    b.add(M.lotusLeaf, new THREE.CylinderGeometry(0.012, 0.016, h, 5), m4().makeTranslation(x, h / 2, z));
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(R.range(-0.35, 0.35), R.range(0, 6.28), R.range(-0.35, 0.35)));
    b.add(M.lotusLeaf, bowl, m4().compose(new THREE.Vector3(x, h, z), q, new THREE.Vector3(s, s, s)));
  };
  const flower = (x, z, s) => {
    const h = R.range(0.25, 0.4) * s;
    b.add(M.lotusLeaf, new THREE.CylinderGeometry(0.012, 0.015, h, 5), m4().makeTranslation(x, h / 2, z));
    for (const [count, tilt, len] of [[6, 0.35, 1.0], [8, 0.8, 1.1], [8, 1.15, 1.0]]) {
      const az0 = R.range(0, 6.28);
      for (let i = 0; i < count; i++) {
        const m = m4().makeTranslation(x, h, z)
          .multiply(m4().makeRotationY(az0 + (i / count) * Math.PI * 2))
          .multiply(m4().makeRotationX(tilt))
          .multiply(m4().makeTranslation(0, 0.15 * s * len, 0))
          .multiply(m4().makeScale(0.075 * s, 0.16 * s * len, 0.035 * s));
        b.add(M.lotusFlower, petal, m);
      }
    }
    b.add(M.lotusPod, new THREE.CylinderGeometry(0.05 * s, 0.035 * s, 0.06 * s, 12), m4().makeTranslation(x, h + 0.08 * s, z));
    return new THREE.Vector3(x, h + 0.1 * s, z);
  };

  const inside = (k = 0.85) => {
    for (;;) {
      const u = R.range(-A, A) * k;
      const v = R.range(-B, B) * k;
      if ((u / A) ** 2 + (v / B) ** 2 < k * k) return toWorld(u, v);
    }
  };
  for (let c = 0; c < P.lotusClusters; c++) {
    const at = inside();
    const n = Math.round(R.range(8, 20));
    for (let i = 0; i < n; i++) {
      const x = at.x + R.range(-2.4, 2.4);
      const z = at.z + R.range(-2.4, 2.4);
      if (contains(x, z, -0.6)) pad(x, z, R.range(0.2, 0.48));
    }
    if (R.next() < 0.6) for (let i = 0; i < Math.round(R.range(1, 3)); i++) standing(at.x + R.range(-1.5, 1.5), at.z + R.range(-1.5, 1.5), R.range(0.8, 1.2));
    if (R.next() < 0.45) flower(at.x + R.range(-1, 1), at.z + R.range(-1, 1), R.range(0.9, 1.2));
  }

  // Hero lotus near the end of the pond nearest the viewpoint
  const near = toWorld(-A, 0);
  const heroAt = near.clone().addScaledVector(dir, 2.6).addScaledVector(side, 0.3);
  const hero = flower(heroAt.x, heroAt.z, 1.35);
  for (let i = 0; i < 9; i++) {
    const a = R.range(0, 6.28);
    const r = R.range(0.5, 1.6);
    pad(heroAt.x + Math.cos(a) * r, heroAt.z + Math.sin(a) * r, R.range(0.25, 0.45));
  }
  standing(heroAt.x - side.x * 0.9 + dir.x * 0.6, heroAt.z - side.z * 0.9 + dir.z * 0.6, 1.1);

  group.add(b.build('pond-plants'));

  return {
    object: group,
    contains,
    site: {
      center,
      dir,
      side,
      near,
      hero,
      start: near.clone().addScaledVector(dir, 0.5).addScaledVector(side, -0.25).setY(0.55),
      viewpoint: near.clone().addScaledVector(dir, -2.0).addScaledVector(side, 0.8).setY(1.15),
      bridge: center.clone().addScaledVector(dir, P.bridgeOffset),
    },
    update(t) {
      water.material.uniforms.uTime.value = t;
    },
  };
}
