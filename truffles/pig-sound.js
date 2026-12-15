// Pig sounds for Truffle Wood: real CC0 recordings (see sfx/pig/CREDITS.md), loaded and decoded once.
// Same API as the synth version: createPigSounds(ctx, dest) -> { oink, snort, grunt, happy, squeal, snore }.
// Each takes { pitch = 1, pan = 0, gain = 1 } and returns the clip duration in seconds (0 if still loading: silent fallback).
// Suggested pitch: potbelly 0.85, pink 1.1 (applied as playbackRate, +-5% random per play).
// Extra: result.ready (Promise, resolves when all clips are decoded), result.loaded (count).

const U = {
  oink: [new URL('./sfx/pig/oink1.mp3', import.meta.url).href, new URL('./sfx/pig/oink2.mp3', import.meta.url).href, new URL('./sfx/pig/oink3.mp3', import.meta.url).href, new URL('./sfx/pig/oink4.mp3', import.meta.url).href, new URL('./sfx/pig/oink5.mp3', import.meta.url).href],
  happy: [new URL('./sfx/pig/happy1.mp3', import.meta.url).href, new URL('./sfx/pig/happy2.mp3', import.meta.url).href],
  grunt: [new URL('./sfx/pig/grunt1.mp3', import.meta.url).href, new URL('./sfx/pig/grunt2.mp3', import.meta.url).href],
  snort: [new URL('./sfx/pig/snort1.mp3', import.meta.url).href, new URL('./sfx/pig/snort2.mp3', import.meta.url).href],
  squeal: [new URL('./sfx/pig/squeal1.mp3', import.meta.url).href, new URL('./sfx/pig/squeal2.mp3', import.meta.url).href],
  snore: [new URL('./sfx/pig/snore1.mp3', import.meta.url).href],
};
const LEVEL = 0.5; // clips are normalised to -3 dBFS; this keeps the peak near -9 dBFS

export function createPigSounds(ctx, destination) {
  const bank = {}, api = { loaded: 0 }, rnd = (a, b) => a + Math.random() * (b - a), last = {};
  const jobs = [];
  for (const k in U) { bank[k] = []; for (const url of U[k]) jobs.push(fetch(url).then(r => r.arrayBuffer()).then(b => ctx.decodeAudioData(b)).then(buf => { bank[k].push(buf); api.loaded++; }).catch(() => {})); }
  api.ready = Promise.all(jobs).then(() => api);

  function play(kind, { pitch = 1, pan = 0, gain = 1 } = {}) {
    const list = bank[kind]; if (!list.length) return 0;
    let i = Math.floor(Math.random() * list.length); if (list.length > 1 && i === last[kind]) i = (i + 1) % list.length; last[kind] = i; // avoid immediate repeats
    const buf = list[i], src = ctx.createBufferSource(), g = ctx.createGain(); let n = g;
    src.buffer = buf; src.playbackRate.value = pitch * rnd(0.95, 1.05); g.gain.value = LEVEL * Math.min(Math.max(gain, 0), 1.6);
    src.connect(g);
    if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); g.connect(p); n = p; }
    n.connect(destination); src.start(); return buf.duration / src.playbackRate.value;
  }
  for (const k of ['oink', 'snort', 'grunt', 'happy', 'squeal', 'snore']) api[k] = p => play(k, p);
  return api;
}
