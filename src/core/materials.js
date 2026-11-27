import * as THREE from 'three';

function canvasTexture(size, draw, repeat) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  draw(canvas.getContext('2d'), size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  if (repeat) tex.repeat.set(repeat[0], repeat[1]);
  return tex;
}

function speckle(R, base, count, spread, size) {
  return (g, s) => {
    g.fillStyle = base;
    g.fillRect(0, 0, s, s);
    for (let i = 0; i < count; i++) {
      const v = R.range(-spread, spread);
      g.fillStyle = `rgba(${128 + v},${126 + v},${120 + v},0.35)`;
      g.fillRect(R.range(0, s), R.range(0, s), R.range(1, size), R.range(1, size));
    }
  };
}

// Weathering: a slow 3D noise in world space darkens and lightens a material a
// little, so lacquer, gold and tiles look handled and aged instead of factory-new.
// Strength and scale are uniforms, so every weathered material shares one program.
const WEATHER_GLSL = /* glsl */ `
  varying vec3 vWPos;
  uniform float uWScale, uWAmount;
  float w_hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float w_noise(vec3 x) {
    vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(w_hash(i), w_hash(i + vec3(1,0,0)), f.x), mix(w_hash(i + vec3(0,1,0)), w_hash(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(w_hash(i + vec3(0,0,1)), w_hash(i + vec3(1,0,1)), f.x), mix(w_hash(i + vec3(0,1,1)), w_hash(i + vec3(1,1,1)), f.x), f.y), f.z);
  }
  float w_fbm(vec3 p) { return 0.55 * w_noise(p) + 0.3 * w_noise(p * 2.7) + 0.15 * w_noise(p * 7.3); }
`;

export function weather(mat, scale, amount) {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uWScale = { value: scale };
    shader.uniforms.uWAmount = { value: amount };
    shader.vertexShader = 'varying vec3 vWPos;\n' + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vec4 wW = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        wW = instanceMatrix * wW;
      #endif
      vWPos = (modelMatrix * wW).xyz;`);
    shader.fragmentShader = WEATHER_GLSL + shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      float wn = w_fbm(vWPos * uWScale);
      diffuseColor.rgb *= mix(1.0 - uWAmount, 1.0 + uWAmount * 0.35, smoothstep(0.25, 0.75, wn));`);
  };
  mat.customProgramCacheKey = () => 'weathered';
  return mat;
}

// The shared material set. Textures are drawn with the seeded generator, so they
// are identical on every load.
export function makeMaterials(rng) {
  const R = rng('materials');
  const std = (o) => new THREE.MeshStandardMaterial(o);

  const gravelMap = canvasTexture(512, (g, s) => {
    g.fillStyle = '#c4baa6';
    g.fillRect(0, 0, s, s);
    for (let i = 0; i < 14000; i++) {
      const v = Math.floor(R.range(150, 232));
      g.fillStyle = `rgb(${v},${v - 7},${v - 20})`;
      g.beginPath();
      g.arc(R.range(0, s), R.range(0, s), R.range(0.6, 2.3), 0, Math.PI * 2);
      g.fill();
    }
  });
  const mossMap = canvasTexture(256, (g, s) => {
    g.fillStyle = '#5d6c3d';
    g.fillRect(0, 0, s, s);
    for (let i = 0; i < 6000; i++) {
      const v = R.range(-22, 22);
      g.fillStyle = `rgb(${92 + v},${110 + v},${58 + v * 0.6})`;
      g.fillRect(R.range(0, s), R.range(0, s), R.range(1, 3), R.range(1, 3));
    }
  }, [200, 200]);
  const stoneMap = canvasTexture(256, speckle(R, '#a19d94', 3500, 40, 4), [3, 3]);
  const plasterMap = canvasTexture(128, (g, s) => {
    g.fillStyle = '#efe9da';
    g.fillRect(0, 0, s, s);
    for (let i = 0; i < 700; i++) {
      const v = R.range(-10, 6);
      g.fillStyle = `rgba(${222 + v},${214 + v},${196 + v},0.25)`;
      g.fillRect(R.range(0, s), R.range(0, s), R.range(2, 6), R.range(2, 6));
    }
  }, [2, 2]);

  const M = {
    gravel: std({ map: gravelMap, roughness: 1.0 }),
    moss: std({ map: mossMap, roughness: 1.0 }),
    hill: std({ color: 0x5f7a5c, roughness: 1.0, flatShading: true }),
    granite: std({ map: stoneMap, roughness: 0.85 }),
    rock: std({ color: 0x8e8b83, roughness: 0.95, flatShading: true }),
    lacquer: std({ color: 0xc23a1c, roughness: 0.42 }),
    lacquerDark: std({ color: 0x7e1f12, roughness: 0.4 }),
    ochre: std({ color: 0xe2b452, roughness: 0.55 }),
    plaster: std({ map: plasterMap, roughness: 0.92 }),
    lattice: std({ color: 0x2c5a4a, roughness: 0.55 }),
    wood: std({ color: 0x5a3b26, roughness: 0.75 }),
    roofTile: std({ color: 0x3e3b39, roughness: 0.5, metalness: 0.12 }),
    roofUnder: std({ color: 0x6a4530, roughness: 0.8, side: THREE.BackSide }),
    gold: std({ color: 0xdcab4c, roughness: 0.26, metalness: 1.0 }),
    bronze: std({ color: 0xa47f40, roughness: 0.38, metalness: 1.0 }),
    bell: std({ color: 0xc3963f, roughness: 0.32, metalness: 1.0, side: THREE.DoubleSide }),
    // Inside the hall: the sky light is mostly blocked, so these take little of it
    goldInside: std({ color: 0xe0ae4e, roughness: 0.3, metalness: 1.0, envMapIntensity: 0.55 }),
    woodInside: std({ color: 0x4a3020, roughness: 0.5, envMapIntensity: 0.12 }),
    lacquerInside: std({ color: 0x6e1a10, roughness: 0.75, envMapIntensity: 0.12 }),
    flame: std({ color: 0xffd08a, emissive: 0xff9a3a, emissiveIntensity: 6 }),
    mud: std({ color: 0x3b3628, roughness: 0.9 }),
    lotusLeaf: std({ color: 0x4d7a34, roughness: 0.55, side: THREE.DoubleSide }),
    lotusFlower: std({ color: 0xf2a9bd, roughness: 0.6, emissive: 0x3a0c18, emissiveIntensity: 0.25 }),
    lotusPod: std({ color: 0xd8c25a, roughness: 0.6 }),
    trunk: std({ color: 0x46352a, roughness: 1.0, flatShading: true }),
    pine: std({ color: 0x2c4c31, roughness: 0.9, flatShading: true }),
    maple: std({ color: 0xbd4f26, roughness: 0.85, flatShading: true }),
    cherry: std({ color: 0xe8abb9, roughness: 0.85, flatShading: true }),
    stone: std({ map: stoneMap, roughness: 0.9 }), // lanterns and bases, weathered more
    lanternGlow: std({ color: 0xffe0b0, emissive: 0xff9a40, emissiveIntensity: 1.4, roughness: 0.6 }),
    bellBronze: std({ color: 0x6b5a3e, roughness: 0.48, metalness: 0.9, side: THREE.DoubleSide }),
    rope: std({ color: 0x8a7a5a, roughness: 1.0 }),
    moss2: std({ color: 0x55663a, roughness: 1.0, flatShading: true }), // clipped shrubs
  };
  for (const [name, scale, amount] of [
    ['lacquer', 0.9, 0.16], ['lacquerDark', 0.9, 0.16], ['ochre', 1.5, 0.15], ['wood', 1.2, 0.2],
    ['roofTile', 1.3, 0.28], ['gold', 2.5, 0.14], ['bronze', 2.0, 0.22], ['bell', 3.0, 0.18],
    ['granite', 0.7, 0.16], ['plaster', 0.6, 0.07], ['goldInside', 2.5, 0.12], ['stone', 1.1, 0.3],
    ['bellBronze', 2.2, 0.35],
  ]) weather(M[name], scale, amount);
  return M;
}
