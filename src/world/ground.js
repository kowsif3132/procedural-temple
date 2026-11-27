// Moss ground, a raked-gravel courtyard with a granite kerb, a stepping-stone path,
// scattered rocks and distant hills.
export function build({ THREE, L, M, rng }) {
  const R = rng('ground');
  const g = new THREE.Group();
  g.name = 'ground';

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(L.ground.size, L.ground.size), M.moss);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  g.add(floor);

  const c = L.courtyard.half;
  const gravel = M.gravel.clone();
  gravel.map = M.gravel.map.clone();
  gravel.map.repeat.set((2 * c) / 5, (2 * c) / 5);
  const court = new THREE.Mesh(new THREE.PlaneGeometry(2 * c, 2 * c), gravel);
  court.rotation.x = -Math.PI / 2;
  court.position.y = 0.01;
  court.receiveShadow = true;
  g.add(court);
  for (const [w, d, x, z] of [[2 * c + 0.4, 0.3, 0, -c], [2 * c + 0.4, 0.3, 0, c], [0.3, 2 * c, -c, 0], [0.3, 2 * c, c, 0]]) {
    const kerb = new THREE.Mesh(new THREE.BoxGeometry(w, 0.14, d), M.granite);
    kerb.position.set(x, 0.07, z);
    kerb.receiveShadow = true;
    g.add(kerb);
  }

  // Gravel forecourt in front of the hall
  const fc = L.forecourt;
  const fg = M.gravel.clone();
  fg.map = M.gravel.map.clone();
  fg.map.repeat.set((2 * fc.half[0]) / 5, (2 * fc.half[1]) / 5);
  const fore = new THREE.Mesh(new THREE.PlaneGeometry(2 * fc.half[0], 2 * fc.half[1]), fg);
  fore.rotation.x = -Math.PI / 2;
  fore.position.set(fc.center[0], 0.012, fc.center[1]);
  fore.receiveShadow = true;
  g.add(fore);

  for (let z = L.path.from; z < L.path.to; z += L.path.step) {
    const slab = new THREE.Mesh(new THREE.BoxGeometry(R.range(1.6, 1.9), 0.12, R.range(0.62, 0.74)), M.granite);
    slab.position.set(R.range(-0.08, 0.08), 0.05, z);
    slab.rotation.y = R.range(-0.05, 0.05);
    slab.castShadow = true;
    slab.receiveShadow = true;
    g.add(slab);
  }

  const inSector = (deg) => deg > L.cameraSector[0] && deg < L.cameraSector[1];
  for (let placed = 0; placed < L.rocks.count;) {
    const a = R.range(0, Math.PI * 2);
    if (inSector((a * 180) / Math.PI)) continue;
    const r = R.range(L.rocks.radius[0], L.rocks.radius[1]);
    const size = R.range(0.35, 1.2);
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(size, 0), M.rock);
    rock.scale.set(R.range(0.9, 1.4), R.range(0.45, 0.75), R.range(0.9, 1.3));
    rock.rotation.set(R.range(0, 1), R.range(0, 6.28), R.range(0, 1));
    rock.position.set(Math.cos(a) * r, size * 0.2, Math.sin(a) * r);
    rock.castShadow = true;
    rock.receiveShadow = true;
    g.add(rock);
    placed++;
  }

  const dome = new THREE.SphereGeometry(1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2);
  for (let i = 0; i < L.hills.count; i++) {
    const a = (i / L.hills.count) * Math.PI * 2 + R.range(-0.2, 0.2);
    const r = R.range(L.hills.radius[0], L.hills.radius[1]);
    const hill = new THREE.Mesh(dome, M.hill);
    const size = R.range(70, 120);
    hill.scale.set(size, R.range(28, 55), size * R.range(0.6, 1.0));
    hill.position.set(Math.cos(a) * r, -3, Math.sin(a) * r);
    hill.rotation.y = R.range(0, 6.28);
    g.add(hill);
  }

  return { object: g };
}
