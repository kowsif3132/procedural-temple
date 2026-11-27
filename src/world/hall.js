import * as THREE from 'three';
import { Builder } from '../core/builder.js';
import { rectHeight, rectSurface, rectEave, faces, faceToXZ } from '../core/rectroof.js';

// The main hall (kondÅ), east of the pagoda, facing south. A granite podium with
// steps; a veranda with a railing; a body of columns, lattice doors and plaster;
// a skirt roof (mokoshi) halfway up; bracket sets carrying a great hip roof with
// upturned corners, a ridge with gold shibi at both ends. The three central bays
// stand open on a dim interior with a golden Buddha on a lotus pedestal before a
// flaming mandorla, a canopy above, and candles.

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const m4 = () => new THREE.Matrix4();

export function railing(b, M, pts, y0, h = 0.9) {
  for (const p of pts) b.box(M.lacquer, 0.11, h, 0.11, p.x, y0 + h / 2, p.z);
  const top = pts.map((p) => V(p.x, y0 + h - 0.04, p.z));
  const mid = pts.map((p) => V(p.x, y0 + h * 0.5, p.z));
  for (let i = 0; i < pts.length - 1; i++) {
    b.beam(M.lacquer, top[i], top[i + 1], 0.12, 0.08);
    b.beam(M.lacquer, mid[i], mid[i + 1], 0.07, 0.06);
  }
}

export function bracketStack(b, M, x0, z0, dx, dz, ytop, rotY, tiers, reach = 0.6) {
  b.box(M.lacquer, 0.6, 0.3, 0.6, x0, ytop + 0.15, z0, rotY);
  b.box(M.lacquer, 1.5, 0.22, 0.2, x0, ytop + 0.41, z0, rotY);
  for (let i = 0; i < tiers; i++) {
    const yArm = ytop + 0.3 + i * 0.42 + 0.11;
    const v0 = -0.35 + reach * i;
    const v1 = reach * (i + 1) + 0.16;
    const vc = (v0 + v1) / 2;
    b.box(M.lacquer, 0.2, 0.22, v1 - v0, x0 + dx * vc, yArm, z0 + dz * vc, rotY);
    const vb = reach * (i + 1);
    b.box(M.ochre, 0.36, 0.2, 0.36, x0 + dx * vb, yArm + 0.21, z0 + dz * vb, rotY);
  }
  return ytop + 0.3 + tiers * 0.42;
}

export function tiledRoof(b, M, o, y, opts = {}) {
  const lift = m4().makeTranslation(0, y, 0);
  const surf = rectSurface(o);
  b.add(M.roofTile, surf, lift);
  b.add(M.roofUnder, surf, lift);
  b.add(M.wood, new THREE.TubeGeometry(rectEave(o), 512, opts.fascia ?? 0.12, 4, true), lift);
  const sp = opts.spacing ?? 0.3;
  const disc = new THREE.CylinderGeometry(0.09, 0.09, 0.08, 10);
  for (const f of faces(o)) {
    for (let u = -f.along + sp / 2; u < f.along; u += sp) {
      const vEnd = Math.max(f.out - o.depth, f.out - f.along + Math.abs(u) + 0.02);
      const vStart = f.out + 0.05;
      if (vStart - vEnd < 0.25) continue;
      const pts = [];
      for (let i = 0; i <= 10; i++) {
        const v = vStart + ((vEnd - vStart) * i) / 10;
        const [x, z] = faceToXZ(f.phi, u, v);
        const [ex, ez] = faceToXZ(f.phi, u, Math.min(v, f.out));
        pts.push(V(x, y + rectHeight(ex, ez, o) + 0.06, z));
      }
      b.add(M.roofTile, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 10, 0.065, 5, false));
      const [ex, ez] = faceToXZ(f.phi, u, f.out + 0.08);
      const [hx, hz] = faceToXZ(f.phi, u, f.out);
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, f.phi, 0, 'YXZ'));
      b.add(M.roofTile, disc, m4().compose(V(ex, y + rectHeight(hx, hz, o) + 0.06, ez), q, V(1, 1, 1)));
    }
  }
  // Hip ridges, from past each corner to the ridge (or the inner edge of a skirt roof)
  const rx = Math.max(o.ax - o.depth, 0);
  const rz = Math.max(o.az - o.depth, 0);
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, -1], [-1, 1]]) {
    const pts = [];
    for (let i = 0; i <= 16; i++) {
      const t = -0.45 + ((o.depth + 0.45) * i) / 16; // inset from the corner along both axes
      const x = sx * (o.ax - t);
      const z = sz * (o.az - t);
      const yy = t < 0 ? y + rectHeight(sx * o.ax, sz * o.az, o) + 0.15 - t * 0.9 : y + rectHeight(x, z, o) + 0.15;
      if (Math.abs(x) < rx - 1e-3 && Math.abs(z) < rz - 1e-3) break;
      pts.push(V(x, yy, z));
    }
    b.add(M.roofTile, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 32, opts.hip ?? 0.14, 6, false));
  }
}

function buddha(b, M, x, y, z) {
  const G = M.goldInside;
  // Lotus pedestal: octagonal tiers and two rows of petals
  b.add(G, new THREE.CylinderGeometry(1.35, 1.5, 0.35, 8), m4().makeTranslation(x, y + 0.175, z));
  b.add(G, new THREE.CylinderGeometry(1.0, 1.25, 0.3, 8), m4().makeTranslation(x, y + 0.5, z));
  const petal = new THREE.SphereGeometry(1, 12, 8);
  for (const [n, r, yy, tilt, sx] of [[16, 1.0, 0.7, 0.5, 0.26], [16, 0.85, 0.85, 0.3, 0.24]]) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + (r < 1 ? Math.PI / n : 0);
      const m = m4().makeTranslation(x + Math.cos(a) * r, y + yy, z + Math.sin(a) * r)
        .multiply(m4().makeRotationY(-a + Math.PI / 2))
        .multiply(m4().makeRotationX(-tilt))
        .multiply(m4().makeScale(sx, 0.32, 0.08));
      b.add(G, petal, m);
    }
  }
  const s0 = y + 0.95; // seat
  // Crossed legs, torso, shoulders
  b.add(G, petal, m4().makeTranslation(x, s0 + 0.28, z + 0.15).multiply(m4().makeScale(1.05, 0.34, 0.72)));
  const torso = [[0.0, 0], [0.5, 0], [0.56, 0.3], [0.6, 0.7], [0.66, 1.05], [0.6, 1.2], [0.3, 1.3], [0.16, 1.36], [0.0, 1.38]];
  b.add(G, new THREE.LatheGeometry(torso.map(([r, h]) => new THREE.Vector2(r, h)), 32), m4().makeTranslation(x, s0 + 0.35, z).multiply(m4().makeScale(1, 1, 0.72)));
  // Rounded shoulders and chest
  b.add(G, petal, m4().makeTranslation(x, s0 + 1.48, z).multiply(m4().makeScale(0.7, 0.24, 0.47)));
  for (const sx of [-1, 1]) b.add(G, petal, m4().makeTranslation(x + sx * 0.55, s0 + 1.42, z).multiply(m4().makeScale(0.24, 0.22, 0.26)));
  // Arms and hands resting in the lap
  for (const sx of [-1, 1]) {
    b.add(G, new THREE.CapsuleGeometry(0.15, 0.6, 6, 12), m4().makeTranslation(x + sx * 0.68, s0 + 1.15, z).multiply(m4().makeRotationZ(sx * 0.18)));
    b.add(G, new THREE.CapsuleGeometry(0.13, 0.5, 6, 12), m4().makeTranslation(x + sx * 0.4, s0 + 0.66, z + 0.3).multiply(m4().makeRotationZ(sx * 1.25)).multiply(m4().makeRotationX(0.3)));
  }
  b.add(G, petal, m4().makeTranslation(x, s0 + 0.6, z + 0.45).multiply(m4().makeScale(0.34, 0.1, 0.2)));
  // Robe: a skirt flaring over the crossed legs, a sash from the left shoulder across
  // the chest, and folds where it gathers at the waist
  const skirt = [[0.5, 0.62], [0.72, 0.5], [0.98, 0.32], [1.12, 0.14], [1.1, 0.04]];
  b.add(G, new THREE.LatheGeometry(skirt.map(([r, h]) => new THREE.Vector2(r, h)), 40), m4().makeTranslation(x, s0, z + 0.1).multiply(m4().makeScale(1, 1, 0.75)));
  const sash = new THREE.CatmullRomCurve3([
    V(x - 0.5, s0 + 1.62, z - 0.05), V(x - 0.3, s0 + 1.5, z + 0.36), V(x + 0.05, s0 + 1.12, z + 0.44),
    V(x + 0.38, s0 + 0.78, z + 0.4), V(x + 0.6, s0 + 0.5, z + 0.25),
  ]);
  b.add(G, new THREE.TubeGeometry(sash, 40, 0.07, 8, false));
  for (let i = 0; i < 4; i++) {
    const fold = new THREE.TorusGeometry(0.5 + i * 0.02, 0.022, 6, 40, Math.PI * 0.9);
    b.add(G, fold, m4().makeTranslation(x, s0 + 0.48 + i * 0.07, z + 0.04).multiply(m4().makeRotationX(Math.PI / 2)).multiply(m4().makeRotationZ(Math.PI * 0.05)).multiply(m4().makeScale(1, 0.75, 1)));
  }
  // Head: face, ears, the ushnisha and the snail-shell curls
  const hy = s0 + 2.1;
  b.add(G, new THREE.SphereGeometry(0.36, 32, 24), m4().makeTranslation(x, hy, z).multiply(m4().makeScale(0.92, 1.08, 0.95)));
  b.add(G, new THREE.CylinderGeometry(0.17, 0.2, 0.3, 16), m4().makeTranslation(x, hy - 0.4, z));
  for (const sx of [-1, 1]) {
    b.add(G, petal, m4().makeTranslation(x + sx * 0.34, hy - 0.14, z - 0.02).multiply(m4().makeScale(0.06, 0.3, 0.1))); // long earlobes
    const lid = new THREE.TorusGeometry(0.075, 0.012, 6, 16, Math.PI); // closed eyes: downturned arcs
    b.add(G, lid, m4().makeTranslation(x + sx * 0.13, hy + 0.04, z + 0.315).multiply(m4().makeRotationZ(Math.PI)).multiply(m4().makeScale(1, 0.45, 1)));
  }
  b.add(G, new THREE.TorusGeometry(0.09, 0.014, 6, 16, Math.PI), m4().makeTranslation(x, hy - 0.15, z + 0.31).multiply(m4().makeRotationZ(Math.PI)).multiply(m4().makeScale(1, 0.35, 1))); // calm mouth
  for (let i = 0; i < 3; i++) {
    const ring = new THREE.TorusGeometry(0.19 + i * 0.012, 0.018, 6, 28);
    b.add(G, ring, m4().makeTranslation(x, hy - 0.34 - i * 0.07, z).multiply(m4().makeRotationX(Math.PI / 2))); // three neck folds
  }
  b.add(G, petal, m4().makeTranslation(x, hy - 0.02, z + 0.34).multiply(m4().makeScale(0.045, 0.1, 0.05))); // nose
  b.sphere(G, 0.035, x, hy + 0.12, z + 0.34, 8, 6); // urna
  b.sphere(G, 0.2, x, hy + 0.36, z - 0.02, 20, 14); // ushnisha
  const curl = new THREE.SphereGeometry(0.04, 6, 5);
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < 180; i++) {
    const yy = 1 - (i / 179) * 1.1; // from the crown down past the temples
    if (yy < 0.05) continue;
    const r = Math.sqrt(1 - Math.min(yy * yy, 1));
    const a = i * golden;
    const px = Math.cos(a) * r;
    const pz = Math.sin(a) * r;
    if (pz > 0.55 && yy < 0.55) continue; // keep the face clear
    b.add(G, curl, m4().makeTranslation(x + px * 0.34, hy + yy * 0.39, z + pz * 0.35));
  }
  // Halo and mandorla behind the figure
  const halo = new THREE.TorusGeometry(0.7, 0.045, 8, 48);
  b.add(G, halo, m4().makeTranslation(x, hy, z - 0.45));
  b.add(G, new THREE.CircleGeometry(0.68, 48), m4().makeTranslation(x, hy, z - 0.47));
  const s = new THREE.Shape();
  const W = 1.5;
  const Hm = 3.8;
  // A pointed flame-edged oval: wide at the base, rising to a point
  const edge = (t) => W * Math.sqrt(Math.max(1 - Math.pow(t, 1.6), 0)) * (1 + 0.05 * Math.sin(t * Math.PI * 12));
  s.moveTo(-W, 0);
  for (let i = 1; i <= 30; i++) s.lineTo(-edge(i / 30), (i / 30) * Hm);
  for (let i = 29; i >= 0; i--) s.lineTo(edge(i / 30), (i / 30) * Hm);
  s.lineTo(-W, 0);
  const mandorla = new THREE.ExtrudeGeometry(s, { depth: 0.06, bevelEnabled: false, curveSegments: 6 });
  b.add(G, mandorla, m4().makeTranslation(x, s0 + 0.1, z - 0.62));
  return { head: V(x, hy, z) };
}

export function build({ L, M }) {
  const P = L.hall;
  const b = new Builder();
  const [hx0, hz0] = P.center;
  const { bx, bz } = P;
  const deck = P.podium.h;
  const colH = P.colH;

  // Podium and front steps
  b.box(M.granite, 2 * P.podium.hx, deck - 0.12, 2 * P.podium.hz, 0, (deck - 0.12) / 2, 0);
  b.box(M.granite, 2 * P.podium.hx + 0.3, 0.12, 2 * P.podium.hz + 0.3, 0, deck - 0.06, 0);
  for (let k = 0; k < 5; k++) {
    const sh = ((k + 1) * deck) / 5;
    b.box(M.granite, 7.5, sh, 0.45, 0, sh / 2, P.podium.hz + 0.45 * (4 - k) + 0.225);
  }

  // Veranda and railing (open at the front steps)
  const vx = bx + 1.6;
  const vz = bz + 1.6;
  b.box(M.wood, 2 * vx, 0.16, 2 * vz, 0, deck + 0.08, 0);
  const rx = vx - 0.1;
  const rz = vz - 0.1;
  const line = (x0, z0, x1, z1, n) => Array.from({ length: n + 1 }, (_, i) => V(x0 + ((x1 - x0) * i) / n, 0, z0 + ((z1 - z0) * i) / n));
  railing(b, M, line(-3.8, rz, -rx, rz, 5).concat(line(-rx, rz, -rx, -rz, 0).slice(1)), deck + 0.16);
  railing(b, M, line(3.8, rz, rx, rz, 5), deck + 0.16);
  railing(b, M, line(-rx, rz, -rx, -rz, 12), deck + 0.16);
  railing(b, M, line(rx, rz, rx, -rz, 12), deck + 0.16);
  railing(b, M, line(-rx, -rz, rx, -rz, 18), deck + 0.16);

  // Columns
  const xs = Array.from({ length: 8 }, (_, i) => -bx + (2 * bx * i) / 7); // seven bays: a centre bay, no column on the axis
  const zs = [-6, -3, 0, 3, 6].map((v) => (v * bz) / 6);
  const cols = [];
  for (const x of xs) for (const z of [-bz, bz]) cols.push([x, z]);
  for (const z of zs.slice(1, -1)) for (const x of [-bx, bx]) cols.push([x, z]);
  for (const [x, z] of cols) {
    b.cyl(M.granite, 0.42, 0.22, x, deck + 0.27, z, 16);
    b.cyl(M.lacquer, 0.28, colH, x, deck + 0.16 + colH / 2, z, 20);
  }
  const yTop = deck + 0.16 + colH;
  const yLow = deck + 0.16 + 3.5; // under the skirt roof

  // Walls between the columns
  const wall = (x0, z0, x1, z1, open) => {
    const len = Math.hypot(x1 - x0, z1 - z0);
    const cx = (x0 + x1) / 2;
    const cz = (z0 + z1) / 2;
    const rot = Math.atan2(-(z1 - z0), x1 - x0);
    const inset = (v) => [cx - Math.sin(rot) * 0 + v[0], cz + v[1]];
    const w = len - 0.5;
    if (open) {
      for (const sgn of [-1, 1]) b.box(M.lacquerInside, 0.08, 3.0, w / 2, cx + Math.cos(rot) * sgn * (w / 2 - 0.05), deck + 1.7, cz - Math.sin(rot) * sgn * (w / 2 - 0.05) - 0.75, rot); // door leaves swung in
    } else {
      // Lattice doors below, plaster above
      const [px, pz] = inset([0, 0]);
      b.box(M.wood, w, 3.1, 0.06, px, deck + 0.16 + 1.6, pz, rot);
      for (let i = 0; i <= 10; i++) {
        const t = -w / 2 + (w * i) / 10;
        b.box(M.lattice, 0.05, 3.1, 0.07, px + Math.cos(rot) * t, deck + 0.16 + 1.6, pz - Math.sin(rot) * t, rot);
      }
      for (let j = 0; j <= 12; j++) b.box(M.lattice, w, 0.05, 0.07, px, deck + 0.2 + j * 0.26, pz, rot);
    }
    b.box(M.plaster, w, yTop - yLow - 0.4, 0.12, cx, (yLow + 0.2 + yTop - 0.2) / 2, cz, rot);
  };
  for (let i = 0; i < xs.length - 1; i++) {
    const mid = (xs[i] + xs[i + 1]) / 2;
    wall(xs[i], bz, xs[i + 1], bz, Math.abs(mid) < bx * 0.45); // the three central bays stand open
    wall(xs[i], -bz, xs[i + 1], -bz, false);
  }
  for (let i = 0; i < zs.length - 1; i++) {
    wall(-bx, zs[i], -bx, zs[i + 1], false);
    wall(bx, zs[i], bx, zs[i + 1], false);
  }
  // Beams
  for (const [w, d, x, z] of [[2 * bx + 0.8, 0.32, 0, bz], [2 * bx + 0.8, 0.32, 0, -bz], [0.32, 2 * bz + 0.8, bx, 0], [0.32, 2 * bz + 0.8, -bx, 0]]) {
    b.box(M.lacquer, w, 0.36, d, x, yLow - 0.1, z);
    b.box(M.gold, w + 0.02, 0.05, d + 0.02, x, yLow - 0.32, z);
    b.box(M.lacquer, w, 0.4, d, x, yTop - 0.2, z);
  }

  // Skirt roof (mokoshi) around the body
  const skirt = { ax: bx + 2.5, az: bz + 2.5, depth: 2.5, rise: 1.1, lift: 0.4, curve: 1.3 };
  for (const [x, z] of cols) {
    const out = Math.abs(z) === bz ? [0, Math.sign(z)] : [Math.sign(x), 0];
    bracketStack(b, M, x, z, out[0], out[1], yLow + 0.1, Math.atan2(out[0], out[1]), 1, 0.55);
  }
  tiledRoof(b, M, skirt, yLow + 0.75, { spacing: 0.3, hip: 0.11 });

  // Bracket sets under the main eave
  let purlinTop = 0;
  for (const [x, z] of cols) {
    const out = Math.abs(z) === bz && Math.abs(x) !== bx ? [0, Math.sign(z)] : Math.abs(x) === bx && Math.abs(z) !== bz ? [Math.sign(x), 0] : [Math.sign(x) / Math.SQRT2, Math.sign(z) / Math.SQRT2];
    purlinTop = bracketStack(b, M, x, z, out[0], out[1], yTop, Math.atan2(out[0], out[1]), 3, out[0] && out[1] ? 0.8 : 0.6);
  }
  for (const f of faces({ ax: bx, az: bz })) {
    const [x, z] = faceToXZ(f.phi, 0, f.out + 1.8);
    b.box(M.lacquer, 2 * (f.along + 1.8), 0.26, 0.26, x, purlinTop + 0.13, z, f.phi);
  }

  // Main roof, ridge and gold shibi
  const roof = { ax: bx + 3.8, az: bz + 3.8, depth: bz + 3.8, rise: 5.4, lift: 1.05, curve: 1.35 };
  const yE = purlinTop + 0.3 - rectHeight(0, bz + 1.8, roof);
  // Rafters under the eave
  for (const f of faces(roof)) {
    const wallOut = f.phi % Math.PI === 0 ? bz : bx;
    const wallAlong = f.phi % Math.PI === 0 ? bx : bz;
    for (let u = -f.along + 0.18; u < f.along; u += 0.34) {
      const v0 = Math.max(wallOut - 0.1, f.out - f.along + Math.abs(u) + 0.1, Math.abs(u) > wallAlong ? wallOut + Math.abs(u) - wallAlong : 0);
      const v1 = f.out - 0.06;
      if (v1 - v0 < 0.3) continue;
      const p = (v, off) => {
        const [x, z] = faceToXZ(f.phi, u, v);
        return V(x, yE + rectHeight(x, z, roof) - off, z);
      };
      // in pieces, so the rafter follows the curved roof instead of cutting through it
      for (let k = 0; k < 4; k++) b.beam(M.lacquer, p(v0 + ((v1 - v0) * k) / 4, 0.2), p(v0 + ((v1 - v0) * (k + 1)) / 4, 0.2), 0.12, 0.13);
      const end = p(v1 + 0.035, 0.2);
      b.box(M.ochre, 0.125, 0.135, 0.03, end.x, end.y, end.z, f.phi);
    }
  }
  tiledRoof(b, M, roof, yE, { spacing: 0.32, hip: 0.18, fascia: 0.14 });
  // Between the bracket sets: plaster up to the purlins, dark boarding above, up to the roof
  for (const f of faces({ ax: bx, az: bz })) {
    const [x, z] = faceToXZ(f.phi, 0, f.out - 0.1);
    const [rx2, rz2] = faceToXZ(f.phi, 0, f.out);
    const top = yE + rectHeight(rx2, rz2, roof) - 0.35;
    b.box(M.plaster, 2 * f.along, purlinTop - 0.3 - yTop, 0.12, x, (yTop + purlinTop - 0.3) / 2, z, f.phi);
    b.box(M.wood, 2 * f.along, top - (purlinTop - 0.3), 0.12, x, (purlinTop - 0.3 + top) / 2, z, f.phi);
  }
  const ridgeY = yE + roof.rise;
  const half = roof.ax - roof.depth;
  b.box(M.roofTile, 2 * half + 0.6, 0.55, 0.6, 0, ridgeY + 0.22, 0);
  b.box(M.gold, 2 * half + 0.62, 0.07, 0.62, 0, ridgeY + 0.05, 0);
  const fin = new THREE.Shape();
  fin.moveTo(0, 0);
  fin.lineTo(0.55, 0);
  fin.bezierCurveTo(0.7, 0.7, 0.55, 1.4, 0.15, 1.95);
  fin.bezierCurveTo(0.05, 1.6, -0.15, 1.2, -0.5, 1.05);
  fin.bezierCurveTo(-0.35, 0.8, -0.2, 0.4, 0, 0);
  // Layered fins: each layer smaller and thinner, so the edges step like scales
  const layers = [[1.0, 0.42], [0.86, 0.56], [0.7, 0.7], [0.52, 0.84]].map(([sc, d]) => {
    const g = new THREE.ExtrudeGeometry(fin, { depth: d, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2, curveSegments: 14 });
    g.translate(0, 0, -d / 2);
    g.scale(sc, sc, 1);
    g.translate(0.08 * (1 - sc), 0.25 * (1 - sc), 0);
    return g;
  });
  const shibi = [];
  for (const sx of [-1, 1]) {
    const x = sx * (half + 0.15);
    const base = m4().makeTranslation(x, ridgeY + 0.45, 0).multiply(m4().makeRotationY(sx > 0 ? 0 : Math.PI)).multiply(m4().makeScale(1.3, 1.3, 1));
    for (const g of layers) b.add(M.gold, g, base);
    b.add(M.gold, new THREE.BoxGeometry(1.0, 0.25, 0.9), m4().makeTranslation(x, ridgeY + 0.5, 0));
    shibi.push(V(x, ridgeY + 1.6, 0));
  }

  // Interior: floor, ceiling, altar, Buddha, canopy, candles
  b.box(M.woodInside, 2 * bx - 0.2, 0.06, 2 * bz - 0.2, 0, deck + 0.19, 0);
  b.box(M.woodInside, 2 * bx, 0.12, 2 * bz, 0, yTop - 0.5, 0);
  b.box(M.lacquerInside, 2 * bx - 0.4, yTop - deck - 0.6, 0.1, 0, (deck + yTop) / 2, -bz + 0.2);
  const altarZ = -bz + 3.0;
  b.box(M.lacquerInside, 7.5, 0.9, 3.4, 0, deck + 0.16 + 0.45, altarZ);
  b.box(M.goldInside, 7.55, 0.06, 3.45, 0, deck + 0.16 + 0.9, altarZ);
  const fig = buddha(b, M, 0, deck + 0.16 + 0.9, altarZ);
  const canopyY = yTop - 1.1;
  b.add(M.goldInside, new THREE.TorusGeometry(1.6, 0.06, 8, 8), m4().makeTranslation(0, canopyY, altarZ).multiply(m4().makeRotationX(Math.PI / 2)));
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    b.cyl(M.goldInside, 0.02, 0.9, Math.cos(a) * 1.6, canopyY - 0.45, altarZ + Math.sin(a) * 1.6, 5);
  }
  const lights = [];
  const group = new THREE.Group();
  for (const sx of [-1, 1]) {
    const x = sx * 2.6;
    const z = altarZ + 1.9;
    b.cyl(M.bronze, 0.05, 1.3, x, deck + 0.16 + 0.65, z, 10);
    b.cyl(M.bronze, 0.22, 0.06, x, deck + 0.16 + 1.3, z, 16);
    const flame = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), M.flame);
    flame.scale.set(1, 2, 1);
    flame.position.set(x, deck + 0.16 + 1.45, z);
    group.add(flame);
    const l = new THREE.PointLight(0xffa04a, 6, 9, 2);
    l.position.set(x, deck + 0.16 + 1.6, z);
    group.add(l);
    lights.push(l);
  }
  const fill = new THREE.PointLight(0xffc07a, 22, 14, 2);
  fill.position.set(0, deck + 3.2, altarZ + 4);
  group.add(fill);

  const mesh = b.build('hall');
  group.add(mesh);
  group.name = 'hall';
  group.position.set(hx0, 0, hz0);
  const toWorld = (v) => v.clone().add(V(hx0, 0, hz0));
  return {
    object: group,
    shibi: shibi.map(toWorld),
    buddhaHead: toWorld(fig.head),
    doorway: toWorld(V(0, deck + 1.8, bz)),
    update(t) {
      const f = 1 + 0.08 * Math.sin(t * 13) + 0.05 * Math.sin(t * 7.1 + 1.0);
      for (const l of lights) l.intensity = 6 * f;
    },
  };
}
