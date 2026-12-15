// Truffle Wood: generative background music + nature ambience (Tone.js, all synthesized, no samples).
//
//   import { createMusic } from './music.js';
//   const music = createMusic();            // or createMusic(Tone) / createMusic(audioContext)
//   await music.start();                    // call from a user gesture
//   music.setVolume(0.6); music.setAmbience(0.5); music.duck(0.5, 0.6);   // duck(amount 0..1, seconds)
//   music.stop();
//
// Form (F major, ~74 bpm, 38 bars = ~2:03 first pass, then loops 36 bars = ~1:57 with new variations):
//   intro(2) A(8) A'(8) B(8, D dorian) A''(8, borrowed Bbm6) coda(4) -> loops to A
// Everything below the TUNING block is plain data you can edit.
import * as Tone from 'tone';

// ---------------------------------------------------------------- TUNING
export const TUNING = {
  bpm: 74,
  // mix, in dB (relative levels of each instrument before the master)
  mix: { piano: 1, tine: -13, guitar: -10, bass: -8, flute: -8, brush: -26, shaker: -34 },
  reverbDecay: 5.5,     // seconds
  reverbSend: { piano: 0.35, guitar: 0.4, flute: 0.55, bass: 0.05, perc: 0.1, birds: 0.7, crow: 1 },
  wind: 0.55,           // wind level inside the ambience layer
  birdChance: 0.4,      // chance of a bird phrase per 2.6 s tick
  crowChance: 0.07,     // chance of a distant crow per tick (cooldown 25 s)
  masterGain: 0.9,
};

// ---------------------------------------------------------------- THEORY DATA
const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export const midi = (n) => { // 'Bb4' -> 70
  const m = /^([A-G])([b#]?)(-?\d)$/.exec(n);
  return 12 * (+m[3] + 1) + NOTE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
};
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

// symbol -> root pitch class, voicing intervals (3rd, 5th, 7th, 9th...), optional bass pitch class
const CHORDS = {
  Fmaj9:     { r: 5,  t: [4, 7, 11, 14] },
  Am7:       { r: 9,  t: [3, 7, 10, 14] },
  Bbmaj7s11: { r: 10, t: [4, 7, 11, 18] },
  C69:       { r: 0,  t: [4, 7, 9, 14] },
  Dm9:       { r: 2,  t: [3, 7, 10, 14] },
  Gm9:       { r: 7,  t: [3, 7, 10, 14] },
  Bbmaj7:    { r: 10, t: [4, 7, 11, 14] },
  C7sus:     { r: 0,  t: [5, 7, 10, 14] },
  Gadd9:     { r: 7,  t: [4, 7, 14, 12] },
  Fmaj7A:    { r: 5,  t: [4, 7, 11, 14], bass: 9 },
  Bbm6:      { r: 10, t: [3, 7, 9, 14] },
  Fmaj9C:    { r: 5,  t: [4, 7, 11, 14], bass: 0 },
  Fmaj9A:    { r: 5,  t: [4, 7, 11, 14], bass: 9 },
};
const SCALE_F = [5, 7, 9, 10, 0, 2, 4];  // F major
const SCALE_C = [0, 2, 4, 5, 7, 9, 11];  // C major = D dorian for the B section

// Melodies: [startBeat, note, durationBeats]; beats counted from the section start (4 per bar)
const MEL_A = [
  [0, 'A4', 1.5], [1.5, 'C5', .5], [2, 'D5', 2],
  [4, 'E5', 1.5], [5.5, 'D5', .5], [6, 'C5', 2],
  [8, 'D5', 1], [9, 'E5', 1.5], [10.5, 'D5', .5], [11, 'C5', 1],
  [12, 'G4', 1.5], [13.5, 'A4', .5], [14, 'C5', 2],
  [16, 'D5', 1.5], [17.5, 'F5', .5], [18, 'E5', 1], [19, 'D5', 1],
  [20, 'Bb4', 2], [22, 'A4', 1], [23, 'G4', 1],
  [24, 'A4', 1], [25, 'C5', 1], [26, 'D5', 1], [27, 'Bb4', 1],
  [28, 'A4', 3],
];
const MEL_A2 = [ // the answer phrase: higher, ends open on C so B can begin
  [0, 'C5', 1], [1, 'D5', .5], [1.5, 'F5', 1.5], [3, 'E5', 1],
  [4, 'E5', 1], [5, 'G5', 1.5], [6.5, 'E5', .5], [7, 'C5', 1],
  [8, 'D5', 1.5], [9.5, 'F5', .5], [10, 'E5', 2],
  [12, 'D5', 1], [13, 'C5', 1], [14, 'G4', 2],
  [16, 'F5', 1.5], [17.5, 'E5', .5], [18, 'D5', 2],
  [20, 'D5', 1], [21, 'Bb4', 1], [22, 'G4', 2],
  [24, 'A4', 1], [25, 'Bb4', 1], [26, 'C5', 1], [27, 'D5', 1],
  [28, 'G4', 1], [29, 'A4', 1], [30, 'C5', 2],
];
const MEL_B = [
  [0, 'F5', 1.5], [1.5, 'E5', .5], [2, 'D5', 1], [3, 'A4', 1],
  [4, 'B4', 1.5], [5.5, 'D5', .5], [6, 'E5', 2],
  [8, 'F5', 1], [9, 'A5', 1.5], [10.5, 'G5', .5], [11, 'F5', 1],
  [12, 'E5', 2], [14, 'D5', 1], [15, 'B4', 1],
  [16, 'D5', 1.5], [17.5, 'E5', .5], [18, 'F5', 2],
  [20, 'C5', 1.5], [21.5, 'A4', .5], [22, 'C5', 1], [23, 'E5', 1],
  [24, 'D5', 2], [26, 'Bb4', 1], [27, 'G4', 1],
  [28, 'G4', 1], [29, 'Bb4', 1], [30, 'C5', 2],
];
const MEL_A3 = MEL_A.map((n) => n.slice()).filter((n) => n[0] < 12 || n[0] >= 16);
MEL_A3.push([12, 'Db5', 2], [14, 'C5', 2]); // over the borrowed Bbm6
MEL_A3.sort((a, b) => a[0] - b[0]);
const MEL_CODA = [[0, 'D5', 2], [2, 'C5', 2], [4, 'Db5', 2], [6, 'C5', 2], [8, 'A4', 3], [12, 'G4', 2]];

// Layer presence per section: probability that the layer plays in a given 2-bar phrase.
// patterns: weighted choice of piano comping styles.
export const FORM = [
  { id: 'intro', label: 'Intro', once: true, scale: SCALE_F, melody: [], orn: 0,
    chords: [['Fmaj9'], ['Fmaj9']],
    layers: { piano: 1, bass: 0.0, guitar: 0, perc: 0, melody: 0 }, comp: { arp: 1 } },
  { id: 'A', label: 'A', scale: SCALE_F, melody: MEL_A, orn: 0.0,
    chords: [['Fmaj9'], ['Am7'], ['Bbmaj7s11'], ['C69'], ['Dm9'], ['Gm9'], [['Bbmaj7', 2], ['C7sus', 2]], ['Fmaj9']],
    layers: { piano: 1, bass: 0.8, guitar: 0.2, perc: 0, melody: 1 }, comp: { hold: 5, arp: 3, sync: 2 } },
  { id: "A'", label: "A'", scale: SCALE_F, melody: MEL_A2, orn: 0.5,
    chords: [['Fmaj9'], ['Am7'], ['Bbmaj7s11'], ['C69'], ['Dm9'], ['Bbmaj7'], ['Gm9'], ['C7sus']],
    layers: { piano: 0.95, bass: 1, guitar: 0.8, perc: 0.5, melody: 1 }, comp: { hold: 3, arp: 3, sync: 4 } },
  { id: 'B', label: 'B (dorian)', scale: SCALE_C, melody: MEL_B, orn: 0.35,
    chords: [['Dm9'], ['Gadd9'], ['Dm9'], ['Gadd9'], ['Bbmaj7s11'], ['Fmaj7A'], ['Gm9'], ['C7sus']],
    layers: { piano: 1, bass: 1, guitar: 0.9, perc: 0.9, melody: 0.9 }, comp: { hold: 3, arp: 2, sync: 5 } },
  { id: "A''", label: "A''", scale: SCALE_F, melody: MEL_A3, orn: 0.6,
    chords: [['Fmaj9'], ['Am7'], ['Bbmaj7s11'], ['Bbm6'], ['Fmaj9A'], ['Gm9'], ['C7sus'], ['Fmaj9']],
    layers: { piano: 1, bass: 1, guitar: 0.7, perc: 0.4, melody: 1 }, comp: { hold: 4, arp: 3, sync: 3 } },
  { id: 'coda', label: 'Coda', scale: SCALE_F, melody: MEL_CODA, orn: 0.2,
    chords: [['Bbmaj7'], ['Bbm6'], ['Fmaj9C'], ['C7sus']],
    layers: { piano: 1, bass: 0.9, guitar: 0.5, perc: 0, melody: 0.9 }, comp: { hold: 5, arp: 4, sync: 1 } },
];

// ---------------------------------------------------------------- HELPERS
function mulberry32(a) {
  return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const pickW = (rng, obj) => { // weighted choice from {key: weight}
  const ks = Object.keys(obj); let s = 0; for (const k of ks) s += obj[k];
  let r = rng() * s; for (const k of ks) { r -= obj[k]; if (r <= 0) return k; } return ks[0];
};
const inScale = (m, scale) => scale.includes(((m % 12) + 12) % 12);
function scaleStep(m, scale, n) { // move n diatonic steps (n = +/-1...)
  let x = m, dir = Math.sign(n), c = Math.abs(n);
  while (c > 0) { x += dir; if (inScale(x, scale)) c--; }
  return x;
}
// compact close-position voicing with random inversion, sometimes opened up
function voice(sym, rng, base) {
  const ch = CHORDS[sym];
  const pcs = ch.t.map((i) => (ch.r + i) % 12);
  let notes = pcs.map((pc) => { let m = base; while (m % 12 !== pc) m++; return m; }).sort((a, b) => a - b);
  if (rng() < 0.4 && notes[notes.length - 1] + 0 < 70) notes[1] += 12;  // open voicing
  return notes.sort((a, b) => a - b);
}
function bassNote(sym, lo = 38) {
  const ch = CHORDS[sym]; const pc = ch.bass ?? ch.r; let m = lo; while (m % 12 !== pc) m++; return m;
}
function ornament(mel, scale, rng, amt) {
  if (amt <= 0) return mel.map((n) => n.slice());
  const out = [];
  for (let i = 0; i < mel.length; i++) {
    const [s, name, d] = mel[i]; const m = midi(name);
    let note = [s, name, d];
    const next = mel[i + 1];
    // passing tone in a falling/rising third
    if (next && d >= 1 && Math.abs(midi(next[1]) - m) >= 3 && Math.abs(midi(next[1]) - m) <= 4 &&
        Math.abs(s + d - next[0]) < 1e-6 && inScale(m, scale) && rng() < amt * 0.7) {
      const mid = scaleStep(m, scale, Math.sign(midi(next[1]) - m));
      const names = midiName(mid);
      out.push([s, name, d - 0.5]); out.push([s + d - 0.5, names, 0.5]); continue;
    }
    // grace note a step below, just before a note on an off-bar position
    if (s >= 0.5 && s % 4 !== 0 && inScale(m, scale) && d >= 1 && rng() < amt * 0.35) {
      out.push([s - 0.18, midiName(scaleStep(m, scale, -1)), 0.18]);
    }
    // tail neighbour on long notes
    if (d >= 2 && inScale(m, scale) && rng() < amt * 0.5) {
      out.push([s, name, d - 0.5]); out.push([s + d - 0.5, midiName(scaleStep(m, scale, rng() < 0.5 ? 1 : -1)), 0.5]); continue;
    }
    out.push(note);
  }
  return out;
}
const NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
const midiName = (m) => NAMES[m % 12] + (Math.floor(m / 12) - 1);

// ---------------------------------------------------------------- THE MUSIC
export function createMusic(ctxOrTone, opts = {}) {
  let T = Tone;
  if (ctxOrTone && ctxOrTone.PolySynth) T = ctxOrTone;
  else if (ctxOrTone && typeof ctxOrTone.createGain === 'function') T.setContext(ctxOrTone);

  const seed = opts.seed ?? Math.floor(Math.random() * 2 ** 31);
  const rng = mulberry32(seed);
  const state = { playing: false, section: '', label: '', bar: 0, bars: 0, pass: 0, layers: {}, seed, melodyMode: 'flute' };
  const listeners = new Set();
  let nodes = null, built = null, repeatId = null, ambId = null, cursor, pendingJump = null;
  let volume = opts.volume ?? 0.7, ambience = opts.ambience ?? 0.6;

  // ---- build the synth graph (lazy, so it works in a realtime or an offline context)
  function build() {
    if (nodes) return built;
    const n = {};
    n.out = new T.Gain(1).toDestination();
    n.duck = new T.Gain(1).connect(n.out);
    n.vol = new T.Gain(volume * volume).connect(n.duck);
    n.limiter = new T.Limiter(-1.5).connect(n.vol);
    n.comp = new T.Compressor({ threshold: -20, ratio: 2.5, attack: 0.05, release: 0.3 }).connect(n.limiter);
    n.musicBus = new T.Gain(TUNING.masterGain).connect(n.comp);
    n.ambVol = new T.Gain(ambience * ambience).connect(n.out);

    // reverb (convolution, generated); send bus is high-passed and low-passed so it stays soft
    n.reverb = new T.Reverb({ decay: TUNING.reverbDecay, preDelay: 0.035, wet: 1 });
    n.revIn = new T.Filter({ type: 'highpass', frequency: 220 });
    n.revLp = new T.Filter({ type: 'lowpass', frequency: 5200 });
    n.revOut = new T.Gain(0.9);
    n.revIn.chain(n.revLp, n.reverb, n.revOut);
    n.revOut.connect(n.musicBus);
    const send = (src, level) => { const g = new T.Gain(level); src.connect(g); g.connect(n.revIn); return g; };

    // --- electric piano (DX7 E.PIANO-style 2-operator FM, two layers: body + tine)
    n.pianoBus = new T.Gain(1);
    n.chorus = new T.Chorus({ frequency: 0.7, delayTime: 3.5, depth: 0.5, wet: 0.45 }).start();
    n.tremolo = new T.Tremolo({ frequency: 3.2, depth: 0.12, spread: 90 }).start();
    n.pianoLp = new T.Filter({ type: 'lowpass', frequency: 4200, rolloff: -12 });
    n.pianoBus.chain(n.chorus, n.tremolo, n.pianoLp, n.musicBus);
    send(n.pianoLp, TUNING.reverbSend.piano);
    n.piano = new T.PolySynth(T.FMSynth, {
      harmonicity: 1, modulationIndex: 2.4,
      oscillator: { type: 'sine' }, modulation: { type: 'sine' },
      envelope: { attack: 0.004, decay: 2.4, sustain: 0.0, release: 1.1 },
      modulationEnvelope: { attack: 0.003, decay: 0.9, sustain: 0.08, release: 0.6 },
    });
    n.piano.maxPolyphony = 14; n.piano.volume.value = TUNING.mix.piano;
    n.tine = new T.PolySynth(T.FMSynth, {
      harmonicity: 14, modulationIndex: 1.6,
      oscillator: { type: 'sine' }, modulation: { type: 'sine' },
      envelope: { attack: 0.002, decay: 0.28, sustain: 0.0, release: 0.2 },
      modulationEnvelope: { attack: 0.001, decay: 0.12, sustain: 0.0, release: 0.1 },
    });
    n.tine.maxPolyphony = 14; n.tine.volume.value = TUNING.mix.tine;
    n.piano.connect(n.pianoBus); n.tine.connect(n.pianoBus);

    // --- plucked guitar (Karplus-Strong), 4-voice pool
    n.gtrBus = new T.Gain(1);
    n.gtrLp = new T.Filter({ type: 'lowpass', frequency: 3000, rolloff: -12 });
    n.gtrBody = new T.Filter({ type: 'peaking', frequency: 220, Q: 0.8, gain: 3 });
    n.gtrBus.chain(n.gtrBody, n.gtrLp, n.musicBus);
    send(n.gtrLp, TUNING.reverbSend.guitar);
    n.gtr = []; n.gtrI = 0;
    for (let i = 0; i < 5; i++) {
      const p = new T.PluckSynth({ attackNoise: 0.8, dampening: 2600, resonance: 0.955, release: 1 });
      p.volume.value = TUNING.mix.guitar; p.connect(n.gtrBus); n.gtr.push(p);
    }

    // --- upright-ish bass: triangle + sine sub, soft attack, low-passed
    n.bassBus = new T.Gain(1).connect(n.musicBus);
    n.bass = new T.MonoSynth({
      oscillator: { type: 'triangle' },
      envelope: { attack: 0.025, decay: 0.5, sustain: 0.55, release: 0.45 },
      filter: { type: 'lowpass', Q: 0.8, rolloff: -24 },
      filterEnvelope: { attack: 0.02, decay: 0.35, sustain: 0.25, release: 0.4, baseFrequency: 110, octaves: 2.3 },
    });
    n.bass.volume.value = TUNING.mix.bass; n.bass.connect(n.bassBus);
    n.sub = new T.Synth({ oscillator: { type: 'sine' }, envelope: { attack: 0.03, decay: 0.4, sustain: 0.5, release: 0.4 } });
    n.sub.volume.value = TUNING.mix.bass - 6; n.sub.connect(n.bassBus);
    send(n.bassBus, TUNING.reverbSend.bass);

    // --- breathy flute: sine + 2 soft partials, vibrato, plus band-passed noise
    n.fluteBus = new T.Gain(1);
    n.fluteLp = new T.Filter({ type: 'lowpass', frequency: 4500 });
    n.fluteBus.chain(n.fluteLp, n.musicBus);
    send(n.fluteLp, TUNING.reverbSend.flute);
    n.flute = new T.Synth({
      oscillator: { type: 'custom', partials: [1, 0.16, 0.05, 0.02] },
      envelope: { attack: 0.085, decay: 0.12, sustain: 0.85, release: 0.3 },
    });
    n.flute.volume.value = TUNING.mix.flute;
    n.vib = new T.LFO({ frequency: 5.1, min: -9, max: 9 }); n.vib.connect(n.flute.detune); n.vib.start();
    n.flute.connect(n.fluteBus);
    n.breath = new T.Noise('pink').start();
    n.breathBp = new T.Filter({ type: 'bandpass', frequency: 3000, Q: 1.1 });
    n.breathEnv = new T.AmplitudeEnvelope({ attack: 0.05, decay: 0.2, sustain: 0.3, release: 0.25 });
    n.breathG = new T.Gain(0.5);
    n.breath.chain(n.breathBp, n.breathEnv, n.breathG, n.fluteBus);
    n.breathG.gain.value = Math.pow(10, (TUNING.mix.flute - 11) / 20);

    // --- brushes
    n.percBus = new T.Gain(1).connect(n.musicBus);
    n.brush = new T.NoiseSynth({ noise: { type: 'white' }, envelope: { attack: 0.045, decay: 0.24, sustain: 0, release: 0.1 } });
    n.brushHp = new T.Filter({ type: 'highpass', frequency: 2400 });
    n.brushBp = new T.Filter({ type: 'bandpass', frequency: 5200, Q: 0.5 });
    n.brush.chain(n.brushHp, n.brushBp, n.percBus); n.brush.volume.value = TUNING.mix.brush;
    n.shaker = new T.NoiseSynth({ noise: { type: 'white' }, envelope: { attack: 0.004, decay: 0.05, sustain: 0, release: 0.02 } });
    n.shkBp = new T.Filter({ type: 'bandpass', frequency: 7500, Q: 1.2 });
    n.shaker.chain(n.shkBp, n.percBus); n.shaker.volume.value = TUNING.mix.shaker;
    send(n.percBus, TUNING.reverbSend.perc);

    // --- ambience: wind (two slowly moving noise bands) + leaf hiss + birds + a distant crow
    n.windBus = new T.Gain(TUNING.wind).connect(n.ambVol);
    n.wind = new T.Noise('pink').start();
    n.windBp = new T.Filter({ type: 'bandpass', frequency: 420, Q: 0.9 });
    n.windLp = new T.Filter({ type: 'lowpass', frequency: 1100 });
    n.windG = new T.Gain(0.2);
    n.wind.chain(n.windBp, n.windLp, n.windG, n.windBus);
    n.windF = new T.LFO({ frequency: 0.063, min: 280, max: 640, phase: 90 }).connect(n.windBp.frequency).start();
    n.windA = new T.LFO({ frequency: 0.047, min: 0.07, max: 0.34 }).connect(n.windG.gain).start();
    n.leaf = new T.Noise('white').start();
    n.leafHp = new T.Filter({ type: 'highpass', frequency: 3200 });
    n.leafLp = new T.Filter({ type: 'lowpass', frequency: 8000 });
    n.leafG = new T.Gain(0.02);
    n.leaf.chain(n.leafHp, n.leafLp, n.leafG, n.windBus);
    n.leafA = new T.LFO({ frequency: 0.083, min: 0.0, max: 0.035, phase: 200 }).connect(n.leafG.gain).start();

    n.birdBus = new T.Gain(0.5).connect(n.ambVol);
    n.birdRev = new T.Gain(TUNING.reverbSend.birds); n.birdBus.connect(n.birdRev); n.birdRev.connect(n.revIn);
    n.birds = [];
    for (let i = 0; i < 3; i++) {
      const s = new T.Synth({ oscillator: { type: 'sine' }, envelope: { attack: 0.004, decay: 0.07, sustain: 0, release: 0.06 } });
      const lp = new T.Filter({ type: 'lowpass', frequency: 6500 });
      const pan = new T.Panner(rng() * 1.6 - 0.8);
      s.volume.value = -14; s.chain(lp, pan, n.birdBus); n.birds.push(s);
    }
    n.crow = new T.Synth({ oscillator: { type: 'sawtooth' }, envelope: { attack: 0.03, decay: 0.1, sustain: 0.6, release: 0.12 } });
    n.crowBp = new T.Filter({ type: 'bandpass', frequency: 900, Q: 2 });
    n.crowLp = new T.Filter({ type: 'lowpass', frequency: 1600 });
    n.crowPan = new T.Panner(0.5);
    n.crowG = new T.Gain(0.5).connect(n.ambVol);
    n.crow.volume.value = -20;
    n.crow.chain(n.crowBp, n.crowLp, n.crowPan, n.crowG);
    n.crowRev = new T.Gain(TUNING.reverbSend.crow); n.crowPan.connect(n.crowRev); n.crowRev.connect(n.revIn);
    n.lastCrow = -100; n.lastBird = 0;
    nodes = n;
    built = n.reverb.ready;
    return built;
  }

  // ---- instrument helpers
  const jit = (s = 0.012) => (rng() - 0.5) * s;
  function pianoNote(m, t, dur, vel) {
    nodes.piano.triggerAttackRelease(mtof(m), dur, t, vel);
    nodes.tine.triggerAttackRelease(mtof(m), Math.min(dur, 0.4), t, vel * 0.8);
  }
  function pluck(m, t, vel) {
    const p = nodes.gtr[nodes.gtrI++ % nodes.gtr.length];
    p.volume.value = TUNING.mix.guitar + 20 * Math.log10(Math.max(vel, 0.05) / 0.6);
    p.triggerAttack(mtof(m), t);
  }
  function fluteNote(m, t, dur, vel = 0.8) {
    const f = mtof(m);
    nodes.flute.triggerAttackRelease(f, dur, t, vel);
    nodes.breathBp.frequency.setValueAtTime(f * 3.2, t);
    nodes.breathEnv.triggerAttackRelease(dur, t, vel);
  }
  function bassNoteOn(m, t, dur, vel = 0.8) {
    nodes.bass.triggerAttackRelease(mtof(m), dur, t, vel);
    nodes.sub.triggerAttackRelease(mtof(m), dur, t, vel * 0.9);
  }

  // ---- the generative arranger: called once per bar with the exact audio-context time
  function prepareSection(sec) {
    const pass = cursor.pass;
    const amt = Math.min(0.9, sec.orn + pass * 0.08 + rng() * 0.1 - 0.05);
    cursor.melody = sec.melody.length ? ornament(sec.melody, sec.scale, rng, amt) : [];
    // who carries the melody this time? The first A is always flute; later it can move to the piano
    let mode = 'flute';
    if (sec.id === "A''" || pass >= 1) { const r = rng(); if (r < 0.35) mode = 'piano'; else if (r < 0.5 && sec.id !== 'coda') mode = 'both'; }
    if (sec.id === 'A' && pass === 0) mode = 'flute';
    cursor.mode = mode; state.melodyMode = mode;
    cursor.drop = {};
  }
  function onBar(t) {
    if (pendingJump) { const i = FORM.findIndex((s) => s.id === pendingJump); if (i >= 0) { cursor.sec = i; cursor.bar = 0; cursor.fresh = true; } pendingJump = null; }
    let sec = FORM[cursor.sec];
    if (cursor.fresh || cursor.bar === 0) { prepareSection(sec); cursor.fresh = false; }
    const bar = cursor.bar, beat = 60 / (T.getTransport().bpm.value);
    const L = sec.layers, pass = cursor.pass;
    // phrase-level decisions (the "sometimes a part drops out")
    if (bar % 2 === 0) {
      cursor.on = {};
      for (const k of ['piano', 'bass', 'guitar', 'perc']) cursor.on[k] = rng() < L[k];
    }
    if (bar % 4 === 0) cursor.on.melody = rng() < L.melody;
    if (bar === 0 && sec.id === 'A' && pass === 0) { cursor.on.bass = false; } // let the first A breathe
    const on = cursor.on;
    state.section = sec.id; state.label = sec.label; state.bar = bar; state.bars = sec.chords.length; state.pass = pass;
    state.layers = { piano: on.piano, bass: on.bass, guitar: on.guitar, perc: on.perc, melody: on.melody, melodyBy: cursor.mode };
    for (const f of listeners) f(state);

    // chord events in this bar
    const evs = []; let acc = 0;
    for (const c of sec.chords[bar]) { const [sym, b] = Array.isArray(c) ? c : [c, 4]; evs.push({ sym, at: acc, beats: b }); acc += b; }
    const melTop = on.melody && cursor.mode !== 'flute';
    for (const ev of evs) {
      const ct = t + ev.at * beat;
      const vo = voice(ev.sym, rng, 51 + Math.floor(rng() * 6));
      // ---- piano comping
      if (on.piano) {
        const style = ev.beats < 4 ? 'hold' : pickW(rng, sec.comp);
        const vel = (melTop ? 0.4 : 0.5) + rng() * 0.08;
        const roll = 0.012 + rng() * 0.014;
        if (style === 'hold') {
          vo.forEach((m, i) => pianoNote(m, ct + i * roll + jit(), ev.beats * beat * 0.92, vel - i * 0.02));
          if (ev.beats >= 4 && rng() < 0.55) vo.slice(1).forEach((m, i) => pianoNote(m, ct + 2.5 * beat + i * roll, 1.6 * beat, vel * 0.55));
        } else if (style === 'arp') {
          const idx = [0, 1, 2, 3, 2];
          [0, 0.75, 1.5, 2.25, 3.0].forEach((b, i) => pianoNote(vo[idx[i] % vo.length] + (i === 3 && rng() < 0.4 ? 12 : 0), ct + b * beat + jit(), 1.8 * beat, vel * (i === 0 ? 1 : 0.72)));
        } else { // 'sync': chord on 1, answer on the 'and' of 2, tail on 4
          vo.forEach((m, i) => pianoNote(m, ct + i * roll + jit(), 1.5 * beat, vel - i * 0.02));
          vo.slice(1).forEach((m, i) => pianoNote(m, ct + 1.5 * beat + i * roll + jit(), 1.5 * beat, vel * 0.6));
          if (rng() < 0.5) pianoNote(vo[vo.length - 1] + 12 * (rng() < 0.3), ct + 3 * beat + jit(), 1.4 * beat, vel * 0.45);
        }
      }
      // ---- bass
      if (on.bass) {
        const r = bassNote(ev.sym), fifth = r + 7 > 52 ? r - 5 : r + 7;
        if (ev.beats < 4) bassNoteOn(r, ct + jit(0.01), ev.beats * beat * 0.9, 0.75);
        else {
          const p = pickW(rng, { a: 4, b: 3, c: 2 });
          if (p === 'a') { bassNoteOn(r, ct + jit(0.01), 2.3 * beat, 0.8); bassNoteOn(fifth, ct + 2.5 * beat, 1.3 * beat, 0.6); }
          else if (p === 'b') { bassNoteOn(r, ct + jit(0.01), 1.8 * beat, 0.8); bassNoteOn(r, ct + 2 * beat, 0.9 * beat, 0.55); bassNoteOn(fifth, ct + 3 * beat, 0.9 * beat, 0.5); }
          else bassNoteOn(r, ct + jit(0.01), 3.7 * beat, 0.8);
        }
      }
      // ---- guitar fingerpicking
      if (on.guitar && ev.beats >= 4) {
        const g = voice(ev.sym, rng, 55 + Math.floor(rng() * 5));
        let root = bassNote(ev.sym, 40); if (root > 52) root -= 12;
        const all = [root, ...g];
        const pat = pickW(rng, { a: 3, b: 3, c: 2 });
        const P = pat === 'a' ? [[0, 0], [1, 2], [1.5, 3], [2, 1], [3, 2], [3.5, 4]]
          : pat === 'b' ? [[0, 0], [0.5, 3], [1, 2], [2, 1], [2.5, 4], [3, 3]]
          : [[0, 0], [1.5, 2], [2, 3], [3, 4], [3.5, 2]];
        const gv = 0.5 + rng() * 0.12;
        for (const [b, i] of P) pluck(all[Math.min(i, all.length - 1)], ct + b * beat + jit(0.015), gv * (b % 1 ? 0.8 : 1));
      }
    }
    // ---- melody notes starting within this bar
    if (on.melody) {
      const lo = bar * 4, hi = lo + 4;
      for (const [s, name, d] of cursor.melody) {
        if (s < lo || s >= hi) continue;
        const nt = t + (s - lo) * beat + jit(0.015);
        let m = midi(name); const dur = Math.max(0.15, d * beat * 0.95); const vel = 0.62 + rng() * 0.2;
        if (cursor.mode === 'flute' || cursor.mode === 'both') fluteNote(m, nt, dur, vel);
        if (cursor.mode === 'piano') pianoNote(m + (m < 66 ? 12 : 0), nt, Math.min(dur, 2.5 * beat), 0.65);
        if (cursor.mode === 'both') pianoNote(m - 12, nt + 0.02, Math.min(dur, 2 * beat), 0.35);
        if (cursor.mode === 'piano' && d >= 2 && rng() < 0.8) { // flute sustains a soft pad tone under the piano lead
          fluteNote(m - 5 < 66 ? m + 7 : m - 5, nt + 0.06, dur * 0.9, 0.35);
        }
      }
    }
    // ---- brushes: soft swish on 2 and 4, rare ghost
    if (on.perc) {
      const hits = [[1, 0.5 + rng() * 0.25], [3, 0.5 + rng() * 0.25]]; if (rng() < 0.55) hits.push([2.5, 0.25]);
      hits.sort((x, y) => x[0] - y[0]);   // NoiseSynth is monophonic: times must ascend
      for (const [b, v] of hits) nodes.brush.triggerAttackRelease(0.5 * beat, t + b * beat, v);
      for (const b of [0.5, 1.5, 2.5, 3.5]) if (rng() < 0.35) nodes.shaker.triggerAttackRelease(0.05, t + b * beat + jit(0.01), 0.3 + rng() * 0.2);
    }

    // advance the form
    cursor.bar++;
    if (cursor.bar >= sec.chords.length) {
      cursor.bar = 0; cursor.sec++;
      if (cursor.sec >= FORM.length) { cursor.sec = 1; cursor.pass++; }  // loop back to A, skipping the intro
    }
  }

  // ---- ambience scheduler (every 2.6 s): birds, a crow now and then
  function onAmbTick(t) {
    const n = nodes;
    if (rng() < TUNING.birdChance && t - n.lastBird > 1.2) {
      n.lastBird = t;
      const b = n.birds[Math.floor(rng() * n.birds.length)];
      const kind = pickW(rng, { chirp: 5, trill: 2, whistle: 2 });
      let tt = t + rng() * 0.8; const f0 = 2400 + rng() * 1800;
      const note = (at, a, z, dur) => { b.triggerAttackRelease(a, dur, at, 0.5 + rng() * 0.4); b.frequency.setValueAtTime(a, at); b.frequency.exponentialRampToValueAtTime(z, at + dur); };
      if (kind === 'chirp') { const k = 2 + Math.floor(rng() * 4); for (let i = 0; i < k; i++) { note(tt, f0, f0 * (1.15 + rng() * 0.3), 0.07); tt += 0.12 + rng() * 0.08; } }
      else if (kind === 'trill') { const k = 7 + Math.floor(rng() * 6); for (let i = 0; i < k; i++) { note(tt, f0 * (i % 2 ? 1.12 : 1), f0 * (i % 2 ? 1 : 1.12), 0.04); tt += 0.065; } }
      else { note(tt, 2200, 2050, 0.28); note(tt + 0.4, 1800, 1500, 0.4); }
    }
    if (rng() < TUNING.crowChance && t - n.lastCrow > 25) {
      n.lastCrow = t; n.crowPan.pan.value = rng() < 0.5 ? -0.7 : 0.7;
      const k = 2 + Math.floor(rng() * 2); let tt = t + 0.3;
      for (let i = 0; i < k; i++) {
        const f = 330 + rng() * 40, dur = 0.34;
        n.crow.triggerAttackRelease(f, dur, tt, 0.8);
        n.crow.frequency.setValueAtTime(f * 1.15, tt); n.crow.frequency.exponentialRampToValueAtTime(f * 0.8, tt + dur);
        tt += 0.55 + rng() * 0.1;
      }
    }
  }

  // ---------------------------------------------------------------- public API
  const api = {
    get state() { return state; },
    get seed() { return seed; },
    get ready() { return built; },
    get nodes() { return nodes; },
    sections: FORM.map((s) => ({ id: s.id, label: s.label, bars: s.chords.length })),
    async start() {
      if (state.playing) return;
      try { if (T.getContext().state !== 'running') await T.start(); } catch (e) { /* offline contexts */ }
      await build();
      const tr = T.getTransport();
      tr.bpm.value = opts.bpm ?? TUNING.bpm;
      const now = T.now();
      nodes.out.gain.cancelScheduledValues(now); nodes.out.gain.setValueAtTime(0, now); nodes.out.gain.linearRampToValueAtTime(1, now + 1.5);
      nodes.duck.gain.cancelScheduledValues(now); nodes.duck.gain.value = 1;
      cursor = { sec: 0, bar: 0, pass: 0, melody: [], on: {}, mode: 'flute', fresh: true };
      tr.cancel(0); pendingJump = null;
      repeatId = tr.scheduleRepeat((t) => onBar(t), '1m', 0);
      ambId = tr.scheduleRepeat((t) => onAmbTick(t), 2.6, 0);
      tr.start('+0.1');
      state.playing = true;
    },
    stop(fade = 1.2) {
      if (!state.playing || !nodes) return;
      const now = T.now(), tr = T.getTransport();
      nodes.out.gain.cancelScheduledValues(now); nodes.out.gain.setValueAtTime(nodes.out.gain.value, now);
      nodes.out.gain.linearRampToValueAtTime(0, now + fade);
      state.playing = false; state.layers = {};
      const stopAt = now + fade + 0.05;
      tr.clear(repeatId); tr.clear(ambId);
      tr.stop(stopAt);
      try { nodes.piano.releaseAll(stopAt); nodes.tine.releaseAll(stopAt); } catch (e) { /* ok */ }
    },
    setVolume(v) { volume = Math.max(0, Math.min(1, v)); if (nodes) nodes.vol.gain.rampTo(volume * volume, 0.1); },
    setAmbience(v) { ambience = Math.max(0, Math.min(1, v)); if (nodes) nodes.ambVol.gain.rampTo(ambience * ambience, 0.1); },
    // briefly lower the music for an SFX: amount 0..1 (0.5 = half volume), seconds until recovered
    duck(amount = 0.5, seconds = 0.6) {
      if (!nodes) return;
      const now = T.now(), g = nodes.duck.gain, floor = Math.max(0, 1 - amount);
      g.cancelScheduledValues(now); g.setValueAtTime(g.value, now);
      g.linearRampToValueAtTime(floor, now + 0.04);
      g.linearRampToValueAtTime(1, now + 0.04 + Math.max(0.1, seconds));
    },
    jumpTo(id) { pendingJump = id; },          // takes effect at the next bar line
    onBar(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    dispose() { if (state.playing) api.stop(0); /* graph is left to the GC with the context */ },
  };
  return api;
}
