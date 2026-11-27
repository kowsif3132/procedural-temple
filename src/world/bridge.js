import * as THREE from 'three';
import { Builder } from '../core/builder.js';

// Arched vermilion bridge (taiko-bashi) across the pond: a parabolic deck of planks,
// lacquered stringers, paired pillars standing in the water with braces, a railing
// whose top rail follows the arch, bronze onion finials (giboshi) on the main posts,
// and granite abutments on the banks.
export function build({ L, M, modules }) {
  const B = L.bridge;
  const site = modules.pond.site;
  const half = B.length / 2;
  const W = B.width;
  const deckY = (x) => B.endY + B.rise * (1 - (x / half) ** 2);
  const slope = (x) => Math.atan((-2 * B.rise * x) / (half * half));
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const m4 = () => new THREE.Matrix4();
  const b = new Builder();

  // Deck planks
  for (let x = -half; x <= half + 1e-6; x += 0.25) {
    b.add(M.wood, new THREE.BoxGeometry(0.235, 0.08, W), m4().makeTranslation(x, deckY(x) - 0.04, 0).multiply(m4().makeRotationZ(slope(x))));
  }
  // Stringers along both edges, and cross beams
  for (const z of [-W / 2 + 0.08, W / 2 - 0.08]) {
    for (let x = -half; x < half - 1e-6; x += 0.5) {
      const x1 = Math.min(x + 0.5, half);
      b.beam(M.lacquer, V(x, deckY(x) - 0.24, z), V(x1, deckY(x1) - 0.24, z), 0.16, 0.32);
    }
  }
  for (let x = -half + 0.5; x < half; x += 1.0) b.add(M.lacquer, new THREE.BoxGeometry(0.14, 0.14, W - 0.1), m4().makeTranslation(x, deckY(x) - 0.4, 0));

  // Pillars in the water, braced in pairs
  for (const f of [-0.62, -0.28, 0.28, 0.62]) {
    const x = f * half;
    const top = deckY(x) - 0.4;
    for (const z of [-W / 2 + 0.25, W / 2 - 0.25]) b.cyl(M.lacquer, 0.13, top + 0.4, x, (top - 0.4) / 2, z, 12);
    b.box(M.lacquer, 0.12, 0.16, W - 0.3, x, top * 0.55, 0);
  }

  // Railing
  const n = Math.round(B.length / 1.15);
  const onion = new THREE.LatheGeometry([[0, 0], [0.075, 0], [0.075, 0.05], [0.1, 0.1], [0.115, 0.16], [0.085, 0.23], [0.035, 0.29], [0.012, 0.33], [0, 0.35]].map(([r, y]) => new THREE.Vector2(r, y)), 20);
  for (const z of [-W / 2, W / 2]) {
    const top = [];
    const mid = [];
    for (let i = 0; i <= n; i++) {
      const x = -half + (i * B.length) / n;
      const main = i === 0 || i === n || i === n / 2 || i === Math.floor(n / 2);
      const s = main ? 0.15 : 0.11;
      b.add(M.lacquer, new THREE.BoxGeometry(s, 1.0, s), m4().makeTranslation(x, deckY(x) + 0.45, z));
      if (main) b.add(M.bronze, onion, m4().makeTranslation(x, deckY(x) + 0.95, z));
      top.push(V(x, deckY(x) + 0.88, z));
      mid.push(V(x, deckY(x) + 0.45, z));
    }
    b.add(M.lacquer, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(top), n * 8, 0.055, 6, false));
    b.add(M.lacquer, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(mid), n * 8, 0.035, 6, false));
  }

  // Abutments
  for (const sx of [-1, 1]) b.box(M.granite, 1.3, B.endY + 0.35, W + 0.7, sx * (half + 0.35), (B.endY + 0.35) / 2 - 0.1, 0);

  const mesh = b.build('bridge');
  const group = new THREE.Group();
  group.name = 'bridge';
  group.add(mesh);
  // Span across the pond: local x runs along the pond's short axis.
  group.position.copy(site.bridge);
  group.rotation.y = Math.atan2(-site.side.z, site.side.x);
  return { object: group };
}
