// Pure game logic: no THREE, no DOM. True scarf length lives here in metres,
// separate from any world-space position (see DESIGN.md "Scale model").

export const EARTH_M = 40_075_000;

export const ZONES = [
  { id: 'room', name: 'Living room', upTo: 20 },
  { id: 'street', name: 'Street', upTo: 2_000 },
  { id: 'town', name: 'Town', upTo: 200_000 },
  { id: 'country', name: 'Country', upTo: 5_000_000 },
  { id: 'planet', name: 'Planet', upTo: EARTH_M },
];

export function createState() {
  return {
    lengthM: 1.5,      // progress, never spent
    stitches: 0,       // currency
    stitchLenM: 0.05,  // metres per stitch before wool multiplier
    sheep: 1,
    clicks: 0,
  };
}

export function woolMultiplier(state) {
  return 1 + state.sheep; // 1 sheep doubles output
}

export function knit(state, count = 1) {
  const gain = count * state.stitchLenM * woolMultiplier(state);
  state.lengthM = Math.min(EARTH_M, state.lengthM + gain);
  state.stitches += count;
  state.clicks += count;
  return gain;
}

// A cat unravels at most `cap` metres in total; returns metres actually lost.
export function unravel(state, metres, alreadyLost, cap) {
  const allowed = Math.max(0, Math.min(metres, cap - alreadyLost, state.lengthM - 0.5));
  state.lengthM -= allowed;
  return allowed;
}

export function catLossCap(lengthM) {
  return 0.08 * lengthM;
}

export function currentZone(lengthM) {
  return ZONES.find((z) => lengthM < z.upTo) ?? ZONES[ZONES.length - 1];
}

export function formatLength(m) {
  if (m < 1000) return `${m.toFixed(m < 10 ? 2 : 1)} m`;
  return `${(m / 1000).toLocaleString('en', { maximumFractionDigits: 2 })} km`;
}
