import * as THREE from 'three';
import { L } from './layout.js';

export const FPS = 30;

const ease = (x) => x * x * x * (x * (x * 6 - 15) + 10); // smootherstep
const lerp = THREE.MathUtils.lerp;
const clamp01 = (x) => THREE.MathUtils.clamp(x, 0, 1);
const logLerp = (a, b, u) => Math.exp(lerp(Math.log(a), Math.log(b), u));

// Each shot: apply(camera, t) with t local to the shot, returning { focus, aperture }.
function lens(camera, pos, dir, focal, fstop, focus) {
  camera.position.copy(pos);
  camera.lookAt(pos.x + dir.x, pos.y + dir.y, pos.z + dir.z);
  camera.setFocalLength(focal);
  return { focus, aperture: focal / (2 * fstop) / 1000 };
}

// 1. The wind bell under the first storey's south-east corner, a slow push in,
//    then the camera pulls away and cranes down, racking focus to the pagoda.
function heroShot(modules, duration) {
  const bell = modules.pagoda.bells.find((b) => b.storey === 0 && b.corner[0] === 1 && b.corner[1] === 1);
  const B = bell.center.clone();
  const p0 = B.clone().add(new THREE.Vector3(1.85, -0.15, 0.65));
  const p1 = B.clone().add(new THREE.Vector3(1.45, -0.1, 0.5));
  const p2 = new THREE.Vector3(...L.hero.p2);
  const p3 = new THREE.Vector3(...L.hero.p3);
  const look2 = new THREE.Vector3(0, 11, 0);
  const look3 = new THREE.Vector3(0, 16.5, 0);
  const pagodaFocus = new THREE.Vector3(0, 12, 0);
  const curve = new THREE.CatmullRomCurve3([p1, p2, p3], false, 'centripetal');
  const d1 = new THREE.Vector3().subVectors(B, p1).normalize();
  const d2 = new THREE.Vector3().subVectors(look2, p2).normalize();
  const d3 = new THREE.Vector3().subVectors(look3, p3).normalize();
  const HOLD = 2.8;
  const pos = new THREE.Vector3();
  const dir = new THREE.Vector3();
  const fp = new THREE.Vector3();
  return {
    name: 'Wind bell to pagoda',
    duration,
    apply(camera, t) {
      if (t < HOLD) {
        pos.lerpVectors(p0, p1, ease(clamp01(t / HOLD)));
        dir.subVectors(B, pos).normalize();
        return lens(camera, pos, dir, 50, 3.5, pos.distanceTo(B));
      }
      const u = ease(clamp01((t - HOLD) / (duration - HOLD)));
      curve.getPoint(u, pos);
      if (u < 0.5) dir.lerpVectors(d1, d2, u / 0.5);
      else dir.lerpVectors(d2, d3, (u - 0.5) / 0.5);
      dir.normalize();
      const focal = u < 0.5 ? lerp(50, 32, u / 0.5) : lerp(32, 24, (u - 0.5) / 0.5);
      const fstop = u < 0.5 ? lerp(3.5, 6, u / 0.5) : lerp(6, 9, (u - 0.5) / 0.5);
      fp.lerpVectors(B, pagodaFocus, THREE.MathUtils.smoothstep(u, 0.05, 0.55));
      return lens(camera, pos, dir, focal, fstop, pos.distanceTo(fp));
    },
  };
}

// 2. Low over the mirror pond: a lotus flower close up, then the camera rises and
//    pulls back while the lens widens and focus racks to the pagoda, revealing it,
//    the bridge, and the pagoda's reflection in the water.
function pondShot(modules, duration) {
  const site = modules.pond.site;
  const F = site.hero.clone();
  const C0 = site.start.clone();
  const C1 = site.viewpoint.clone();
  const look1 = new THREE.Vector3(0, 11, 0);
  const pagodaFocus = new THREE.Vector3(0, 10, 0);
  const d0 = new THREE.Vector3().subVectors(F, C0).normalize();
  const d1 = new THREE.Vector3().subVectors(look1, C1).normalize();
  const pos = new THREE.Vector3();
  const dir = new THREE.Vector3();
  const fp = new THREE.Vector3();
  return {
    name: 'Mirror pond',
    duration,
    apply(camera, t) {
      const u = ease(clamp01(t / duration));
      pos.lerpVectors(C0, C1, u);
      dir.lerpVectors(d0, d1, THREE.MathUtils.smoothstep(u, 0.08, 0.85)).normalize();
      const focal = logLerp(42, 20, u);
      const fstop = logLerp(2.2, 9, u);
      fp.lerpVectors(F, pagodaFocus, THREE.MathUtils.smoothstep(u, 0.2, 0.75));
      return lens(camera, pos, dir, focal, fstop, pos.distanceTo(fp));
    },
  };
}

// 3. A gold shibi on the hall's ridge against the sky, then the camera swings out
//    and down to the hall's steps and looks in through the open doors at the
//    golden Buddha, racking focus from the shibi to the hall to the Buddha.
function hallShot(modules, duration) {
  const hall = modules.hall;
  const S = hall.shibi[1].clone(); // the east one
  const head = hall.buddhaHead.clone();
  const hallMid = new THREE.Vector3(L.hall.center[0], 7, L.hall.center[1]);
  const p0 = S.clone().add(new THREE.Vector3(4.6, -0.9, 6.4));
  const p1 = S.clone().add(new THREE.Vector3(3.9, -0.75, 5.5));
  const p2 = new THREE.Vector3(...L.hallShot.k1);
  const p3 = new THREE.Vector3(...L.hallShot.k2);
  const curve = new THREE.CatmullRomCurve3([p1, p2, p3], false, 'centripetal');
  const d1 = new THREE.Vector3().subVectors(S, p1).normalize();
  const d2 = new THREE.Vector3().subVectors(hallMid, p2).normalize();
  const d3 = new THREE.Vector3().subVectors(head, p3).normalize();
  const HOLD = 2.5;
  const pos = new THREE.Vector3();
  const dir = new THREE.Vector3();
  const fp = new THREE.Vector3();
  return {
    name: 'Hall and Buddha',
    duration,
    apply(camera, t) {
      if (t < HOLD) {
        pos.lerpVectors(p0, p1, ease(clamp01(t / HOLD)));
        dir.subVectors(S, pos).normalize();
        return lens(camera, pos, dir, 55, 2.8, pos.distanceTo(S));
      }
      const u = ease(clamp01((t - HOLD) / (duration - HOLD)));
      curve.getPoint(u, pos);
      if (u < 0.5) dir.lerpVectors(d1, d2, u / 0.5);
      else dir.lerpVectors(d2, d3, (u - 0.5) / 0.5);
      dir.normalize();
      const focal = u < 0.5 ? logLerp(55, 30, u / 0.5) : logLerp(30, 38, (u - 0.5) / 0.5);
      const fstop = u < 0.5 ? logLerp(2.8, 6, u / 0.5) : logLerp(6, 3.5, (u - 0.5) / 0.5);
      if (u < 0.5) fp.lerpVectors(S, hallMid, THREE.MathUtils.smoothstep(u, 0.05, 0.4));
      else fp.lerpVectors(hallMid, head, THREE.MathUtils.smoothstep(u, 0.55, 0.9));
      return lens(camera, pos, dir, focal, fstop, pos.distanceTo(fp));
    },
  };
}

const V3 = (a) => new THREE.Vector3(...a);

// A shot built from a hold on a close-up (p0 -> p1, looking at `subject`), then a
// move through p1 -> p2 -> p3 along a curve, the lens, aperture and focus following.
function holdThenMove({ name, duration, hold, subject, p0, p1, p2, p3, look2, look3, focal, fstop, focusTo, focusMid }) {
  const curve = new THREE.CatmullRomCurve3([p1, p2, p3], false, 'centripetal');
  const d1 = new THREE.Vector3().subVectors(subject, p1).normalize();
  const d2 = new THREE.Vector3().subVectors(look2, p2).normalize();
  const d3 = new THREE.Vector3().subVectors(look3, p3).normalize();
  const pos = new THREE.Vector3();
  const dir = new THREE.Vector3();
  const fp = new THREE.Vector3();
  return {
    name,
    duration,
    apply(camera, t) {
      if (t < hold) {
        pos.lerpVectors(p0, p1, ease(clamp01(t / hold)));
        dir.subVectors(subject, pos).normalize();
        return lens(camera, pos, dir, focal[0], fstop[0], pos.distanceTo(subject));
      }
      const u = ease(clamp01((t - hold) / (duration - hold)));
      curve.getPoint(u, pos);
      if (u < 0.5) dir.lerpVectors(d1, d2, u / 0.5);
      else dir.lerpVectors(d2, d3, (u - 0.5) / 0.5);
      dir.normalize();
      const f = u < 0.5 ? logLerp(focal[0], focal[1], u / 0.5) : logLerp(focal[1], focal[2], (u - 0.5) / 0.5);
      const n = u < 0.5 ? logLerp(fstop[0], fstop[1], u / 0.5) : logLerp(fstop[1], fstop[2], (u - 0.5) / 0.5);
      if (focusMid && u < 0.5) fp.lerpVectors(subject, focusMid, THREE.MathUtils.smoothstep(u, 0.05, 0.45));
      else fp.lerpVectors(focusMid ?? subject, focusTo, THREE.MathUtils.smoothstep(u, focusMid ? 0.5 : 0.1, 0.9));
      return lens(camera, pos, dir, f, n, pos.distanceTo(fp));
    },
  };
}

// 0. Opening: a stone lantern's flame outside the gate, then the camera backs away
//    and turns to look up the path, through the open gate, to the pagoda.
function openShot(modules, duration) {
  const F = modules.lanterns.hero.clone();
  return holdThenMove({
    name: 'Lantern and gate', duration, hold: 2.4, subject: F,
    p0: F.clone().add(new THREE.Vector3(1.65, 0.25, 1.55)), p1: F.clone().add(new THREE.Vector3(1.4, 0.2, 1.3)),
    p2: V3(L.openShot.mid), p3: V3(L.openShot.end),
    look2: new THREE.Vector3(0, 5, 20), look3: new THREE.Vector3(0, 6.5, 0),
    focal: [42, 34, 30], fstop: [2.2, 5, 8], focusMid: new THREE.Vector3(0, 4, 46), focusTo: new THREE.Vector3(0, 10, 0),
  });
}

// 2. Tracking along the corridor: columns sweep past in the foreground while the
//    pagoda stands beyond them.
function corridorShot(modules, duration) {
  const a = V3(L.corridorShot.from);
  const b = V3(L.corridorShot.to);
  const target = new THREE.Vector3(0, 9, 0);
  const pos = new THREE.Vector3();
  const dir = new THREE.Vector3();
  return {
    name: 'Corridor',
    duration,
    apply(camera, t) {
      const u = t / duration;
      pos.lerpVectors(a, b, u * 0.85 + 0.15 * ease(u)); // nearly constant speed
      dir.subVectors(target, pos).normalize();
      dir.y += 0.02;
      return lens(camera, pos, dir.normalize(), 30, 5.6, pos.distanceTo(target));
    },
  };
}

// 4. Backlit maple: autumn leaves glowing against the low sun, focus racking from
//    the leaves to the pagoda behind them.
function mapleShot(modules, duration) {
  const a = V3(L.mapleShot.from);
  const b = V3(L.mapleShot.to);
  const spray = V3(L.mapleShot.spray);
  const target = new THREE.Vector3(0, 11, 0);
  const pos = new THREE.Vector3();
  const dir = new THREE.Vector3();
  const fp = new THREE.Vector3();
  return {
    name: 'Backlit maple',
    duration,
    apply(camera, t) {
      const u = ease(clamp01(t / duration));
      pos.lerpVectors(a, b, u);
      dir.subVectors(target, pos).normalize();
      fp.lerpVectors(spray, target, THREE.MathUtils.smoothstep(u, 0.3, 0.75));
      return lens(camera, pos, dir, 32, 2.2, pos.distanceTo(fp));
    },
  };
}

// 5. The bell tower: the log swings back and strikes the great bell, then the
//    camera pulls back to show the tower.
function bellShot(modules, duration) {
  const tower = modules.belltower;
  const S = tower.seat.clone();
  const T = new THREE.Vector3(L.belltower.center[0], 5.5, L.belltower.center[1]);
  return {
    ...holdThenMove({
      // starts inside the ring of columns, beside the log, and leaves through the open east bay
      name: 'Bell tower', duration, hold: 3.3, subject: S.clone().add(new THREE.Vector3(0.5, 0.05, 0)),
      p0: S.clone().add(new THREE.Vector3(0.95, -0.25, 1.55)), p1: S.clone().add(new THREE.Vector3(0.85, -0.22, 1.4)),
      p2: S.clone().add(new THREE.Vector3(7.5, -1.4, 3.0)), p3: V3(L.bellShot.end),
      look2: T, look3: T,
      focal: [28, 28, 26], fstop: [2.8, 5, 7], focusTo: T,
    }),
    hitOffset: 2.4,
  };
}

// 7. Aerial finale: the camera rises and swings round high over the whole temple.
function aerialShot(modules, duration) {
  const A = L.aerial;
  const C = V3(A.center);
  const pos = new THREE.Vector3();
  const look = new THREE.Vector3();
  const dir = new THREE.Vector3();
  return {
    name: 'Aerial',
    duration,
    apply(camera, t) {
      const u = ease(clamp01(t / duration));
      const ang = lerp(A.angle[0], A.angle[1], u);
      const rad = lerp(A.radius[0], A.radius[1], u);
      pos.set(C.x + Math.cos(ang) * rad, lerp(A.height[0], A.height[1], Math.pow(u, 0.9)), C.z + Math.sin(ang) * rad);
      look.set(C.x, lerp(9, 2, u), C.z - lerp(4, 10, u));
      dir.subVectors(look, pos).normalize();
      return lens(camera, pos, dir, lerp(30, 24, u), 8, pos.distanceTo(look));
    },
  };
}

export function makeFilm(modules) {
  const shots = [
    openShot(modules, 8),
    heroShot(modules, 10),
    corridorShot(modules, 7),
    pondShot(modules, 8),
    mapleShot(modules, 7),
    bellShot(modules, 7),
    hallShot(modules, 10),
    aerialShot(modules, 11),
  ];
  let start = 0;
  for (const s of shots) {
    s.start = start;
    s.end = start + s.duration;
    start = s.end;
    if (s.hitOffset !== undefined) modules.belltower.hitAt = s.start + s.hitOffset;
  }
  return {
    shots,
    duration: start,
    shotAt(T) {
      return shots.find((s) => T < s.end) ?? shots[shots.length - 1];
    },
  };
}
