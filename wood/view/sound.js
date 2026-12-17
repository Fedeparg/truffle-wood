// Truffle Wood sounds: tiny WebAudio synth, engine-agnostic (same sounds as main.js).
let ac = null, bus = null;
// mixer: sound effects -> sfx gain, pig voices -> pigs gain, both -> master gain -> speakers (volumes from the settings menu).
// (The Tone.js music has its own output; main.js scales its volume by the master volume itself.)
const vol = { master: 1, music: 0.6, sfx: 1, pigs: 1 };
const applyVol = () => { if (bus) for (const k in vol) bus[k].gain.value = vol[k]; };
export const audio = () => { if (!ac) { ac = new AudioContext(); bus = { master: ac.createGain(), sfx: ac.createGain(), music: ac.createGain(), pigs: ac.createGain() };
  bus.sfx.connect(bus.master); bus.pigs.connect(bus.master); bus.music.connect(bus.master); bus.master.connect(ac.destination); applyVol(); } return ac; };
export const sfxOut = () => (audio(), bus.sfx);
export const pigsOut = () => (audio(), bus.pigs);
export const musicOut = () => (audio(), bus.music);
export function setVolumes(v) { Object.assign(vol, v); applyVol(); }
export const audioStarted = () => !!ac;
export const busGains = () => bus && Object.fromEntries(Object.entries(bus).map(([k, g]) => [k, +g.gain.value.toFixed(2)]));

function blip(f0, f1, dur, type = 'sine', vol = 0.12, delay = 0) { const a = audio(), t = a.currentTime + delay, o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(sfxOut()); o.start(t); o.stop(t + dur); }
let noiseBuf = null;
function noise(a) { return noiseBuf ||= (() => { const b = a.createBuffer(1, a.sampleRate * 0.35, a.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; })(); }

// footsteps by ground type: grass = soft swish, leaves = crunchy crackle, path = muffled earthy thud
export function step(kind) { const a = audio(), t = a.currentTime, src = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
  src.buffer = noise(a); src.playbackRate.value = 0.8 + Math.random() * 0.4;
  if (kind === 'leaves') { f.type = 'bandpass'; f.frequency.value = 2600 + Math.random() * 1500; f.Q.value = 0.7;
    g.gain.setValueAtTime(0, t); for (let k = 0; k < 5; k++) { const tk = t + k * 0.025 + Math.random() * 0.015; g.gain.setValueAtTime(0.06 * Math.random() + 0.02, tk); g.gain.exponentialRampToValueAtTime(0.002, tk + 0.03); } }
  else if (kind === 'path') { f.type = 'lowpass'; f.frequency.value = 380 + Math.random() * 120; g.gain.setValueAtTime(0.0, t); g.gain.linearRampToValueAtTime(0.11, t + 0.015); g.gain.exponentialRampToValueAtTime(0.001, t + 0.16); }
  else { f.type = 'bandpass'; f.frequency.value = 1700 + Math.random() * 900; f.Q.value = 0.5; g.gain.setValueAtTime(0.0, t); g.gain.linearRampToValueAtTime(0.035, t + 0.07); g.gain.exponentialRampToValueAtTime(0.001, t + 0.28); }
  src.connect(f).connect(g).connect(sfxOut()); src.start(t); src.stop(t + 0.35); }

export const sfx = {
  cleared: () => [523, 659, 784, 1047].forEach((f, i) => blip(f, f * 1.01, 0.22, 'triangle', 0.06, i * 0.08)),
  sniff: () => { for (let k = 0; k < 3; k++) { const a = audio(), t = a.currentTime + k * 0.12, src = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(); src.buffer = noise(a); f.type = 'bandpass'; f.frequency.value = 1200; f.Q.value = 2; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.07, t + 0.04); g.gain.exponentialRampToValueAtTime(0.001, t + 0.1); src.connect(f).connect(g).connect(sfxOut()); src.start(t); src.stop(t + 0.12); } },
  plop: () => { blip(900, 160, 0.14, 'sine', 0.1); blip(300, 110, 0.1, 'triangle', 0.05, 0.03); }, // a truffle dropping into well water
  pick: () => { blip(380, 720, 0.09, 'sine', 0.13); blip(120, 60, 0.12, 'triangle', 0.08); },
  special: () => [0, 0.08, 0.16].forEach((d, i) => blip(880 * (1 + i * 0.25), 1320 * (1 + i * 0.25), 0.18, 'sine', 0.08, d)),
  coin: () => { blip(988, 988, 0.08, 'square', 0.04); blip(1319, 1319, 0.2, 'square', 0.04, 0.08); },
  nope: () => blip(220, 160, 0.15, 'triangle', 0.08),
  creak: () => { blip(140, 95, 0.22, 'sawtooth', 0.035); blip(180, 120, 0.18, 'sawtooth', 0.03, 0.16); blip(110, 150, 0.3, 'sawtooth', 0.03, 0.3); }, // chest lid
  chime: () => [784, 988, 1175, 1568].forEach((f, i) => blip(f, f, 0.5, 'sine', 0.07, 0.25 + i * 0.09)), // treasure!
  hop: () => { blip(300, 520, 0.11, 'sine', 0.07); step('leaves'); }, // double jump: soft rising boing + a rustle
  scratch: (pitch = 1) => { const a = audio(), t = a.currentTime, src = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(); // one dig tap; pitch rises as the truffle comes loose
    src.buffer = noise(a); src.playbackRate.value = (0.6 + Math.random() * 0.2) * pitch; f.type = 'bandpass'; f.frequency.value = (800 + Math.random() * 300) * pitch; f.Q.value = 0.9;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.05, t + 0.02); g.gain.exponentialRampToValueAtTime(0.001, t + 0.13); src.connect(f).connect(g).connect(sfxOut()); src.start(t); src.stop(t + 0.15); },
  buy: () => [523, 659, 784].forEach((f, i) => blip(f, f, 0.12, 'triangle', 0.08, i * 0.07)),
};
