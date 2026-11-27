import * as THREE from 'three';

// Sky dome: blue gradient, sun disc and glow, and drifting procedural clouds lit
// from the sun's side. The same shader is rendered into the environment map.
export const SKY = {
  top: new THREE.Color(0x2c66b8),
  horizon: new THREE.Color(0xc3d6ea),
  bottom: new THREE.Color(0x8f9a84),
};

export function makeSky(sunDir, radius = 900) {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTop: { value: SKY.top },
      uHorizon: { value: SKY.horizon },
      uBottom: { value: SKY.bottom },
      uSun: { value: sunDir.clone().normalize() },
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uTop;
      uniform vec3 uHorizon;
      uniform vec3 uBottom;
      uniform vec3 uSun;
      uniform float uTime;
      varying vec3 vDir;

      float hash(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash(i), b = hash(i + vec2(1.0, 0.0));
        float c = hash(i + vec2(0.0, 1.0)), d = hash(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }
      float fbm(vec2 p) {
        float v = 0.0, a = 0.5;
        mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
        for (int i = 0; i < 6; i++) { v += a * noise(p); p = m * p; a *= 0.5; }
        return v;
      }

      void main() {
        vec3 d = normalize(vDir);
        float h = d.y;
        vec3 c = h > 0.0 ? mix(uHorizon, uTop, pow(h, 0.45)) : mix(uHorizon, uBottom, clamp(-h * 6.0, 0.0, 1.0));
        float s = max(dot(d, uSun), 0.0);
        vec3 sunCol = vec3(1.0, 0.86, 0.66);
        c += sunCol * (pow(s, 1800.0) * 24.0 + pow(s, 64.0) * 0.35 + pow(s, 6.0) * 0.1);

        if (h > 0.0) {
          vec2 uv = d.xz / (h + 0.12) * 0.9 + vec2(uTime * 0.012, uTime * 0.004);
          float n = fbm(uv * 1.3);
          float cov = smoothstep(0.5, 0.8, n);
          float toward = fbm(uv * 1.3 + uSun.xz * 0.08);
          float lit = clamp(0.6 + (n - toward) * 5.0, 0.3, 1.0);
          vec3 cloud = mix(vec3(0.5, 0.56, 0.68), vec3(1.2, 1.13, 1.02), lit);
          cloud += sunCol * pow(s, 10.0) * 0.8 * (1.0 - cov);
          c = mix(c, cloud, cov * smoothstep(0.0, 0.2, h) * 0.95);
        }
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 48, 24), material);
  mesh.name = 'sky';
  mesh.frustumCulled = false;
  mesh.renderOrder = -1;
  return mesh;
}
