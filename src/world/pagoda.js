import * as THREE from 'three';
import { Builder } from '../core/builder.js';
import { roofHeight, roofSurface, eaveCurve } from '../core/roof.js';

// A five-storey pagoda (gojū-no-tō): granite podium with steps, and for each storey
// a body of columns, beams, studded doors, plaster and lattice windows; bracket
// sets stepping out to carry the eave; two tiers of rafters; a tiled roof with
// upturned corners, hip ridges and round tile ends; a wind bell under every corner.
// On top: the sōrin spire with its nine rings, water-flame and jewel.

const FACES = [0, Math.PI / 2, Math.PI, Math.PI * 1.5];
const CORNERS = [[1, 1], [1, -1], [-1, -1], [-1, 1]];

// (u along the face, v outward) on face phi -> world (x, z)
function toWorld(phi, u, v) {
  const c = Math.cos(phi);
  const s = Math.sin(phi);
  return [u * c + v * s, -u * s + v * c];
}

const V = (x, y, z) => new THREE.Vector3(x, y, z);

function body(b, M, w, y, h, sc) {
  const rc = 0.19 * sc;
  b.box(M.wood, 2 * w + 0.7, 0.16, 2 * w + 0.7, 0, y + 0.08, 0);
  for (const [sx, sz] of CORNERS) b.cyl(M.lacquer, rc, h, sx * w, y + h / 2, sz * w, 18);

  const third = w / 3;
  const midBeamY = y + h * 0.64;
  for (const phi of FACES) {
    for (const u of [-third, third]) {
      const [x, z] = toWorld(phi, u, w);
      b.cyl(M.lacquer, rc, h, x, y + h / 2, z, 18);
    }
    const at = (u, v) => toWorld(phi, u, v);
    let [x, z] = at(0, w);
    b.box(M.lacquer, 2 * w + 0.3, 0.24, 0.26, x, y + 0.28, z, phi); // sill
    b.box(M.lacquer, 2 * w + 0.6, 0.32, 0.28, x, y + h - 0.16, z, phi); // head beam
    b.box(M.lacquer, 2 * w + 0.2, 0.18, 0.22, x, midBeamY, z, phi); // tie beam

    // Studded double door in the centre bay
    const bay = 2 * third - 2 * rc;
    const doorBottom = y + 0.4;
    const doorH = midBeamY - 0.09 - doorBottom;
    for (const side of [-1, 1]) {
      const cu = (side * bay) / 4;
      [x, z] = at(cu, w - 0.04);
      b.box(M.lacquerDark, bay / 2 - 0.02, doorH, 0.1, x, doorBottom + doorH / 2, z, phi);
      for (let row = 0; row < 5; row++) {
        for (let col = -1; col <= 1; col++) {
          [x, z] = at(cu + col * bay * 0.13, w + 0.02);
          b.sphere(M.gold, 0.032 * sc + 0.008, x, doorBottom + ((row + 0.5) * doorH) / 5, z, 8, 6);
        }
      }
    }
    // Plaster above the door
    const transomH = y + h - 0.32 - (midBeamY + 0.09);
    [x, z] = at(0, w - 0.06);
    b.box(M.plaster, bay, transomH, 0.08, x, midBeamY + 0.09 + transomH / 2, z, phi);

    // Side bays: plaster walls with a barred lattice window
    for (const side of [-1, 1]) {
      const cu = side * 2 * third;
      const wallH = h - 0.32 - 0.4;
      [x, z] = at(cu, w - 0.06);
      b.box(M.plaster, bay, wallH, 0.08, x, y + 0.4 + wallH / 2, z, phi);
      const winW = bay * 0.62;
      const winH = h * 0.28;
      const winY = y + h * 0.42;
      [x, z] = at(cu, w - 0.01);
      b.box(M.wood, winW, winH, 0.04, x, winY, z, phi);
      [x, z] = at(cu, w + 0.02);
      b.box(M.lattice, winW + 0.1, 0.07, 0.06, x, winY + winH / 2, z, phi);
      b.box(M.lattice, winW + 0.1, 0.07, 0.06, x, winY - winH / 2, z, phi);
      for (let i = 0; i <= 7; i++) {
        [x, z] = at(cu - winW / 2 + (winW * i) / 7, w + 0.02);
        b.box(M.lattice, 0.045, winH, 0.045, x, winY, z, phi);
      }
    }
  }
}

// Bracket sets: a block on the column head, then three tiers of arm + block that
// step outward, carrying the eave purlin. Returns where the purlin sits.
function brackets(b, M, w, ytop, sc) {
  const daitoH = 0.26 * sc;
  const armH = 0.2 * sc;
  const blockH = 0.18 * sc;
  const step = 0.62 * sc;
  const tierH = armH + blockH;

  const stack = (x0, z0, dx, dz, reachScale, rotY) => {
    b.box(M.lacquer, 0.5 * sc, daitoH, 0.5 * sc, x0, ytop + daitoH / 2, z0, rotY);
    b.box(M.lacquer, 1.25 * sc, armH, 0.17 * sc, x0, ytop + daitoH + armH / 2, z0, rotY);
    for (let i = 0; i < 3; i++) {
      const yArm = ytop + daitoH + i * tierH + armH / 2;
      const v0 = -0.3 * sc + step * i * reachScale;
      const v1 = step * (i + 1) * reachScale + 0.14 * sc;
      const vc = (v0 + v1) / 2;
      b.box(M.lacquer, 0.17 * sc, armH, v1 - v0, x0 + dx * vc, yArm, z0 + dz * vc, rotY);
      const vb = step * (i + 1) * reachScale;
      b.box(M.ochre, 0.32 * sc, blockH, 0.32 * sc, x0 + dx * vb, yArm + armH / 2 + blockH / 2, z0 + dz * vb, rotY);
    }
  };

  for (const phi of FACES) {
    const [dx, dz] = toWorld(phi, 0, 1);
    for (const u of [-w / 3, w / 3]) {
      const [x0, z0] = toWorld(phi, u, w);
      stack(x0, z0, dx, dz, 1, phi);
    }
  }
  for (const [sx, sz] of CORNERS) {
    const dx = sx / Math.SQRT2;
    const dz = sz / Math.SQRT2;
    stack(sx * w, sz * w, dx, dz, 1.35, Math.atan2(dx, dz));
  }

  const purlinV = w + step * 3;
  const purlinY = ytop + daitoH + 3 * tierH + 0.11 * sc;
  for (const phi of FACES) {
    let [x, z] = toWorld(phi, 0, purlinV);
    b.box(M.lacquer, 2 * purlinV, 0.22 * sc, 0.22 * sc, x, purlinY, z, phi); // eave purlin
    [x, z] = toWorld(phi, 0, w);
    b.box(M.lacquer, 2 * w + 0.4, 0.2 * sc, 0.2 * sc, x, ytop + daitoH + armH + 0.1 * sc, z, phi); // wall purlin
  }
  return { purlinV, purlinTop: purlinY + 0.11 * sc };
}

function rafters(b, M, roof, ye, w, sc) {
  const sp = 0.26 * Math.max(sc, 0.85);
  const at = (phi, u, v, off) => {
    const [x, z] = toWorld(phi, u, v);
    return V(x, ye + roofHeight(u, v, roof) - off, z);
  };
  for (const phi of FACES) {
    for (let u = -roof.a + sp / 2; u < roof.a; u += sp) {
      const au = Math.abs(u);
      let v0 = Math.max(w - 0.05, au + 0.08);
      let v1 = roof.a - 0.75;
      if (v1 - v0 > 0.2) b.beam(M.lacquer, at(phi, u, v0, 0.26), at(phi, u, v1, 0.26), 0.1, 0.11);
      v0 = Math.max(roof.a - 1.35, au + 0.08);
      v1 = roof.a - 0.06;
      if (v1 - v0 > 0.15) {
        const p1 = at(phi, u, v1, 0.13);
        b.beam(M.lacquer, at(phi, u, v0, 0.13), p1, 0.1, 0.11);
        const [x, z] = toWorld(phi, u, v1 + 0.035);
        b.box(M.ochre, 0.105, 0.115, 0.03, x, p1.y, z, phi); // painted rafter end
      }
    }
  }
}

function roofParts(b, M, roof, ye, last) {
  const lift = new THREE.Matrix4().makeTranslation(0, ye, 0);
  const surf = roofSurface(roof);
  b.add(M.roofTile, surf, lift);
  b.add(M.roofUnder, surf, lift);
  b.add(M.wood, new THREE.TubeGeometry(eaveCurve(roof, 160), 640, 0.09, 4, true), lift);

  // Tile ridges running down the slope, each ending in a round tile at the eave.
  const sp = 0.24;
  const disc = new THREE.CylinderGeometry(0.075, 0.075, 0.07, 10);
  for (const phi of FACES) {
    for (let u = -roof.a + sp / 2; u < roof.a; u += sp) {
      const vEnd = Math.max(roof.b, Math.abs(u) + 0.02);
      const vStart = roof.a + 0.04;
      if (vStart - vEnd < 0.2) continue;
      const pts = [];
      for (let i = 0; i <= 8; i++) {
        const v = vStart + ((vEnd - vStart) * i) / 8;
        const [x, z] = toWorld(phi, u, v);
        pts.push(V(x, ye + roofHeight(u, Math.min(v, roof.a), roof) + 0.05, z));
      }
      b.add(M.roofTile, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 8, 0.052, 5, false));
      const [ex, ez] = toWorld(phi, u, roof.a + 0.07);
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, phi, 0, 'YXZ'));
      const m = new THREE.Matrix4().compose(V(ex, ye + roofHeight(u, roof.a, roof) + 0.05, ez), q, V(1, 1, 1));
      b.add(M.roofTile, disc, m);
    }
  }

  // Hip ridges along the diagonals, curling up past the corner.
  for (const [sx, sz] of CORNERS) {
    const pts = [];
    const tEnd = last ? 0.02 : roof.b;
    for (let i = 0; i <= 14; i++) {
      const t = roof.a + 0.35 + ((tEnd - roof.a - 0.35) * i) / 14;
      const y = t > roof.a
        ? ye + roofHeight(roof.a, roof.a, roof) + 0.12 + (t - roof.a) * 0.9
        : ye + roofHeight(t, t, roof) + 0.12;
      pts.push(V(sx * t, y, sz * t));
    }
    b.add(M.roofTile, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 28, 0.11, 6, false));
  }
}

function makeBell(M, k, sx, sz, pos) {
  const g = new THREE.Group();
  g.position.copy(pos);
  const profile = [[0.0, -0.13], [0.05, -0.13], [0.08, -0.16], [0.1, -0.24], [0.12, -0.36], [0.155, -0.46], [0.168, -0.49]]
    .map(([x, y]) => new THREE.Vector2(x, y));
  const parts = [
    [new THREE.CylinderGeometry(0.012, 0.012, 0.14, 6), 0, -0.065],
    [new THREE.LatheGeometry(profile, 28), 0, 0],
    [new THREE.CylinderGeometry(0.006, 0.006, 0.22, 5), 0, -0.56],
    [new THREE.BoxGeometry(0.15, 0.22, 0.01), 0, -0.76],
  ];
  for (const [geo, x, y] of parts) {
    const mesh = new THREE.Mesh(geo, M.bell);
    mesh.position.set(x, y, 0);
    mesh.castShadow = true;
    g.add(mesh);
  }
  g.rotation.y = Math.atan2(sx, sz);
  return { group: g, storey: k, corner: [sx, sz], center: pos.clone().add(V(0, -0.32, 0)), phase: k * 1.7 + sx * 0.9 + sz * 2.3 };
}

function sorin(b, M, yApex) {
  let y = yApex - 0.15;
  b.box(M.bronze, 1.0, 0.45, 1.0, 0, y + 0.225, 0); // dew basin
  y += 0.45;
  b.add(M.bronze, new THREE.SphereGeometry(0.55, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.Matrix4().makeTranslation(0, y, 0)); // inverted bowl
  y += 0.5;
  const cup = [[0.12, 0], [0.42, 0.06], [0.58, 0.22], [0.62, 0.32]].map(([r, h]) => new THREE.Vector2(r, h));
  b.add(M.gold, new THREE.LatheGeometry(cup, 28), new THREE.Matrix4().makeTranslation(0, y, 0)); // lotus cup
  y += 0.3;
  const shaftH = 4.9;
  b.cyl(M.gold, 0.1, shaftH, 0, y + shaftH / 2, 0, 12, 0.08);
  for (let i = 0; i < 9; i++) {
    const ring = new THREE.TorusGeometry(0.56 - i * 0.022, 0.055, 8, 36);
    ring.rotateX(Math.PI / 2);
    b.add(M.gold, ring, new THREE.Matrix4().makeTranslation(0, y + 0.3 + i * 0.4, 0));
  }
  // Water flame: four pierced plates around the shaft
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.bezierCurveTo(0.42, 0.1, 0.48, 0.5, 0.14, 0.72);
  s.bezierCurveTo(0.34, 0.9, 0.2, 1.05, 0, 1.15);
  s.bezierCurveTo(-0.2, 1.05, -0.34, 0.9, -0.14, 0.72);
  s.bezierCurveTo(-0.48, 0.5, -0.42, 0.1, 0, 0);
  const hole = new THREE.Path();
  hole.absarc(0, 0.45, 0.13, 0, Math.PI * 2, false);
  s.holes.push(hole);
  const flame = new THREE.ExtrudeGeometry(s, { depth: 0.04, bevelEnabled: false, curveSegments: 10 });
  flame.translate(0, 0, -0.02);
  const ys = y + 0.3 + 9 * 0.4 + 0.12;
  for (let j = 0; j < 4; j++) b.add(M.gold, flame, new THREE.Matrix4().makeRotationY((j * Math.PI) / 4).setPosition(0, ys, 0));
  b.sphere(M.gold, 0.13, 0, ys + 1.22, 0, 16, 12); // dragon car
  const jewel = [[0, 0], [0.12, 0.05], [0.16, 0.16], [0.12, 0.3], [0.04, 0.42], [0, 0.46]].map(([r, h]) => new THREE.Vector2(r, h));
  b.add(M.gold, new THREE.LatheGeometry(jewel, 24), new THREE.Matrix4().makeTranslation(0, ys + 1.33, 0));
  return ys + 1.8;
}

export function build({ L, M }) {
  const P = L.pagoda;
  const b = new Builder();
  const group = new THREE.Group();
  group.name = 'pagoda';
  const bells = [];

  // Podium with steps on all four sides
  const ph = P.podium.height;
  const pw = P.podium.half;
  b.box(M.granite, 2 * pw, ph - 0.12, 2 * pw, 0, (ph - 0.12) / 2, 0);
  b.box(M.granite, 2 * pw + 0.25, 0.12, 2 * pw + 0.25, 0, ph - 0.06, 0);
  for (const phi of FACES) {
    for (let k = 0; k < 4; k++) {
      const sh = ((k + 1) * ph) / 4;
      const [x, z] = toWorld(phi, 0, pw + 0.42 * (3 - k) + 0.21);
      b.box(M.granite, 3.4, sh, 0.42, x, sh / 2, z, phi);
    }
  }

  let y = ph;
  const storeys = [];
  for (let k = 0; k < P.storeys; k++) {
    const last = k === P.storeys - 1;
    const w = P.w1 * (1 - P.taper * k);
    const wNext = P.w1 * (1 - P.taper * (k + 1));
    const h = P.h1 - P.hStep * k;
    const sc = Math.max(w / P.w1, 0.72);
    const ytop = y + h;

    body(b, M, w, y, h, sc);
    const { purlinV, purlinTop } = brackets(b, M, w, ytop, sc);
    const roof = {
      a: w + P.overhang * (1 - 0.05 * k),
      b: last ? 0 : wNext + 0.3,
      rise: last ? P.topRise : P.rise,
      lift: P.lift * (1 - 0.06 * k),
      curve: last ? 1.35 : 1.6,
    };
    const ye = purlinTop + 0.18 - roofHeight(0, purlinV, roof); // eave height at mid-side

    // Between the bracket sets: plaster up to the purlins, dark boarding above, up to the roof
    const fillTop = ye + roofHeight(0, w, roof) - 0.3;
    const plasterTop = purlinTop - 0.25;
    for (const phi of FACES) {
      const [x, z] = toWorld(phi, 0, w - 0.08);
      b.box(M.plaster, 2 * w, plasterTop - ytop, 0.1, x, (ytop + plasterTop) / 2, z, phi);
      if (fillTop > plasterTop) b.box(M.wood, 2 * w, fillTop - plasterTop, 0.1, x, (plasterTop + fillTop) / 2, z, phi);
    }
    rafters(b, M, roof, ye, w, sc);
    roofParts(b, M, roof, ye, last);

    for (const [sx, sz] of CORNERS) {
      const t = roof.a - 0.42;
      const bell = makeBell(M, k, sx, sz, V(sx * t, ye + roofHeight(t, t, roof) - 0.3, sz * t));
      group.add(bell.group);
      bells.push(bell);
    }
    storeys.push({ w, y, h, ye, roof });
    y = ye + roof.rise;
  }
  const top = sorin(b, M, y);

  const mesh = b.build('pagoda-static');
  group.add(mesh);
  group.userData.triangles = mesh.userData.triangles;

  return {
    object: group,
    bells,
    storeys,
    height: top,
    update(t) {
      for (const bell of bells) {
        bell.group.rotation.x = 0.07 * Math.sin(t * 1.3 + bell.phase) + 0.03 * Math.sin(t * 3.1 + bell.phase * 2);
        bell.group.rotation.z = 0.05 * Math.sin(t * 1.7 + bell.phase * 1.3);
      }
    },
  };
}
