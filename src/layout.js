// Site plan: the single source of truth for positions and sizes (metres).
// +X east, +Y up, +Z south. The ground is at y = 0 and the pagoda stands at the origin.
//
//            N (-z)
//     bell tower        hall (east)
//              pagoda
//     pond (SW)    |path
//                  gate === corridor (east)
//            S (+z)
export const L = {
  pagoda: {
    podium: { half: 7.0, height: 1.2 },
    storeys: 5,
    w1: 3.0, // half-width of the first storey's body
    taper: 0.085, // each storey's body shrinks by this fraction of w1
    h1: 2.35, // first storey wall height
    hStep: 0.1, // each storey's wall is this much shorter
    overhang: 3.2, // eave reach beyond the wall
    rise: 0.95, // roof rise from the eave to the next floor
    topRise: 2.1, // the top roof rises to an apex
    lift: 0.72, // corner upturn
  },
  courtyard: { half: 17 }, // raked gravel around the pagoda; moss garden beyond
  ground: { size: 1600 },
  path: { from: 8.4, to: 66, step: 0.95 }, // stepping stones from the podium out through the gate

  // The mirror pond, south-west of the pagoda. Its long axis points at the pagoda.
  pond: { center: [-21, 30], semi: [15, 7.5], lotusClusters: 14, bridgeOffset: 2.5 },
  bridge: { length: 17, width: 2.5, rise: 2.0, endY: 0.3 },

  // The main hall, east of the pagoda, facing south; a gravel forecourt in front.
  hall: {
    center: [38, -8],
    bx: 9, // half-size of the body along x
    bz: 6, // and along z
    podium: { hx: 12.5, hz: 9.5, h: 1.4 },
    colH: 6.4,
  },
  forecourt: { center: [38, 8], half: [16, 9] },

  // The south gate on the path, the corridor running east from it, the bell tower.
  gate: { center: [0, 46], bx: 5.4, bz: 2.6, colH: 5.0 },
  corridor: { x0: 9.6, x1: 52, z: 46, half: 1.6, span: 3.0, colH: 3.3 },
  belltower: { center: [-30, -18] },
  // Stone lanterns [x, z, scale, rotation]; the first is the opening shot's.
  lanterns: [
    [2.7, 54, 1.05, 0], [-2.7, 54, 1.05, 0],
    [2.9, 14, 1, 0], [-2.9, 14, 1, 0], [2.9, 24, 1, 0], [-2.9, 24, 1, 0], [2.9, 34, 1, 0], [-2.9, 34, 1, 0],
    [31, 6.8, 1.15, 0], [45, 6.8, 1.15, 0],
    [-26, -12.5, 0.95, 0.4],
  ],

  // Shot camera keys (the shots read these; trees keep clear of the lines of sight).
  hero: { p2: [15, 5, 18], p3: [25, 1.7, 33] },
  hallShot: { k1: [50, 8, 16], k2: [38, 3.0, 2.2] },
  openShot: { mid: [1.4, 1.7, 59], end: [0, 1.75, 67] },
  corridorShot: { from: [43, 2.0, 46.2], to: [23, 2.0, 46.2] },
  mapleShot: { from: [24, 2.6, -7.5], to: [22.6, 2.9, -4.7], spray: [22.78, 3.0, -6.63] },
  bellShot: { end: [-21.5, 3.2, -8.5] },
  aerial: { center: [6, 0, 12], radius: [48, 92], angle: [1.25, 2.15], height: [16, 74] },
  corridors: [
    [[25, 33], [0, 0], 7],
    [[15, 18], [0, 0], 6],
    [[50, 16], [38, -8], 8],
    [[38, 12], [38, -8], 8],
    [[43, 46], [0, 0], 5],
    [[23, 46], [0, 0], 5],
    [[21, -5], [0, 0], 5],
    [[-21.5, -8.5], [-30, -18], 5],
  ],
  keepClear: [ // rectangles [x0, z0, x1, z1] with no trees
    [22, -22, 54, 20], // hall
    [-10, 40, 56, 52], // gate and corridor
    [-37, -25, -23, -11], // bell tower
  ],
  rocks: { count: 18, radius: [10, 17] },
  cameraSector: [0, 110], // rocks keep out of this sector (degrees, atan2(z, x))
  trees: {
    count: 75,
    radius: [20, 90],
    hero: [ // placed by hand to frame the pond shot
      { species: 'maple', x: -31.7, z: 31.0, scale: 1.35 },
      { species: 'pine', x: -14.7, z: 38.1, scale: 1.25 },
      { species: 'cherry', x: -39, z: 22, scale: 1.3 },
    ],
  },
  forest: { count: 900, radius: [95, 230] },
  hills: { count: 11, radius: [280, 420] },
};
