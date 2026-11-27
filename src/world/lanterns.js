import * as THREE from 'three';
import { Builder } from '../core/builder.js';

// Stone lanterns (kasuga dōrō) along the path and in front of the hall: a
// hexagonal base, a shaft with a ring, a platform, a firebox with a warm glow, a
// flared roof with curled corners and a jewel on top. The first one, outside the
// gate, has a real flame light for the opening shot.
const m4 = () => new THREE.Matrix4();

function lantern(b, M, x, z, s, rot) {
  const at = (y) => m4().makeTranslation(x, y * s, z).multiply(m4().makeRotationY(rot)).multiply(m4().makeScale(s, s, s));
  b.add(M.stone, new THREE.CylinderGeometry(0.42, 0.5, 0.22, 6), at(0.11));
  b.add(M.stone, new THREE.CylinderGeometry(0.3, 0.42, 0.14, 6), at(0.29));
  b.add(M.stone, new THREE.CylinderGeometry(0.13, 0.15, 0.9, 12), at(0.81));
  b.add(M.stone, new THREE.TorusGeometry(0.15, 0.035, 6, 16).rotateX(Math.PI / 2), at(0.8));
  b.add(M.stone, new THREE.CylinderGeometry(0.42, 0.24, 0.2, 6), at(1.36));
  // Firebox: six posts round a glowing core, a lintel ring
  b.add(M.lanternGlow, new THREE.CylinderGeometry(0.14, 0.14, 0.3, 6), at(1.66));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    b.add(M.stone, new THREE.BoxGeometry(0.11, 0.42, 0.11), at(1.66).multiply(m4().makeTranslation(Math.cos(a) * 0.27, 0, Math.sin(a) * 0.27)));
    // stone panels on alternate sides; the glow shows through the open ones
    if (i % 2 === 0) b.add(M.stone, new THREE.BoxGeometry(0.26, 0.36, 0.04), at(1.66).multiply(m4().makeRotationY(-a - Math.PI / 6 + Math.PI / 2)).multiply(m4().makeTranslation(0, 0, 0.24)));
  }
  b.add(M.stone, new THREE.CylinderGeometry(0.33, 0.3, 0.06, 6), at(1.88));
  // Roof with curled corners and the jewel
  b.add(M.stone, new THREE.CylinderGeometry(0.12, 0.62, 0.3, 6), at(2.06));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    b.add(M.stone, new THREE.SphereGeometry(0.06, 8, 6), at(1.93).multiply(m4().makeTranslation(Math.cos(a) * 0.62, 0.05, Math.sin(a) * 0.62)));
  }
  b.add(M.stone, new THREE.CylinderGeometry(0.09, 0.12, 0.12, 12), at(2.27));
  b.add(M.stone, new THREE.LatheGeometry([[0, 0], [0.11, 0.02], [0.12, 0.1], [0.07, 0.2], [0, 0.26]].map(([r, y]) => new THREE.Vector2(r, y)), 14), at(2.33));
  return new THREE.Vector3(x, 1.66 * s, z);
}

export function build({ L, M }) {
  const b = new Builder();
  const group = new THREE.Group();
  group.name = 'lanterns';
  let hero = null;
  for (const [x, z, s, rot] of L.lanterns) {
    const fb = lantern(b, M, x, z, s, rot);
    if (!hero) hero = fb;
  }
  group.add(b.build('lanterns'));
  const light = new THREE.PointLight(0xffa24f, 2.2, 4, 2);
  light.position.copy(hero);
  group.add(light);
  return {
    object: group,
    hero,
    update(t) {
      const f = 1 + 0.08 * Math.sin(t * 12) + 0.05 * Math.sin(t * 7.7 + 0.6);
      light.intensity = 2.2 * f;
      M.lanternGlow.emissiveIntensity = 1.0 * f;
    },
  };
}
