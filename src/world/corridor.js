import * as THREE from 'three';
import { Builder } from '../core/builder.js';
import { bracketStack, tiledRoof } from './hall.js';

// A roofed corridor (kairō) running east from the gate: two rows of columns on a
// stone floor, the outer (south) side walled low with barred windows above, the
// inner (north) side open to the temple grounds; tie beams, simple brackets and a
// long tiled hip roof.
export function build({ L, M }) {
  const C = L.corridor;
  const b = new Builder();
  const len = C.x1 - C.x0;
  const half = C.half;
  const floor = 0.35;
  const n = Math.round(len / C.span);

  b.box(M.granite, len + 1.0, floor, 2 * half + 1.4, 0, floor / 2, 0);
  const yTop = floor + C.colH;
  for (let i = 0; i <= n; i++) {
    const x = -len / 2 + (i * len) / n;
    for (const z of [-half, half]) {
      b.cyl(M.granite, 0.3, 0.18, x, floor + 0.09, z, 12);
      b.cyl(M.lacquer, 0.2, C.colH, x, floor + C.colH / 2, z, 16);
      bracketStack(b, M, x, z, 0, Math.sign(z), yTop, z > 0 ? 0 : Math.PI, 1, 0.45);
    }
    b.box(M.lacquer, 0.22, 0.3, 2 * half + 0.6, x, yTop - 0.15, 0); // tie beam across
    if (i < n) {
      // Outer wall: plaster below, a barred window above
      const cx = x + len / n / 2;
      const w = len / n - 0.4;
      b.box(M.plaster, w, 1.1, 0.12, cx, floor + 0.55, half);
      b.box(M.wood, w, 1.1, 0.05, cx, floor + 1.75, half);
      for (let k = 0; k <= 8; k++) b.box(M.lattice, 0.05, 1.1, 0.07, cx - w / 2 + (w * k) / 8, floor + 1.75, half);
      b.box(M.lacquer, w, 0.14, 0.14, cx, floor + 1.15, half);
    }
  }
  for (const z of [-half, half]) b.box(M.lacquer, len + 0.6, 0.3, 0.24, 0, yTop - 0.15, z);
  const roof = { ax: len / 2 + 1.3, az: half + 1.5, depth: half + 1.5, rise: 1.7, lift: 0.3, curve: 1.3 };
  tiledRoof(b, M, roof, yTop + 0.42, { spacing: 0.3, hip: 0.12, fascia: 0.1 });
  b.box(M.roofTile, len + 0.4, 0.3, 0.35, 0, yTop + 0.42 + roof.rise + 0.1, 0);

  const group = new THREE.Group();
  group.add(b.build('corridor'));
  group.name = 'corridor';
  group.position.set((C.x0 + C.x1) / 2, 0, C.z);
  return { object: group, floorY: floor };
}
