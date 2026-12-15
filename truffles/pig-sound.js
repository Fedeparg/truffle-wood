// Procedural pig voices for Truffle Wood (WebAudio, no samples).
// Approach: source-filter model. A glottal-like sawtooth source (pitch glide + jitter)
// is shaped by parallel bandpass "formant" filters; noise adds breath.
// References:
//  - Klatt, D. (1980) "Software for a cascade/parallel formant synthesizer", JASA 67(3). (source + parallel formant resonators)
//  - Fant, G. (1960) "Acoustic Theory of Speech Production" (source-filter theory); see also
//    J. O. Smith, "Physical Audio Signal Processing", ccrma.stanford.edu/~jos/pasp (source-filter / formant filtering).
// Usage: const pig = createPigSounds(ctx, ctx.destination); pig.oink({pitch: 1.2, pan: -0.3, gain: 1});
// Every call returns the sound's duration in seconds. All sounds peak below about -6 dBFS.

export function createPigSounds(ctx, destination) {
  const rnd = (a, b) => a + Math.random() * (b - a);
  const jit = (v, p) => v * (1 + rnd(-p, p));
  let nbuf = null;
  const noiseBuf = () => nbuf ||= (() => { const b = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; })();

  // Output chain for one sound: gain (peak-safe) -> pan -> destination.
  function out({ pan = 0, gain = 1 }) {
    const g = ctx.createGain(); g.gain.value = 0.3 * Math.min(Math.max(gain, 0), 1.6);
    let n = g;
    if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); g.connect(p); n = p; }
    n.connect(destination);
    return g;
  }
  // Piecewise-linear automation helper: pts = [[t, v], ...] relative to start t0.
  function curve(param, t0, pts) { param.setValueAtTime(pts[0][1], t0 + pts[0][0]); for (let i = 1; i < pts.length; i++) param.linearRampToValueAtTime(pts[i][1], t0 + pts[i][0]); }
  // Amp envelope: fast attack, soft exponential-ish decay.
  function env(param, t0, dur, peak, atk = 0.012) {
    param.setValueAtTime(0.0001, t0); param.linearRampToValueAtTime(peak, t0 + atk);
    param.setTargetAtTime(0.0001, t0 + atk + dur * 0.25, dur * 0.22);
    param.setValueAtTime(0.0001, t0 + dur);
  }

  // Core voiced sound. f0: [[t,hz]..], f1/f2: formant glides, breath: noise level.
  function voice(o, t0, { dur, f0, f1, f2, q1 = 5, q2 = 7, breath = 0.15, type = 'sawtooth', nasal = 1, vol = 1, tremolo = 0 }) {
    const dst = out(o), amp = ctx.createGain();
    env(amp.gain, t0, dur, vol); amp.connect(dst);
    const src = ctx.createOscillator(); src.type = type; curve(src.frequency, t0, f0.map(([t, v]) => [t, v * o.pitch]));
    // pitch jitter/vibrato for a living, slightly nasal buzz
    const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = rnd(28, 45); lg.gain.value = 5 * o.pitch; lfo.connect(lg).connect(src.frequency);
    // parallel formants
    const b1 = ctx.createBiquadFilter(), b2 = ctx.createBiquadFilter(), g1 = ctx.createGain(), g2 = ctx.createGain();
    b1.type = b2.type = 'bandpass'; b1.Q.value = q1; b2.Q.value = q2;
    curve(b1.frequency, t0, f1); curve(b2.frequency, t0, f2); g1.gain.value = 1.0; g2.gain.value = 0.9 * nasal;
    src.connect(b1); src.connect(b2); b1.connect(g1).connect(amp); b2.connect(g2).connect(amp);
    // low "body" through a lowpass so it isn't thin
    const lp = ctx.createBiquadFilter(), gb = ctx.createGain(); lp.type = 'lowpass'; lp.frequency.value = 900; gb.gain.value = 0.25; src.connect(lp).connect(gb).connect(amp);
    // optional amplitude flutter (the "nk" of an oink)
    if (tremolo) { const tm = ctx.createOscillator(), tg = ctx.createGain(); tm.frequency.value = tremolo; tg.gain.value = 0.35; tm.connect(tg).connect(amp.gain); tm.start(t0); tm.stop(t0 + dur + 0.05); }
    // noise breath
    if (breath) { const n = ctx.createBufferSource(), nb = ctx.createBiquadFilter(), ng = ctx.createGain(); n.buffer = noiseBuf(); n.loop = true; nb.type = 'bandpass'; nb.frequency.value = rnd(1500, 2400); nb.Q.value = 0.8;
      env(ng.gain, t0, dur, breath * vol, 0.01); n.connect(nb).connect(ng).connect(dst); n.start(t0, rnd(0, 1)); n.stop(t0 + dur + 0.05); }
    src.start(t0); lfo.start(t0); src.stop(t0 + dur + 0.05); lfo.stop(t0 + dur + 0.05);
    return dur;
  }

  const prep = (p = {}) => ({ pitch: (p.pitch ?? 1) * rnd(0.92, 1.08), pan: p.pan ?? 0, gain: p.gain ?? 1 });

  function oinkAt(o, t0, lenMul = 1, rise = 1) {
    const d = jit(0.3, 0.15) * lenMul, base = rnd(200, 250) * rise, fa = jit(1, 0.1);
    return voice(o, t0, { dur: d,
      f0: [[0, base * 0.85], [d * 0.3, base * 1.35], [d * 0.7, base * 1.05], [d, base * 0.8]],
      f1: [[0, 520 * fa], [d * 0.35, 880 * fa], [d, 600 * fa]],
      f2: [[0, 1800 * fa], [d * 0.35, 2400 * fa], [d, 1900 * fa]],
      q1: 6, q2: 8, breath: 0.12, tremolo: rnd(30, 42), vol: 1 });
  }

  return {
    oink(p) { const o = prep(p); return oinkAt(o, ctx.currentTime + 0.01); },
    happy(p) { const o = prep(p), t = ctx.currentTime + 0.01; oinkAt(o, t, 0.6, 1); oinkAt(o, t + 0.2, 0.62, rnd(1.2, 1.3)); return 0.2 + 0.2; },
    grunt(p) { const o = prep(p), d = rnd(0.35, 0.5), fa = jit(1, 0.1);
      return voice(o, ctx.currentTime + 0.01, { dur: d, f0: [[0, 120], [d * 0.4, 100], [d, 78]], f1: [[0, 450 * fa], [d, 380 * fa]], f2: [[0, 1100 * fa], [d, 900 * fa]],
        q1: 4, q2: 5, breath: 0.2, nasal: 0.5, tremolo: rnd(18, 26), vol: 0.9 }); },
    squeal(p) { const o = prep(p), d = rnd(0.28, 0.4), fa = jit(1, 0.08);
      return voice(o, ctx.currentTime + 0.01, { dur: d, type: 'sawtooth', f0: [[0, 650], [d * 0.25, 1500], [d * 0.6, 1250], [d, 1650]],
        f1: [[0, 900 * fa], [d, 1200 * fa]], f2: [[0, 2300 * fa], [d, 3000 * fa]], q1: 7, q2: 9, breath: 0.05, tremolo: rnd(12, 18), vol: 0.8 }); },
    snort(p) { const o = prep(p), t0 = ctx.currentTime + 0.01, dst = out(o), n = Math.random() < 0.5 ? 2 : 3; let t = 0;
      for (let k = 0; k < n; k++) { const d = rnd(0.09, 0.14), s = ctx.createBufferSource(), lp = ctx.createBiquadFilter(), a = ctx.createGain(), fl = ctx.createOscillator(), fg = ctx.createGain(), at = t0 + t;
        s.buffer = noiseBuf(); lp.type = 'lowpass'; lp.Q.value = 3; lp.frequency.setValueAtTime(rnd(900, 1300) * o.pitch, at); lp.frequency.linearRampToValueAtTime(rnd(1800, 2600) * o.pitch, at + d);
        a.gain.setValueAtTime(0.0001, at); a.gain.linearRampToValueAtTime(0.9, at + 0.015); a.gain.setTargetAtTime(0.0001, at + d * 0.5, d * 0.25); a.gain.setValueAtTime(0, at + d + 0.03);
        fl.frequency.value = rnd(35, 55); fg.gain.value = 0.4; fl.connect(fg).connect(a.gain);
        s.connect(lp).connect(a).connect(dst); s.start(at, rnd(0, 1)); s.stop(at + d + 0.04); fl.start(at); fl.stop(at + d + 0.04); t += d + rnd(0.04, 0.07); }
      return t; },
    snore(p) { const o = prep(p), t0 = ctx.currentTime + 0.01, dst = out(o), inh = rnd(0.6, 0.8), exh = rnd(0.7, 0.95);
      // noise breath through sweeping bandpass, plus a low flappy rattle (soft palate) on the exhale
      const s = ctx.createBufferSource(), bp = ctx.createBiquadFilter(), a = ctx.createGain(); s.buffer = noiseBuf(); bp.type = 'bandpass'; bp.Q.value = 1.2;
      curve(bp.frequency, t0, [[0, 400 * o.pitch], [inh, 900 * o.pitch], [inh + 0.05, 700 * o.pitch], [inh + exh, 350 * o.pitch]]);
      curve(a.gain, t0, [[0, 0.0001], [inh * 0.8, 0.7], [inh, 0.1], [inh + 0.08, 0.5], [inh + exh * 0.6, 0.35], [inh + exh, 0.0001]]);
      s.connect(bp).connect(a).connect(dst); s.start(t0, rnd(0, 1)); s.stop(t0 + inh + exh + 0.05);
      const r = ctx.createOscillator(), rg = ctx.createGain(), rl = ctx.createBiquadFilter(); r.type = 'sawtooth'; curve(r.frequency, t0 + inh, [[0, 70 * o.pitch], [exh, 50 * o.pitch]]);
      rl.type = 'lowpass'; rl.frequency.value = 300; curve(rg.gain, t0 + inh, [[0, 0.0001], [0.08, 0.35], [exh, 0.0001]]);
      r.connect(rl).connect(rg).connect(dst); r.start(t0 + inh); r.stop(t0 + inh + exh + 0.05);
      return inh + exh; },
  };
}
