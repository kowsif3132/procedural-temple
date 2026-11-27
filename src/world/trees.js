import * as THREE from 'three';
import { Builder } from '../core/builder.js';

// Branching trees. Each tree is a recursive skeleton: every branch splits into two
// or three children that turn away from their parent, get shorter and thinner, and
// bend toward a species tropism. Branches become tapered tubes (merged into one
// mesh); branch tips carry leaf cards (one instanced mesh per species).
//   pine   - a leaning trunk with a leader and near-horizontal limbs ending in flat needle pads
//   maple  - a short trunk splitting into a wide dome of fine twigs, autumn red
//   cherry - a spreading crown with blossom

const SPECIES = {
  pine: { depth: 4, trunk: [2.6, 3.4], radius: [0.26, 0.34], kids: [2, 3], spread: [0.8, 1.25], len: [0.62, 0.76], taper: 0.66, flatten: 0.8, leader: true, lean: 0.22, cards: 9, size: [1.0, 1.5], pad: 0.35 },
  maple: { depth: 5, trunk: [1.5, 2.2], radius: [0.2, 0.27], kids: [2, 3], spread: [0.45, 0.85], len: [0.7, 0.84], taper: 0.66, up: 0.22, lean: 0.08, cards: 5, size: [0.8, 1.15], pad: 1 },
  cherry: { depth: 5, trunk: [1.3, 1.9], radius: [0.22, 0.3], kids: [2, 3], spread: [0.65, 1.0], len: [0.7, 0.85], taper: 0.66, droop: 0.12, lean: 0.12, cards: 5, size: [0.8, 1.1], pad: 0.9 },
};

const Y = new THREE.Vector3(0, 1, 0);
const tmp = new THREE.Vector3();

function randomUnit(R) {
  const a = R.range(0, Math.PI * 2);
  const z = R.range(-1, 1);
  const s = Math.sqrt(1 - z * z);
  return new THREE.Vector3(Math.cos(a) * s, z, Math.sin(a) * s);
}

function perpendicular(v) {
  const p = Math.abs(v.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
  return p.cross(v).normalize();
}

function grow(spec, R, p, dir, len, rad, depth, out) {
  const end = p.clone().addScaledVector(dir, len);
  const mid = p.clone().lerp(end, 0.5).addScaledVector(randomUnit(R), len * 0.07);
  const r1 = rad * spec.taper;
  out.segs.push([p, mid, rad, (rad + r1) / 2], [mid, end, (rad + r1) / 2, r1]);
  if (depth === 0 || r1 < 0.016) {
    out.tips.push({ pos: end, dir });
    return;
  }
  const n = Math.round(R.range(spec.kids[0], spec.kids[1]));
  const az0 = R.range(0, Math.PI * 2);
  const base = perpendicular(dir);
  for (let i = 0; i < n; i++) {
    const nd = dir.clone();
    if (spec.leader && i === 0) {
      nd.applyAxisAngle(base.clone().applyAxisAngle(dir, az0), R.range(0.1, 0.3));
    } else {
      const axis = base.clone().applyAxisAngle(dir, az0 + (i / n) * Math.PI * 2);
      nd.applyAxisAngle(axis, R.range(spec.spread[0], spec.spread[1]));
      if (spec.flatten) nd.y *= 1 - spec.flatten;
      if (spec.up) nd.y += spec.up;
      if (spec.droop && depth <= 2) nd.y -= spec.droop;
    }
    nd.normalize();
    const childLen = len * R.range(spec.len[0], spec.len[1]) * (spec.leader && i === 0 ? 0.85 : 1);
    grow(spec, R, end, nd, childLen, r1 * (i === 0 ? 1 : 0.86), depth - 1, out);
  }
}

export function makeTree(species, R, x, z, scale, cards, builder, bark) {
  const spec = SPECIES[species];
  const out = { segs: [], tips: [] };
  const lean = new THREE.Vector3(R.range(-1, 1), 0, R.range(-1, 1)).normalize().multiplyScalar(spec.lean);
  const dir = new THREE.Vector3(0, 1, 0).add(lean).normalize();
  const len = R.range(spec.trunk[0], spec.trunk[1]) * scale;
  grow(spec, R, new THREE.Vector3(x, -0.2, z), dir, len, R.range(spec.radius[0], spec.radius[1]) * scale, spec.depth, out);

  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  for (const [a, b, r0, r1] of out.segs) {
    const l = a.distanceTo(b);
    tmp.subVectors(b, a).normalize();
    q.setFromUnitVectors(Y, tmp);
    m.compose(tmp.addVectors(a, b).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1));
    builder.add(bark, new THREE.CylinderGeometry(r1 + 0.004, r0 + 0.004, l * 1.04, r0 > 0.08 ? 8 : 5, 1, true), m);
  }

  const e = new THREE.Euler();
  for (const tip of out.tips) {
    for (let i = 0; i < spec.cards; i++) {
      const off = randomUnit(R).multiplyScalar(R.range(0.1, 0.55) * scale);
      off.y *= spec.pad;
      const s = R.range(spec.size[0], spec.size[1]) * scale;
      if (species === 'pine') e.set(-Math.PI / 2 + R.range(-0.35, 0.35), R.range(0, 6.28), R.range(-0.3, 0.3), 'YXZ');
      else e.set(R.range(0, 6.28), R.range(0, 6.28), R.range(0, 6.28));
      cards[species].push(new THREE.Matrix4().compose(tip.pos.clone().add(off), q.setFromEuler(e), new THREE.Vector3(s, s, s)));
    }
  }
}

function distToSegment(x, z, a, b) {
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const t = THREE.MathUtils.clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz), 0, 1);
  return Math.hypot(x - (a[0] + t * dx), z - (a[1] + t * dz));
}

export function build({ L, M, rng, modules, foliage }) {
  const R = rng('trees');
  const builder = new Builder();
  const cards = { pine: [], maple: [], cherry: [] };
  const pond = modules.pond;
  const view = pond.site.viewpoint;
  const corridors = [
    ...L.corridors,
    [[view.x, view.z], [0, 0], 8],
    [[pond.site.start.x, pond.site.start.z], [0, 0], 7],
  ];
  const clear = (x, z) => {
    const c = L.courtyard.half + 2.5;
    if (Math.abs(x) < c && Math.abs(z) < c) return false;
    if (Math.abs(x) < 3.5 && z > 0) return false; // path
    if (pond.contains(x, z, 4)) return false;
    if (L.keepClear.some(([x0, z0, x1, z1]) => x > x0 && x < x1 && z > z0 && z < z1)) return false;
    return corridors.every(([a, b, w]) => distToSegment(x, z, a, b) > w);
  };

  for (const t of L.trees.hero) makeTree(t.species, R, t.x, t.z, t.scale, cards, builder, foliage.bark);

  // A spray of maple leaves for the backlit close-up: a twig reaching in from the
  // upper left of the frame, carrying a cloud of leaf cards.
  const sp = new THREE.Vector3(...L.mapleShot.spray);
  const twig = new THREE.CatmullRomCurve3([
    sp.clone().add(new THREE.Vector3(0.6, 1.7, -1.6)),
    sp.clone().add(new THREE.Vector3(0.35, 0.85, -0.7)),
    sp.clone().add(new THREE.Vector3(0.05, 0.1, 0.1)),
  ]);
  builder.add(foliage.bark, new THREE.TubeGeometry(twig, 24, 0.028, 6, false));
  const e = new THREE.Euler();
  const q = new THREE.Quaternion();
  for (let i = 0; i < 52; i++) {
    const t = R.next();
    const p = twig.getPoint(0.35 + t * 0.65).add(new THREE.Vector3(R.range(-0.45, 0.45), R.range(-0.35, 0.3), R.range(-0.45, 0.45)));
    const s = R.range(0.26, 0.48);
    e.set(R.range(0, 6.28), R.range(0, 6.28), R.range(0, 6.28));
    cards.maple.push(new THREE.Matrix4().compose(p, q.setFromEuler(e), new THREE.Vector3(s, s, s)));
  }
  let placed = 0;
  let guard = 0;
  while (placed < L.trees.count && guard++ < 20000) {
    const a = R.range(0, Math.PI * 2);
    const r = R.range(L.trees.radius[0], L.trees.radius[1]);
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    if (!clear(x, z)) continue;
    const pick = R.next();
    const species = pick < 0.45 ? 'pine' : pick < 0.78 ? 'maple' : 'cherry';
    makeTree(species, R, x, z, R.range(1.0, 1.45) * (species === 'pine' ? 1.15 : 1), cards, builder, foliage.bark);
    placed++;
  }

  const group = builder.build('trees');

  // A forest ring beyond the garden, cheap and instanced, so wide and aerial views
  // see woodland to the hills instead of bare ground.
  const F = L.forest;
  const trunkGeo = new THREE.CylinderGeometry(0.25, 0.4, 4, 6);
  trunkGeo.translate(0, 2, 0);
  const crownGeo = new THREE.IcosahedronGeometry(1, 1);
  const kinds = { pine: [], maple: [], cherry: [] };
  const trunks = [];
  for (let i = 0; i < F.count; i++) {
    const a = R.range(0, Math.PI * 2);
    const r = R.range(F.radius[0], F.radius[1]);
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    if (pond.contains(x, z, 4) || L.keepClear.some(([x0, z0, x1, z1]) => x > x0 && x < x1 && z > z0 && z < z1)) continue;
    if (Math.abs(x) < 6 && z > 0) continue; // the approach to the gate
    const s = R.range(1.6, 2.8);
    const pick = R.next();
    const kind = pick < 0.55 ? 'pine' : pick < 0.85 ? 'maple' : 'cherry';
    trunks.push(new THREE.Matrix4().compose(new THREE.Vector3(x, 0, z), new THREE.Quaternion(), new THREE.Vector3(s, s, s)));
    for (let k = 0; k < 3; k++) {
      const off = new THREE.Vector3(R.range(-1.4, 1.4), R.range(4.2, 6.2), R.range(-1.4, 1.4)).multiplyScalar(s);
      const sc = R.range(2.0, 2.9) * s;
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(R.range(0, 3), R.range(0, 3), 0));
      kinds[kind].push(new THREE.Matrix4().compose(off.add(new THREE.Vector3(x, 0, z)), q, new THREE.Vector3(sc, sc * (kind === 'pine' ? 0.6 : 0.85), sc)));
    }
  }
  const inst = (geo, mat, list, name) => {
    const mesh = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach((m, i) => mesh.setMatrixAt(i, m));
    mesh.receiveShadow = true;
    mesh.name = name;
    group.add(mesh);
  };
  inst(trunkGeo, M.trunk, trunks, 'forest-trunks');
  for (const kind of Object.keys(kinds)) inst(crownGeo, M[kind], kinds[kind], `forest-${kind}`);
  const quad = new THREE.PlaneGeometry(1, 1);
  const tint = new THREE.Color();
  for (const species of Object.keys(cards)) {
    const list = cards[species];
    const mesh = new THREE.InstancedMesh(quad, foliage[species], list.length);
    list.forEach((mat, i) => {
      mesh.setMatrixAt(i, mat);
      mesh.setColorAt(i, tint.setHSL(0, 0, R.range(0.82, 1.0)));
    });
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.name = `leaves-${species}`;
    group.add(mesh);
  }
  return { object: group };
}
