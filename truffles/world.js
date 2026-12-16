// Truffle Wood valley layout: pure data, from map-plan.svg (DESIGN.md §23). 500 m × 500 m.
// World coordinates in metres: x east, z south, origin at the valley centre. SVG px p -> metres (p - 500) * 0.5.
// The current 67 m truffle grove (babylon.js, radius 33.5, centred on its own origin) sits at ZONE1_GROVE.
const m = ([x, y]) => [(x - 500) * 0.5, (y - 500) * 0.5];
const poly = pts => pts.map(m);

export const WORLD = { size: 500, half: 250 };

// playable boundary (inside this, the edges below close the world)
export const BOUNDARY = poly([[70, 90], [520, 40], [930, 90], [960, 470], [930, 930], [520, 965], [90, 930], [40, 520]]);

// natural edges: what the player sees beyond the boundary
export const EDGES = [
  { kind: 'cliffs', along: poly([[70, 90], [520, 40], [930, 90], [960, 470]]) },     // mountains + rock cliffs, N and NE
  { kind: 'forestFog', along: poly([[960, 470], [930, 930]]) },                      // dark forest + fog, E
  { kind: 'lake', shape: poly([[276,845],[267,887],[227,911],[194,924],[170,944],[141,957],[110,948],[86,930],[61,918],[38,901],[29,873],[23,845],[6,810],[-4,762],[22,726],[72,729],[112,752],[136,766],[158,774],[178,784],[204,794],[245,810]]) }, // organic lake blob, SW (DESIGN §31, owner feedback round 1)
  { kind: 'forestFog', along: poly([[40, 520], [70, 90]]) },                         // dark forest + fog, W
];

export const RIVER = { width: 11, path: poly([[470, 60], [450, 190], [370, 270], [330, 360], [290, 450], [330, 560], [270, 660], [220, 740], [180, 790], [150, 830]]) };
export const HILL = { centre: m([560, 500]), rx: 85, rz: 70, height: 22 };

// Zone shapes follow the river (RIVER.path, px): the river is the border between zone 1 / 2 and zone 1-2 / 3, so the near (east) bank is Truffle Wood
// and the bridge crosses INTO Riverside. Shared vertices below are river path points (centre line). Gaps between zones are the 0 "wilds" (hill, trails).
// RIVER px points: A (470,60) B (450,190) C (370,270) D (330,360) E (290,450) F (330,560) G (270,660) H (220,740) I (180,790) J (150,830).
export const ZONES = [
  { id: 1, name: 'Truffle Wood', shape: poly([[560, 700], [760, 660], [880, 760], [900, 900], [720, 920], [560, 930], [330, 925], [180, 790], [220, 740], [270, 660], [330, 560], [430, 610]]), biome: 'beech-oak', open: true }, // east bank: F-G-H-I are the river
  { id: 2, name: 'Riverside', shape: poly([[120, 560], [260, 480], [330, 560], [270, 660], [220, 740], [180, 790], [150, 830], [140, 700]]), biome: 'riverside',                              // west bank: F-G-H-I-J are the river
    unlock: { kind: 'bridge', cost: 400, at: [-119, 87] } },                    // broken bridge: pay to repair (permanent world change)
  { id: 3, name: 'Bramble Hollow', shape: poly([[110, 140], [300, 100], [380, 220], [370, 270], [330, 360], [290, 450], [130, 440], [100, 320]]), biome: 'hollow',                        // east edge: C-D-E are the river
    unlock: { kind: 'tbd' } },                                                       // owner: no single-use items; TBD
  { id: 4, name: 'Misty Pines', shape: poly([[600, 120], [820, 90], [900, 200], [910, 380], [790, 420], [650, 420], [610, 300]]), biome: 'pines',
    unlock: { kind: 'cliffPath', from: m([700, 520]), needs: ['jump'] } },          // reached by jumping up the cliff path
];

export const ZONE1_GROVE = m([680, 860]); // where today's 67 m map sits inside zone 1

export const LANDMARKS = [
  { id: 'windmill', name: 'Windmill', at: m([560, 470]) },
  { id: 'hollowTree', name: 'Giant hollow tree', at: m([230, 370]) },
  { id: 'waterfall', name: 'Waterfall', at: m([470, 66]) },
];

export const TRAILS = [poly([[640, 830], [560, 700], [600, 620]]), poly([[520, 800], [460, 640], [420, 560], [380, 460], [330, 380]]), poly([[640, 380], [690, 450], [700, 520]])];

// secret spots (✦ on the plan): ledges, buried chests, the 8 coloured truffles get assigned here later
export const SECRETS = [[470, 600], [160, 470], [880, 560], [420, 160], [820, 880], [300, 900], [660, 140], [110, 220]].map(m);

export const COLOURED_TRUFFLES = ['ruby', 'moonstone', 'amethyst', 'rainbow', 'mossy', 'ember', 'starry', 'honey']; // pure collectibles, whole map

export function pointInPoly([x, z], pts) { let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [xi, zi] = pts[i], [xj, zj] = pts[j];
    if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) inside = !inside; }
  return inside; }
export const zoneAt = p => ZONES.find(zn => pointInPoly(p, zn.shape))?.id ?? 0;
