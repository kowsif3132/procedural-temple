import * as THREE from 'three';

// A square hip roof between an eave square of half-size a and an inner square of
// half-size b (0 for a roof that rises to an apex). Heights are relative to the
// eave at mid-side. The surface is concave (it sags toward the eave) and the
// corners sweep upward.
//   o = { a, b, rise, lift, curve }
export function roofHeight(x, z, o) {
  const ax = Math.abs(x);
  const az = Math.abs(z);
  const r = Math.max(ax, az);
  const s = THREE.MathUtils.clamp((o.a - r) / (o.a - o.b), 0, 1);
  const q = r > 1e-6 ? Math.min(ax, az) / r : 0; // 0 mid-side, 1 on the hip line
  return o.rise * Math.pow(s, o.curve ?? 1.6) + o.lift * Math.pow(q, 6) * Math.pow(1 - s, 2);
}

// Point on the square ring of half-size r at angle th (vertices land exactly on the corners).
function ring(th, r) {
  const c = Math.cos(th);
  const s = Math.sin(th);
  const d = 1 / Math.max(Math.abs(c), Math.abs(s));
  return [c * d * r, s * d * r];
}

export function roofSurface(o, segs = 128, rings = 18) {
  const pos = [];
  const uv = [];
  const idx = [];
  for (let j = 0; j <= rings; j++) {
    const s = j / rings;
    const r = o.a + (o.b - o.a) * s;
    for (let i = 0; i <= segs; i++) {
      const [x, z] = ring((i / segs) * Math.PI * 2, r);
      pos.push(x, roofHeight(x, z, o), z);
      uv.push(i / segs, s);
    }
  }
  for (let j = 0; j < rings; j++) {
    for (let i = 0; i < segs; i++) {
      const a = j * (segs + 1) + i;
      const b = a + segs + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

export function eaveCurve(o, segs = 128) {
  const pts = [];
  for (let i = 0; i < segs; i++) {
    const [x, z] = ring((i / segs) * Math.PI * 2, o.a);
    pts.push(new THREE.Vector3(x, roofHeight(x, z, o), z));
  }
  return new THREE.CatmullRomCurve3(pts, true, 'centripetal');
}
