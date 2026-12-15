// Pure game logic for Grandma's Scarf (v2 core loop). No THREE, no DOM.
// State is a plain JSON-serialisable object.

export const CONFIG = {
  startSheep: 4,
  autoSpin: true,
  wrapScale: 2.7,           // global multiplier on scarf needed per wrap (pacing knob)         // owner: wool you shear is ready to knit at once (no manual spinning)
  maxSheep: 16,
  wrapTurns: 3,           // snug turns around the object: scarf needed = circumferenceM * wrapTurns
  wrapConsumesScarf: true, // wrapping leaves the scarf on the object (scarf length drops by its circumference)
  regrowS: 25,            // seconds for a sheared sheep to regrow (owner: waiting on sheep is bad)
  shearHoldS: 2,          // player hold time per sheep
  shearDecayPerS: 1.5,    // progress lost per second when released
  spinS: 1.5,             // player seconds per wool at the wheel
  yarnPerWoolM: 2,        // 1 wool = 2 m yarn
  knitCmPerClick: 10,
  minScarfM: 0.5,         // cats never unravel below this
  // grannies: activated once each (they doze in the world). Base job rates:
  shepherdS: 5,           // seconds per shearing job (batch sheep per job)
  spinnerS: 3,            // seconds per spin job (batch wool per job)
  knitterMps: 0.3,        // metres of yarn knitted per second
  porterBase: 1.5,        // multiplier on the other three once the porter is up
  // granny upgrade tracks (3 levels each, every level a big jump)
  shepherdLevels: [ { shearMult: 0.5, batch: 1 }, { shearMult: 0.5, batch: 2 }, { shearMult: 0.25, batch: 3 } ],
  spinnerLevels:  [ { mult: 2, batch: 1 }, { mult: 2, batch: 2 }, { mult: 4, batch: 3 } ],
  knitterLevels:  [ { mult: 2 }, { mult: 4 }, { mult: 8 } ],
  porterLevels:   [ { mult: 2 }, { mult: 3 }, { mult: 4 } ],
  // player tool effects
  electricShearsMult: 0.5,
  pedalWheelMult: 0.5,
  chunkyCmPerClick: 25,
  // cats
  catIntervalS: 70,       // mean gap between arrivals
  catMilkMult: 2.5,       // saucer of milk stretches the gap
  catUnravelBaseMps: 0.2, // metres lost per second while a cat sits
  catUnravelFrac: 0.006,  // plus this fraction of the scarf per second
  catBellMult: 0.6,       // bell: cat unravels slower (it jingles, you hear it, you come)
  catMaxStayS: 120,       // cat wanders off eventually
};

export const WRAPPABLES = [
  { id: 'gnome',   name: 'Garden gnome',      joke: 'He has been cold since 1974 and never once complained.', circumferenceM: 1.5, turns: 1.85, biscuits: 12 },
  { id: 'armchair', name: 'Armchair',         joke: "Grandad's chair. Grandad is still in it.",               circumferenceM: 4, turns: 6,   biscuits: 35 },
  { id: 'tree',    name: 'Washing line tree', joke: 'The tree did not ask for a scarf. The tree got one anyway.', circumferenceM: 6, turns: 6.5, biscuits: 90 },
  { id: 'shed',    name: 'Garden shed',       joke: 'Contains: three rakes, one mystery, no heating.',        circumferenceM: 14, turns: 5,  biscuits: 240 },
  { id: 'car',     name: 'Vicar\'s car',      joke: 'The vicar says it is a very nice scarf. The vicar needs to leave.', circumferenceM: 16, turns: 5, biscuits: 450 },
  { id: 'cottage', name: 'The cottage',       joke: 'Now cosy from the outside, too.',                        circumferenceM: 40, turns: 2.8,  biscuits: 1500 },
  { id: 'tower',   name: 'Church tower',      joke: 'The bells are muffled. Sunday service is very quiet.',   circumferenceM: 60, turns: 2.8,  biscuits: 2400 },
  { id: 'village', name: 'The whole village', joke: 'Nobody in the village is cold. Nobody can leave, either. (The church scarf already did most of it.)', circumferenceM: 250, turns: 0.6, biscuits: 2500 },
];

// cost = base * r^owned. kind: 'activate' (one-off granny), 'granny' (level track, maxLevel), 'sheep' (repeatable), 'tool' (one-off)
export const UPGRADES = [
  { id: 'shepherd', kind: 'activate', granny: 'shepherd', name: 'Wake the shepherd granny', flavour: 'Dozing under the oak. Wakes for biscuits only.', base: 25, r: 1, repeatable: false },
  { id: 'spinner',  kind: 'activate', granny: 'spinner',  name: 'Wake the spinner granny',  flavour: 'Asleep at the wheel, which is how she likes it.', base: 40, r: 1, repeatable: false },
  { id: 'knitter',  kind: 'activate', granny: 'knitter',  name: 'Wake the knitter granny',  flavour: 'Knits in her sleep. Quite literally.', base: 70, r: 1, repeatable: false },
  { id: 'porter',   kind: 'activate', granny: 'porter',   name: 'Wake the porter granny',   flavour: 'Carries wool, yarn and grudges between stations.', base: 700, r: 1, repeatable: false, requires: { shepherd: 1, spinner: 1, knitter: 1 } },
  { id: 'shepherd_up', kind: 'granny', granny: 'shepherd', maxLevel: 3, name: 'Shepherd training', flavour: 'Sheepdog-grade whistling, then two sheep under each arm, then three.', base: 250, r: 1.8, repeatable: true },
  { id: 'spinner_up',  kind: 'granny', granny: 'spinner',  maxLevel: 3, name: 'Spinner training',  flavour: 'Faster wheel, then two balls at a time, then a blur of wool and opinions.', base: 280, r: 1.8, repeatable: true },
  { id: 'knitter_up',  kind: 'granny', granny: 'knitter',  maxLevel: 3, name: 'Knitter training',  flavour: 'Her needles now hum. Do not stand behind her.', base: 320, r: 1.8, repeatable: true },
  { id: 'porter_up',   kind: 'granny', granny: 'porter',   maxLevel: 3, name: 'Porter wheelbarrow', flavour: 'A wheelbarrow, then a trolley, then an unlicensed tractor.', base: 600, r: 1.8, repeatable: true },
  { id: 'sheep',    kind: 'sheep',  name: 'Another sheep',        flavour: 'Arrives bald-curious. Leaves fluffy-confident.', base: 14, r: 1.3, repeatable: true },
  { id: 'shears',   kind: 'tool',   name: 'Electric shears',      flavour: 'Bzzzt. The sheep were not consulted.', base: 120, r: 1, repeatable: false },
  { id: 'pedal',    kind: 'tool',   name: 'Pedal spinning wheel', flavour: 'Cardio for the wool.', base: 150, r: 1, repeatable: false },
  { id: 'needles',  kind: 'tool',   name: 'Chunky needles',       flavour: 'Each stitch the size of a sausage.', base: 200, r: 1, repeatable: false },
  { id: 'milk',     kind: 'tool',   name: 'Saucer of milk',       flavour: 'The cats are busy being civilised. For a while.', base: 300, r: 1, repeatable: false },
  { id: 'bell',     kind: 'tool',   name: 'Cat bell',             flavour: 'Jingle jingle: you know where the trouble is.', base: 350, r: 1, repeatable: false },
];

const UP = Object.fromEntries(UPGRADES.map((u) => [u.id, u]));
const WR = Object.fromEntries(WRAPPABLES.map((w) => [w.id, w]));

export function createGame() {
  const sheep = [];
  for (let i = 0; i < CONFIG.startSheep; i++) sheep.push(newSheep());
  return {
    time: 0,
    wool: 0,        // carried by the player
    basket: 0,      // wool in the shepherd granny basket
    yarn: 0,        // metres
    scarf: 0,       // metres
    biscuits: 0,
    sheep,
    spinProgress: 0,
    grannies: { shepherd: 0, spinner: 0, knitter: 0, porter: 0 }, // 1 = activated
    levels: { shepherd: 0, spinner: 0, knitter: 0, porter: 0 },    // upgrade level per granny
    owned: {},      // upgrade id -> count
    wrapped: {},    // wrappable id -> true
    acc: { shepherd: 0, spinner: 0, knitter: 0 },
    cat: { present: false, stayS: 0, nextS: CONFIG.catIntervalS * 0.7 },
    stats: { woolSheared: 0, unravelledM: 0, catsShooed: 0 },
  };
}

function newSheep() { return { wool: true, regrowS: 75, progress: 0, touched: false }; }

// ---------- derived values ----------
export function has(state, id) { return (state.owned[id] || 0) > 0; }
export function shearHoldS(state) { return CONFIG.shearHoldS * (has(state, 'shears') ? CONFIG.electricShearsMult : 1); }
export function spinS(state) { return CONFIG.spinS * (has(state, 'pedal') ? CONFIG.pedalWheelMult : 1); }
export function cmPerClick(state) { return has(state, 'needles') ? CONFIG.chunkyCmPerClick : CONFIG.knitCmPerClick; }
function lvl(state, kind) { const L = CONFIG[kind + 'Levels'], n = state.levels[kind]; return n > 0 ? L[n - 1] : null; }
function porterMult(state) {
  if (!state.grannies.porter) return 1;
  const l = lvl(state, 'porter');
  return CONFIG.porterBase * (l ? l.mult : 1);
}
export function catGapS(state) { return CONFIG.catIntervalS * (has(state, 'milk') ? CONFIG.catMilkMult : 1); }

// ---------- player actions ----------
/** Hold-to-shear. Returns progress 0..1; 1 means the wool was just granted. */
export function shear(state, sheepIndex, dt) {
  const s = state.sheep[sheepIndex];
  if (!s || !s.wool) return 0;
  s.touched = true;
  s.progress += dt / shearHoldS(state);
  if (s.progress >= 1) {
    s.progress = 0; s.wool = false; s.regrowS = CONFIG.regrowS;
    state.wool += 1; state.stats.woolSheared += 1;
    if (CONFIG.autoSpin) autoSpin(state);
    return 1;
  }
  return s.progress;
}

/** Hold at the wheel. Converts carried wool to yarn. Returns progress 0..1 (1 = a ball finished). */
export function spin(state, dt) {
  if (state.wool < 1) { state.spinProgress = 0; return 0; }
  state.spinProgress += dt / spinS(state);
  if (state.spinProgress >= 1) {
    state.spinProgress = 0; state.wool -= 1; state.yarn += CONFIG.yarnPerWoolM;
    return 1;
  }
  return state.spinProgress;
}

function autoSpin(state) { state.yarn += state.wool * CONFIG.yarnPerWoolM; state.wool = 0; }

/** Take the basket wool (left by shepherd grannies). Returns amount taken. */
export function collectBasket(state) {
  const n = Math.floor(state.basket);
  state.basket -= n; state.wool += n;
  if (CONFIG.autoSpin) autoSpin(state);
  return n;
}

/** One click. Returns metres knitted (0 if no yarn). */
export function knitClick(state) {
  if (state.yarn <= 0) return 0;
  const m = Math.min(state.yarn, cmPerClick(state) / 100);
  state.yarn -= m; state.scarf += m;
  return m;
}

/** Cats pull wool off the scarf. No % cap, but never below minScarfM (or what you had if less). */
export function unravel(state, metres) {
  if (state.scarf <= CONFIG.minScarfM) return 0;
  const lost = Math.min(Math.max(0, metres), state.scarf - CONFIG.minScarfM);
  state.scarf -= lost; state.stats.unravelledM += lost;
  return lost;
}

export function shoo(state) {
  if (!state.cat.present) return false;
  state.cat.present = false; state.cat.nextS = catGapS(state) * (0.7 + 0.6 * pseudo(state));
  state.stats.catsShooed += 1;
  return true;
}

// deterministic jitter (keeps state serialisable and tests reproducible)
function pseudo(state) { const x = Math.sin(state.time * 12.9898 + state.stats.catsShooed * 78.233) * 43758.5453; return x - Math.floor(x); }

// ---------- wrapping ----------
/** Scarf metres required (and left on the object) to wrap it. */
export function neededM(def) { return def.circumferenceM * (def.turns ?? CONFIG.wrapTurns) * CONFIG.wrapScale; }
export function wrapReward(def) { return def.biscuits; }
export function canWrap(state, objectId) {
  const d = WR[objectId];
  return !!d && !state.wrapped[objectId] && state.scarf >= neededM(d);
}
/** Returns biscuits earned, or 0 if scarf too short / already wrapped. */
export function wrap(state, objectId) {
  if (!canWrap(state, objectId)) return 0;
  state.wrapped[objectId] = true;
  if (CONFIG.wrapConsumesScarf) state.scarf = Math.max(CONFIG.minScarfM, state.scarf - neededM(WR[objectId]));
  const b = wrapReward(WR[objectId]);
  state.biscuits += b;
  return b;
}
export function nextWrappable(state) { return WRAPPABLES.find((w) => !state.wrapped[w.id]) || null; }

// ---------- shop ----------
export function ownedOf(state, upgradeId) {
  const u = UP[upgradeId];
  if (!u) return 0;
  if (u.kind === 'granny') return state.levels[u.granny];
  return state.owned[upgradeId] || 0;
}
export function costOf(state, upgradeId) {
  const u = UP[upgradeId];
  if (!u) return Infinity;
  return Math.ceil(u.base * Math.pow(u.r, ownedOf(state, upgradeId)));
}
export function isAvailable(state, upgradeId) {
  const u = UP[upgradeId];
  if (!u) return false;
  if (!u.repeatable && has(state, upgradeId)) return false;
  if (u.kind === 'granny' && (!state.grannies[u.granny] || state.levels[u.granny] >= u.maxLevel)) return false;
  if (u.kind === 'sheep' && state.sheep.length >= CONFIG.maxSheep) return false;
  if (u.requires) for (const k in u.requires) if (state.grannies[k] < u.requires[k]) return false;
  return true;
}
export function canAfford(state, upgradeId) { return isAvailable(state, upgradeId) && state.biscuits >= costOf(state, upgradeId); }
export function buy(state, upgradeId) {
  if (!canAfford(state, upgradeId)) return false;
  const u = UP[upgradeId];
  state.biscuits -= costOf(state, upgradeId);
  if (u.kind === 'granny') state.levels[u.granny] += 1;
  else state.owned[upgradeId] = (state.owned[upgradeId] || 0) + 1;
  if (u.kind === 'activate') state.grannies[u.granny] = 1;
  if (u.kind === 'sheep') state.sheep.push(newSheep());
  return true;
}
/** Wake a granny with biscuits (one-off). */
export function activateGranny(state, kind) { return buy(state, kind); }

// ---------- time ----------
export function tick(state, dt) {
  state.time += dt;
  // sheep regrow, release decay
  for (const s of state.sheep) {
    if (!s.wool) { s.regrowS -= dt; if (s.regrowS <= 0) { s.wool = true; s.regrowS = 0; } }
    else if (!s.touched && s.progress > 0) s.progress = Math.max(0, s.progress - CONFIG.shearDecayPerS * dt / shearHoldS(state));
    s.touched = false;
  }
  const g = state.grannies, pm = porterMult(state);
  if (g.shepherd) {
    const l = lvl(state, 'shepherd') || { shearMult: 1, batch: 1 };
    state.acc.shepherd += dt * pm / (CONFIG.shepherdS * l.shearMult);
    while (state.acc.shepherd >= 1) {
      let n = 0;
      for (const x of state.sheep) {
        if (n >= l.batch) break;
        if (x.wool && x.progress === 0) { x.wool = false; x.regrowS = CONFIG.regrowS; state.basket += 1; state.stats.woolSheared += 1; n++; }
      }
      if (n === 0) { state.acc.shepherd = 1; break; } // waits for a regrown sheep
      state.acc.shepherd -= 1;
    }
  }
  if (g.spinner) {
    const l = lvl(state, 'spinner') || { mult: 1, batch: 1 };
    state.acc.spinner += dt * pm * l.mult / CONFIG.spinnerS;
    while (state.acc.spinner >= 1) {
      const n = Math.min(l.batch, Math.floor(state.basket));
      if (n < 1) { state.acc.spinner = 1; break; }
      state.basket -= n; state.yarn += n * CONFIG.yarnPerWoolM; state.acc.spinner -= 1;
    }
  }
  if (g.knitter && state.yarn > 0) {
    const l = lvl(state, 'knitter') || { mult: 1 };
    const m = Math.min(state.yarn, CONFIG.knitterMps * l.mult * pm * dt);
    state.yarn -= m; state.scarf += m;
  }
  // cats
  const c = state.cat;
  if (!c.present) {
    c.nextS -= dt;
    if (c.nextS <= 0 && state.scarf > 3) { c.present = true; c.stayS = 0; }
    else if (c.nextS <= 0) c.nextS = 10;
  } else {
    c.stayS += dt;
    const mult = has(state, 'bell') ? CONFIG.catBellMult : 1;
    unravel(state, (CONFIG.catUnravelBaseMps + CONFIG.catUnravelFrac * state.scarf) * mult * dt);
    if (c.stayS >= CONFIG.catMaxStayS) { c.present = false; c.nextS = catGapS(state); }
  }
}

// ---------- HUD getters ----------
export const getWool = (s) => s.wool;
export const getYarnM = (s) => s.yarn;
export const getScarfM = (s) => s.scarf;
export const getBiscuits = (s) => s.biscuits;
export const getBasketWool = (s) => Math.floor(s.basket);
export const getGrannies = (s) => ({ ...s.grannies });
export function getHud(s) {
  return { wool: s.wool, yarnM: s.yarn, scarfM: s.scarf, biscuits: s.biscuits, basketWool: Math.floor(s.basket),
    grannies: { ...s.grannies }, sheep: s.sheep.length, catPresent: s.cat.present, next: nextWrappable(s) };
}
export function isFinished(s) { return !!s.wrapped[WRAPPABLES[WRAPPABLES.length - 1].id]; }
