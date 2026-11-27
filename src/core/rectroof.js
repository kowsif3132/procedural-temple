import * as THREE from 'three';

// Rectangular hip roof: eave rectangle of half-sizes (ax, az); the surface rises
// `rise` over a horizontal depth `depth` from every eave (a hip roof when
// depth = az: the ridge runs along x). Concave profile, upturned corners.
// Heights are relative to the eave at mid-side.  o = { ax, az, depth, rise, lift, curve }
export function rectHeight(x, z, o) {
  const dx = Math.max(o.ax - Math.abs(x), 0);
  const dz = Math.max(o.az - Math.abs(z), 0);
  const d = Math.min(dx, dz);
  const s = THREE.MathUtils.clamp(d / o.depth, 0, 1);
  const q = 1 - Math.abs(dx - dz) / (dx + dz + 1e-6); // 1 on the hip lines
  return o.rise * Math.pow(s, o.curve ?? 1.5) + o.lift * Math.pow(q, 8) * Math.pow(1 - s, 2);
}

// Points around a rectangle with a fixed number per side, corners included.
function perimeter(hx, hz, perSide) {
  const pts = [];
  const corners = [[hx, hz], [-hx, hz], [-hx, -hz], [hx, -hz]];
  for (let c = 0; c < 4; c++) {
    const [x0, z0] = corners[c];
    const [x1, z1] = corners[(c + 1) % 4];
    for (let i = 0; i < perSide; i++) {
      const t = i / perSide;
      pts.push([x0 + (x1 - x0) * t, z0 + (z1 - z0) * t]);
    }
  }
  return pts;
}

export function rectSurface(o, perSide = 48, rings = 20) {
  const pos = [];
  const uv = [];
  const idx = [];
  const n = perSide * 4;
  for (let j = 0; j <= rings; j++) {
    const s = j / rings;
    const inset = o.depth * s;
    const ring = perimeter(Math.max(o.ax - inset, 0), Math.max(o.az - inset, 0), perSide);
    for (let i = 0; i <= n; i++) {
      const [x, z] = ring[i % n];
      pos.push(x, rectHeight(x, z, o), z);
      uv.push(i / n, s);
    }
  }
  for (let j = 0; j < rings; j++) {
    for (let i = 0; i < n; i++) {
      const a = j * (n + 1) + i;
      const b = a + n + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1); // same winding as roof.js: front faces up
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

export function rectEave(o, perSide = 64) {
  const pts = perimeter(o.ax, o.az, perSide).map(([x, z]) => new THREE.Vector3(x, rectHeight(x, z, o), z));
  return new THREE.CatmullRomCurve3(pts, true, 'centripetal');
}

// The four faces: outward direction, half-length along the face, half-depth outward.
export function faces(o) {
  return [
    { phi: 0, along: o.ax, out: o.az }, // south (+z)
    { phi: Math.PI / 2, along: o.az, out: o.ax }, // east (+x)
    { phi: Math.PI, along: o.ax, out: o.az }, // north
    { phi: Math.PI * 1.5, along: o.az, out: o.ax }, // west
  ];
}

// (u along the face, v outward) on face phi -> (x, z)
export function faceToXZ(phi, u, v) {
  const c = Math.cos(phi);
  const s = Math.sin(phi);
  return [u * c + v * s, -u * s + v * c];
}
