// Pig sounds for Truffle Wood: real CC0 recordings (see sfx/pig/CREDITS.md), loaded and decoded once.
// v3 'cute' pass: clips are played faster (piglet-like), lowpassed, low-shelved and trimmed; snort and snore are synthesized noise.
// Same API as the synth version: createPigSounds(ctx, dest) -> { oink, snort, grunt, happy, squeal, snore }.
// Each takes { pitch = 1, pan = 0, gain = 1 } and returns the clip duration in seconds (0 if still loading: silent fallback).
// Suggested pitch: potbelly 0.85, pink 1.1 (multiplied by RATE_K and +-5% random, applied as playbackRate).
// Extra: result.ready (Promise, resolves when all clips are decoded), result.loaded (count).

const U = {
  oink: [new URL('./sfx/pig/oink1.mp3', import.meta.url).href, new URL('./sfx/pig/oink2.mp3', import.meta.url).href, new URL('./sfx/pig/oink3.mp3', import.meta.url).href, new URL('./sfx/pig/oink4.mp3', import.meta.url).href, new URL('./sfx/pig/oink5.mp3', import.meta.url).href],
  happy: [new URL('./sfx/pig/happy1.mp3', import.meta.url).href, new URL('./sfx/pig/happy2.mp3', import.meta.url).href],
  grunt: [new URL('./sfx/pig/grunt1.mp3', import.meta.url).href, new URL('./sfx/pig/grunt2.mp3', import.meta.url).href],
  snort: [new URL('./sfx/pig/snort1.mp3', import.meta.url).href, new URL('./sfx/pig/snort2.mp3', import.meta.url).href],
  squeal: [new URL('./sfx/pig/squeal1.mp3', import.meta.url).href, new URL('./sfx/pig/squeal2.mp3', import.meta.url).href],
  snore: [new URL('./sfx/pig/snore1.mp3', import.meta.url).href],
};
const LEVEL = 0.5; // clips are normalised to -3 dBFS; this keeps the peak well under -6 dBFS
const RATE_K = 1.5; // pink 1.1 -> 1.65x, potbelly 0.85 -> 1.28x: piglet-high

export function createPigSounds(ctx, destination) {
  const bank = {}, api = { loaded: 0 }, rnd = (a, b) => a + Math.random() * (b - a), last = {}, jobs = [];
  for (const k in U) { bank[k] = []; for (const url of U[k]) jobs.push(fetch(url).then(r => r.arrayBuffer()).then(b => ctx.decodeAudioData(b)).then(buf => { bank[k].push(buf); api.loaded++; }).catch(() => {})); }
  api.ready = Promise.all(jobs).then(() => api);
  let nbuf = null; const noise = () => nbuf ||= (() => { const b = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; })();

  // output: gain -> pan -> destination
  function outNode({ pan = 0, gain = 1 }, level = LEVEL) {
    const g = ctx.createGain(); g.gain.value = level * Math.min(Math.max(gain, 0), 1.6); let n = g;
    if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); g.connect(p); n = p; }
    n.connect(destination); return g;
  }
  const pick = (kinds) => { const all = kinds.flatMap(k => bank[k].map(b => [k, b])); return all.length ? all[Math.floor(Math.random() * all.length)] : null; };
  // One processed clip hit at absolute time t. Source segment [off, off+srcDur] at rate r (optionally gliding to r2); lowpass lp, low shelf cut.
  function hit(o, buf, t, { off = 0, srcDur, rate, rate2, lp = 5500, shelfDb = -9, shelfHz = 420, atk = 0.006, rel = 0.05, vol = 1 }) {
    srcDur = Math.min(srcDur ?? buf.duration - off, buf.duration - off);
    const src = ctx.createBufferSource(), sh = ctx.createBiquadFilter(), f = ctx.createBiquadFilter(), g = ctx.createGain(), dur = srcDur / (rate2 ? (rate + rate2) / 2 : rate);
    src.buffer = buf; src.playbackRate.setValueAtTime(rate, t); if (rate2) src.playbackRate.linearRampToValueAtTime(rate2, t + dur);
    sh.type = 'lowshelf'; sh.frequency.value = shelfHz; sh.gain.value = shelfDb; f.type = 'lowpass'; f.frequency.value = lp; f.Q.value = 0.5;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + atk); g.gain.setValueAtTime(vol, Math.max(t + atk, t + dur - rel)); g.gain.linearRampToValueAtTime(0.0001, t + dur);
    src.connect(sh).connect(f).connect(g).connect(outNode(o)); src.start(t, off, srcDur + 0.02); src.stop(t + dur + 0.05);
    return dur;
  }
  const R = p => (p.pitch ?? 1) * RATE_K * rnd(0.95, 1.05);
  const T = () => ctx.currentTime + 0.01;

  api.oink = p => { const c = pick(['oink']); if (!c) return 0; const r = R(p); return hit(p, c[1], T(), { srcDur: rnd(0.34, 0.42), rate: r, rate2: r * 1.08, atk: 0.008, rel: 0.09 }); };
  // happy: 3-4 very short high grunts, 70-110 ms apart, each a little higher
  api.happy = p => { const n = 3 + (Math.random() < 0.5 ? 1 : 0), t0 = T(); let t = t0, r = R(p) * 1.15;
    for (let k = 0; k < n; k++) { const c = pick(['oink', 'happy']); if (!c) return 0; const d = hit(p, c[1], t, { off: rnd(0, 0.04), srcDur: rnd(0.11, 0.15), rate: r, rate2: r * 1.1, atk: 0.004, rel: 0.03, lp: 6000, vol: 0.9 }); t += d + rnd(0.07, 0.11); r *= 1.05; }
    return t - t0; };
  // squeal: short, bright, rising squeak
  api.squeal = p => { const c = pick(['squeal']); if (!c) return 0; const r = R(p) * 1.15; return hit({ ...p, gain: (p.gain ?? 1) * 1.8 }, c[1], T(), { off: rnd(0, 0.08), srcDur: rnd(0.5, 0.6), rate: r * 0.9, rate2: r * 1.4, lp: 7500, shelfDb: -14, shelfHz: 600, atk: 0.01, rel: 0.1 }); };
  // grunt: soft, low-ish, short "hmf", quieter and dark
  api.grunt = p => { const c = pick(['grunt']); if (!c) return 0; return hit(p, c[1], T(), { off: 0.03, srcDur: rnd(0.4, 0.5), rate: (p.pitch ?? 1) * 1.15 * rnd(0.95, 1.05), lp: 1500, shelfDb: -6, atk: 0.04, rel: 0.12, vol: 0.55 }); };
  // snort: 2-4 quick airy noise sniffs (synth)
  api.snort = p => { const o = p, t0 = T(), n = 2 + Math.floor(Math.random() * 3), dst = outNode(o, 0.5), k = Math.pow(p.pitch ?? 1, 0.5); let t = 0;
    for (let i = 0; i < n; i++) { const d = rnd(0.05, 0.09), at = t0 + t, s = ctx.createBufferSource(), hp = ctx.createBiquadFilter(), bp = ctx.createBiquadFilter(), a = ctx.createGain();
      s.buffer = noise(); hp.type = 'highpass'; hp.frequency.value = 1100; bp.type = 'bandpass'; bp.Q.value = 0.9; bp.frequency.setValueAtTime(rnd(2200, 2800) * k, at); bp.frequency.linearRampToValueAtTime(rnd(3200, 4200) * k, at + d);
      a.gain.setValueAtTime(0.0001, at); a.gain.linearRampToValueAtTime(rnd(0.8, 1.1), at + 0.008); a.gain.exponentialRampToValueAtTime(0.0001, at + d);
      s.connect(hp).connect(bp).connect(a).connect(dst); s.start(at, rnd(0, 1)); s.stop(at + d + 0.02); t += d + rnd(0.04, 0.07); }
    return t; };
  // snore: cartoon sleep: soft nasal rumble inhale ("snrrrk", ~1.2 s) then a gentle sine whistle sliding 1.6k -> 0.9k Hz ("fweee~", ~0.8 s) with vibrato + breath
  api.snore = p => { const t0 = T(), dst = outNode(p, 0.4), k = Math.pow(p.pitch ?? 1, 0.4), inh = rnd(1.1, 1.3), wh = rnd(0.75, 0.9), tw = t0 + inh + 0.05;
    // inhale: low noise swelling through a nasal bandpass, chopped by a soft ~28 Hz flutter
    { const s = ctx.createBufferSource(), bp = ctx.createBiquadFilter(), l = ctx.createBiquadFilter(), a = ctx.createGain(), m = ctx.createOscillator(), mg = ctx.createGain();
      s.buffer = noise(); bp.type = 'bandpass'; bp.Q.value = 1.6; bp.frequency.setValueAtTime(260 * k, t0); bp.frequency.linearRampToValueAtTime(520 * k, t0 + inh); l.type = 'lowpass'; l.frequency.value = 1000;
      a.gain.setValueAtTime(0.0001, t0); a.gain.linearRampToValueAtTime(0.9, t0 + inh * 0.85); a.gain.linearRampToValueAtTime(0.0001, t0 + inh);
      m.frequency.value = rnd(24, 32); mg.gain.value = 0.3; m.connect(mg).connect(a.gain); m.start(t0); m.stop(t0 + inh + 0.05);
      s.connect(bp).connect(l).connect(a).connect(dst); s.start(t0, rnd(0, 1)); s.stop(t0 + inh + 0.05); }
    // exhale whistle: sine glide with vibrato, breath noise underneath
    { const o = ctx.createOscillator(), a = ctx.createGain(), v = ctx.createOscillator(), vg = ctx.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(1600 * k, tw); o.frequency.linearRampToValueAtTime(900 * k, tw + wh); v.frequency.value = rnd(5, 6.5); vg.gain.value = 22; v.connect(vg).connect(o.frequency);
      a.gain.setValueAtTime(0.0001, tw); a.gain.linearRampToValueAtTime(0.5, tw + 0.12); a.gain.setValueAtTime(0.5, tw + wh * 0.6); a.gain.linearRampToValueAtTime(0.0001, tw + wh);
      o.connect(a).connect(dst); o.start(tw); v.start(tw); o.stop(tw + wh + 0.05); v.stop(tw + wh + 0.05);
      const s = ctx.createBufferSource(), bp = ctx.createBiquadFilter(), na = ctx.createGain(); s.buffer = noise(); bp.type = 'bandpass'; bp.Q.value = 1.2; bp.frequency.setValueAtTime(1500 * k, tw); bp.frequency.linearRampToValueAtTime(1000 * k, tw + wh);
      na.gain.setValueAtTime(0.0001, tw); na.gain.linearRampToValueAtTime(0.18, tw + 0.15); na.gain.linearRampToValueAtTime(0.0001, tw + wh); s.connect(bp).connect(na).connect(dst); s.start(tw, rnd(0, 1)); s.stop(tw + wh + 0.05); }
    return inh + 0.05 + wh; };
  return api;
}
