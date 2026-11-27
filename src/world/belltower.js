import * as THREE from 'three';
import { Builder } from '../core/builder.js';
import { bracketStack, railing, tiledRoof } from './hall.js';

// The bell tower (shōrō): a stone podium, a splayed boarded lower storey (hakama),
// an open upper storey with a railing, and a hip roof. Inside hangs the great
// bronze bell (bonshō) with its bands, rows of knobs and a lotus striking seat; a
// wooden log on ropes swings back and strikes it at `hitAt` (film seconds, set by
// the shot), and the bell sways after the blow.
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const m4 = () => new THREE.Matrix4();

export function build({ L, M }) {
  const T = L.belltower;
  const b = new Builder();
  const pod = 1.0;
  b.box(M.granite, 7.4, pod, 7.4, 0, pod / 2, 0);
  for (let k = 0; k < 3; k++) {
    const sh = ((k + 1) * pod) / 3;
    b.box(M.granite, 2.6, sh, 0.42, 0, sh / 2, 3.7 + 0.42 * (2 - k) + 0.21);
  }
  // Lower storey: a square frustum of dark boards, splayed outward at the foot
  const lowH = 3.2;
  const skirt = new THREE.CylinderGeometry(2.35 * Math.SQRT2, 2.95 * Math.SQRT2, lowH, 4, 1, true);
  skirt.rotateY(Math.PI / 4);
  b.add(M.wood, skirt, m4().makeTranslation(0, pod + lowH / 2, 0));
  b.box(M.lacquer, 4.9, 0.25, 4.9, 0, pod + lowH - 0.1, 0);
  const deck = pod + lowH;
  b.box(M.wood, 6.0, 0.2, 6.0, 0, deck + 0.1, 0);
  const r = 2.85;
  const edge = [V(-r, 0, r), V(r, 0, r), V(r, 0, -r), V(-r, 0, -r), V(-r, 0, r)];
  for (let i = 0; i < 4; i++) {
    const pts = [];
    for (let k = 0; k <= 5; k++) pts.push(edge[i].clone().lerp(edge[i + 1], k / 5));
    railing(b, M, pts, deck + 0.2, 0.8);
  }
  // Upper storey: four columns, beams, brackets
  const c = 2.1;
  const upH = 3.5;
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, -1], [-1, 1]]) b.cyl(M.lacquer, 0.2, upH, sx * c, deck + 0.2 + upH / 2, sz * c, 16);
  const yTop = deck + 0.2 + upH;
  for (const z of [-c, c]) b.box(M.lacquer, 2 * c + 0.6, 0.34, 0.26, 0, yTop - 0.17, z);
  for (const x of [-c, c]) b.box(M.lacquer, 0.26, 0.34, 2 * c + 0.6, x, yTop - 0.17, 0);
  let purlinTop = yTop;
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, -1], [-1, 1]]) {
    const dx = sx / Math.SQRT2;
    const dz = sz / Math.SQRT2;
    purlinTop = bracketStack(b, M, sx * c, sz * c, dx, dz, yTop, Math.atan2(dx, dz), 2, 0.75);
  }
  for (const [x, z] of [[0, c], [0, -c], [c, 0], [-c, 0]]) bracketStack(b, M, x, z, Math.sign(x), Math.sign(z), yTop, Math.atan2(Math.sign(x), Math.sign(z)), 2, 0.6);
  const roof = { ax: c + 2.5, az: c + 2.5, depth: c + 2.5, rise: 2.9, lift: 0.8, curve: 1.4 };
  const yE = purlinTop + 0.15;
  tiledRoof(b, M, roof, yE, { spacing: 0.28, hip: 0.14, fascia: 0.11 });
  b.add(M.bronze, new THREE.LatheGeometry([[0, 0], [0.22, 0], [0.22, 0.1], [0.14, 0.2], [0.18, 0.4], [0.06, 0.62], [0, 0.66]].map(([x, y]) => new THREE.Vector2(x, y)), 16), m4().makeTranslation(0, yE + roof.rise - 0.05, 0));
  // Cross beam the bell hangs from
  const beamY = yTop + 0.15;
  b.box(M.lacquer, 2 * c + 0.4, 0.34, 0.34, 0, beamY, 0);

  const group = new THREE.Group();
  group.add(b.build('belltower'));

  // The bell, hung from the beam (its own group, so it can sway)
  const bellTop = beamY - 0.3;
  const bell = new THREE.Group();
  bell.position.set(0, bellTop, 0);
  const prof = [[0, 0], [0.34, 0], [0.5, -0.07], [0.55, -0.3], [0.56, -1.0], [0.6, -1.45], [0.65, -1.62], [0.64, -1.7], [0.58, -1.7]];
  const parts = new Builder();
  parts.add(M.bellBronze, new THREE.LatheGeometry(prof.map(([x, y]) => new THREE.Vector2(x, y)), 48));
  for (const [y, rr] of [[-0.42, 0.56], [-1.08, 0.575], [-1.48, 0.615]]) {
    const ring = new THREE.TorusGeometry(rr, 0.025, 6, 48);
    ring.rotateX(Math.PI / 2);
    parts.add(M.bellBronze, ring, m4().makeTranslation(0, y, 0));
  }
  for (let q = 0; q < 4; q++) {
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 4; col++) {
        const a = (q / 4) * Math.PI * 2 + (col - 1.5) * 0.17 + Math.PI / 4;
        const y = -0.12 - row * 0.1;
        const rr = 0.52 + 0.035 * (row / 2);
        parts.sphere(M.bellBronze, 0.028, Math.cos(a) * rr, y, Math.sin(a) * rr, 8, 6);
      }
    }
  }
  // the striking seat, on the side facing +x where the log swings in
  parts.add(M.bellBronze, new THREE.CylinderGeometry(0.1, 0.12, 0.05, 16).rotateZ(Math.PI / 2), m4().makeTranslation(0.585, -1.25, 0));
  const hook = new THREE.TorusGeometry(0.14, 0.05, 8, 20);
  parts.add(M.bellBronze, hook, m4().makeTranslation(0, 0.12, 0));
  const bellMesh = parts.build('bell');
  bell.add(bellMesh);
  group.add(bell);

  // The striking log on two ropes
  const log = new THREE.Group();
  const logLen = 2.1;
  const ropeLen = beamY - (bellTop - 1.25);
  const pivot = V(0.63 + logLen / 2, beamY, 0); // at rest the log's end touches the striking seat
  log.position.copy(pivot);
  const logParts = new Builder();
  logParts.add(M.wood, new THREE.CylinderGeometry(0.16, 0.16, logLen, 16).rotateZ(Math.PI / 2), m4().makeTranslation(0, -ropeLen, 0));
  for (const sx of [-0.7, 0.7]) logParts.cyl(M.rope, 0.02, ropeLen, sx, -ropeLen / 2, 0, 6);
  log.add(logParts.build('log'));
  group.add(log);

  group.name = 'belltower';
  group.position.set(T.center[0], 0, T.center[1]);
  const seat = V(T.center[0] + 0.6, bellTop - 1.25, T.center[1]);

  const api = {
    object: group,
    seat,
    bellCenter: V(T.center[0], bellTop - 0.85, T.center[1]),
    hitAt: Infinity,
    update(t) {
      const d = t - api.hitAt;
      let th = 0;
      if (d >= -2.0 && d < -0.75) th = 0.5 * THREE.MathUtils.smootherstep(d, -2.0, -0.9); // drawn back
      else if (d >= -0.75 && d < 0) th = 0.5 * Math.cos(((d + 0.75) / 0.75) * (Math.PI / 2)); // released
      else if (d >= 0) th = 0.14 * Math.sin(Math.min(d / 0.9, 1) * Math.PI) * Math.exp(-1.2 * d); // rebound
      log.rotation.z = th; // positive swings the log's foot away from the bell (+x)
      bell.rotation.z = d > 0 ? 0.02 * Math.sin((d / 1.7) * Math.PI * 2) * Math.exp(-0.7 * d) : 0;
    },
  };
  return api;
}
