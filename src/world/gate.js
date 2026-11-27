import * as THREE from 'three';
import { Builder } from '../core/builder.js';
import { rectHeight } from '../core/rectroof.js';
import { bracketStack, tiledRoof } from './hall.js';

// The south gate (chūmon): three bays wide and two deep on a low stone platform.
// The centre bay is the passage, its studded doors swung open; the side bays are
// walled, with barred windows above. Bracket sets carry a hip roof, and a dark
// plaque hangs under the front eave.
const V = (x, y, z) => new THREE.Vector3(x, y, z);

export function build({ L, M }) {
  const G = L.gate;
  const b = new Builder();
  const { bx, bz, colH } = G;
  const base = 0.5;

  b.box(M.granite, 2 * bx + 3, base, 2 * bz + 3, 0, base / 2, 0);
  for (const sz of [-1, 1]) {
    for (let k = 0; k < 2; k++) {
      const sh = ((k + 1) * base) / 2;
      b.box(M.granite, 4.2, sh, 0.45, 0, sh / 2, sz * (bz + 1.5 + 0.45 * (1 - k) + 0.225));
    }
  }

  const xs = [-bx, -bx / 3, bx / 3, bx];
  const zs = [-bz, 0, bz];
  for (const x of xs) {
    for (const z of zs) {
      b.cyl(M.granite, 0.45, 0.25, x, base + 0.12, z, 16);
      b.cyl(M.lacquer, 0.3, colH, x, base + colH / 2, z, 20);
    }
  }
  const yTop = base + colH;
  // Beams around the top and through the middle row
  for (const z of zs) b.box(M.lacquer, 2 * bx + 0.8, 0.4, 0.3, 0, yTop - 0.2, z);
  for (const x of xs) b.box(M.lacquer, 0.3, 0.4, 2 * bz + 0.8, x, yTop - 0.2, 0);
  for (const z of [-bz, bz]) b.box(M.lacquer, 2 * bx + 0.4, 0.26, 0.24, 0, base + colH * 0.6, z);

  // Side bays: plaster walls with a barred window; the middle row closes them
  for (const sx of [-1, 1]) {
    const cx = (sx * (bx + bx / 3)) / 2;
    const w = (2 * bx) / 3 - 0.6;
    b.box(M.plaster, w, colH - 0.4, 0.14, cx, base + (colH - 0.4) / 2, 0);
    for (const sz of [-1, 1]) {
      b.box(M.plaster, w, colH * 0.55, 0.12, cx, base + (colH * 0.55) / 2, sz * bz);
      const wy = base + colH * 0.75;
      b.box(M.wood, w * 0.8, colH * 0.26, 0.06, cx, wy, sz * bz);
      for (let i = 0; i <= 9; i++) b.box(M.lattice, 0.05, colH * 0.26, 0.08, cx - w * 0.4 + (w * 0.8 * i) / 9, wy, sz * bz);
      b.box(M.plaster, w, colH * 0.1, 0.12, cx, yTop - 0.4 - colH * 0.05, sz * bz);
    }
  }
  // The passage: doors on the middle row, swung open against the side walls
  const dw = (2 * bx) / 3 / 2 - 0.25;
  for (const sx of [-1, 1]) {
    const x = sx * (bx / 3 - 0.15);
    b.box(M.lacquerDark, 0.1, colH - 1.0, dw, x, base + (colH - 1.0) / 2, dw / 2 + 0.1);
    for (let r = 0; r < 6; r++) for (let c = 0; c < 3; c++) b.sphere(M.gold, 0.04, x - sx * 0.06, base + 0.4 + r * ((colH - 1.6) / 5), 0.35 + c * (dw - 0.5) / 2, 8, 6);
  }

  // Brackets and roof
  let purlinTop = 0;
  for (const x of xs) {
    for (const z of [-bz, bz]) {
      const corner = Math.abs(x) === bx;
      const dx = corner ? Math.sign(x) / Math.SQRT2 : 0;
      const dz = corner ? Math.sign(z) / Math.SQRT2 : Math.sign(z);
      purlinTop = bracketStack(b, M, x, z, dx, dz, yTop, Math.atan2(dx, dz), 2, corner ? 0.78 : 0.6);
    }
  }
  for (const z of [-bz, bz]) b.box(M.lacquer, 2 * bx + 2.6, 0.24, 0.24, 0, purlinTop + 0.12, Math.sign(z) * (bz + 1.2));
  for (const x of [-bx, bx]) b.box(M.lacquer, 0.24, 0.24, 2 * bz + 2.6, Math.sign(x) * (bx + 1.2), purlinTop + 0.12, 0);
  const roof = { ax: bx + 3.0, az: bz + 3.0, depth: bz + 3.0, rise: 3.6, lift: 0.85, curve: 1.35 };
  const yE = purlinTop + 0.3 - rectHeight(0, bz + 1.2, roof);
  // Boarding from the beams up to the roof, so no sky shows between the brackets
  for (const z of [-bz, bz]) b.box(M.wood, 2 * bx, yE + rectHeight(0, bz, roof) - 0.3 - yTop, 0.12, 0, (yTop + yE + rectHeight(0, bz, roof) - 0.3) / 2, z);
  for (const x of [-bx, bx]) b.box(M.wood, 0.12, yE + rectHeight(bx, 0, roof) - 0.3 - yTop, 2 * bz, x, (yTop + yE + rectHeight(bx, 0, roof) - 0.3) / 2, 0);
  tiledRoof(b, M, roof, yE, { spacing: 0.3, hip: 0.16, fascia: 0.13 });
  const half = roof.ax - roof.depth;
  const ridgeY = yE + roof.rise;
  b.box(M.roofTile, 2 * half + 0.5, 0.45, 0.5, 0, ridgeY + 0.18, 0);
  for (const sx of [-1, 1]) b.box(M.roofTile, 0.5, 0.9, 0.6, sx * (half + 0.2), ridgeY + 0.4, 0); // ridge-end tiles
  // Plaque under the front eave
  b.box(M.lacquerDark, 1.5, 2.0, 0.08, 0, yTop + 0.7, bz + 0.25);
  b.box(M.gold, 1.62, 2.12, 0.05, 0, yTop + 0.7, bz + 0.2);

  const group = new THREE.Group();
  group.add(b.build('gate'));
  group.name = 'gate';
  group.position.set(G.center[0], 0, G.center[1]);
  return { object: group, top: ridgeY };
}
