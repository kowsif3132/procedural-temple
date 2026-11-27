import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const UP = new THREE.Vector3(0, 1, 0);
const SIDE = new THREE.Vector3(1, 0, 0);
const KEEP = ['position', 'normal', 'uv'];

// Collects geometry per material and merges it into one mesh per material,
// so a building made of thousands of parts costs a handful of draw calls.
export class Builder {
  constructor() {
    this.parts = new Map();
  }

  add(material, geometry, matrix) {
    const g = geometry.clone();
    if (matrix) g.applyMatrix4(matrix);
    if (!g.index) {
      const n = g.attributes.position.count;
      const idx = new (n > 65535 ? Uint32Array : Uint16Array)(n);
      for (let i = 0; i < n; i++) idx[i] = i;
      g.setIndex(new THREE.BufferAttribute(idx, 1));
    }
    g.clearGroups();
    for (const name of Object.keys(g.attributes)) if (!KEEP.includes(name)) g.deleteAttribute(name);
    if (!this.parts.has(material)) this.parts.set(material, []);
    this.parts.get(material).push(g);
  }

  // Axis-aligned box, rotated about Y.
  box(material, w, h, d, x, y, z, rotY = 0) {
    const m = new THREE.Matrix4().makeRotationY(rotY).setPosition(x, y, z);
    this.add(material, new THREE.BoxGeometry(w, h, d), m);
  }

  cyl(material, r, h, x, y, z, segs = 16, rTop = r) {
    this.add(material, new THREE.CylinderGeometry(rTop, r, h, segs), new THREE.Matrix4().makeTranslation(x, y, z));
  }

  sphere(material, r, x, y, z, w = 10, hs = 8) {
    this.add(material, new THREE.SphereGeometry(r, w, hs), new THREE.Matrix4().makeTranslation(x, y, z));
  }

  // A rectangular member from p0 to p1 (width w, height h).
  beam(material, p0, p1, w, h) {
    const len = p0.distanceTo(p1);
    const dir = new THREE.Vector3().subVectors(p1, p0).normalize();
    const up = Math.abs(dir.y) > 0.99 ? SIDE : UP;
    const m = new THREE.Matrix4().lookAt(p1, p0, up);
    m.setPosition(new THREE.Vector3().addVectors(p0, p1).multiplyScalar(0.5));
    this.add(material, new THREE.BoxGeometry(w, h, len), m);
  }

  build(name) {
    const group = new THREE.Group();
    group.name = name;
    let triangles = 0;
    for (const [material, list] of this.parts) {
      const geo = mergeGeometries(list, false);
      for (const g of list) g.dispose();
      triangles += geo.index.count / 3;
      const mesh = new THREE.Mesh(geo, material);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
    }
    group.userData.triangles = triangles;
    return group;
  }
}
