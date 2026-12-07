// Every sound is synthesised with Web Audio, no files: the thump of a kick, the referee's
// whistle, the rattle of a post, the swish of the net, and a crowd bed that swells into a
// roar for a goal and an "ooh" for a near miss.

export function createAudio() {
  const a = { ctx: null, master: null, crowdGain: null, noise: null, muted: false, level: 0.15 };
  return a;
}

export function unlockAudio(a) {
  if (a.ctx) {
    if (a.ctx.state === 'suspended') a.ctx.resume();
    return;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  a.ctx = new AC();
  a.master = a.ctx.createGain();
  a.master.gain.value = 0.7;
  a.master.connect(a.ctx.destination);
  a.noise = makeNoise(a.ctx, 2);
  startCrowdBed(a);
}

function makeNoise(ctx, seconds) {
  const buf = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
  const data = buf.getChannelData(0);
  let brown = 0;
  for (let i = 0; i < data.length; i++) {
    const white = Math.random() * 2 - 1;
    brown = (brown + 0.02 * white) / 1.02;
    data[i] = white * 0.5 + brown * 2.5;
  }
  return buf;
}

function noiseSource(a, loop = false) {
  const s = a.ctx.createBufferSource();
  s.buffer = a.noise;
  s.loop = loop;
  return s;
}

function startCrowdBed(a) {
  const src = noiseSource(a, true);
  const band = a.ctx.createBiquadFilter();
  band.type = 'bandpass';
  band.frequency.value = 520;
  band.Q.value = 0.5;
  const low = a.ctx.createBiquadFilter();
  low.type = 'lowpass';
  low.frequency.value = 1800;
  a.crowdGain = a.ctx.createGain();
  a.crowdGain.gain.value = 0.08;
  src.connect(band).connect(low).connect(a.crowdGain).connect(a.master);
  src.start();
  a.crowdBand = band;
}

export function setCrowdLevel(a, level) {
  if (!a.ctx || !a.crowdGain) return;
  const t = a.ctx.currentTime;
  a.crowdGain.gain.setTargetAtTime(a.muted ? 0 : 0.05 + level * 0.32, t, 0.25);
  a.crowdBand.frequency.setTargetAtTime(450 + level * 500, t, 0.3);
}

export function toggleMute(a) {
  a.muted = !a.muted;
  if (a.master) a.master.gain.value = a.muted ? 0 : 0.7;
}

function env(a, node, peak, attack, decay, when = 0) {
  const t = a.ctx.currentTime + when;
  node.gain.setValueAtTime(0.0001, t);
  node.gain.exponentialRampToValueAtTime(peak, t + attack);
  node.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  return t;
}

function kick(a, power) {
  const o = a.ctx.createOscillator();
  const g = a.ctx.createGain();
  o.type = 'sine';
  const t = env(a, g, Math.min(0.9, 0.25 + power / 40), 0.004, 0.16);
  o.frequency.setValueAtTime(170, t);
  o.frequency.exponentialRampToValueAtTime(48, t + 0.15);
  o.connect(g).connect(a.master);
  o.start(t);
  o.stop(t + 0.25);
  const n = noiseSource(a);
  const f = a.ctx.createBiquadFilter();
  f.type = 'highpass';
  f.frequency.value = 1800;
  const ng = a.ctx.createGain();
  env(a, ng, 0.25, 0.002, 0.04);
  n.connect(f).connect(ng).connect(a.master);
  n.start(t);
  n.stop(t + 0.08);
}

function whistle(a, kind) {
  const blasts = kind === 'full' ? [0, 0.42, 0.84] : kind === 'half' ? [0, 0.45] : [0];
  const len = kind === 'short' ? 0.28 : 0.38;
  for (const w of blasts) {
    const o = a.ctx.createOscillator();
    const lfo = a.ctx.createOscillator();
    const lfoGain = a.ctx.createGain();
    const g = a.ctx.createGain();
    o.type = 'square';
    o.frequency.value = 2650;
    lfo.frequency.value = 28;
    lfoGain.gain.value = 120;
    lfo.connect(lfoGain).connect(o.frequency);
    const band = a.ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = 2800;
    band.Q.value = 3;
    const t = a.ctx.currentTime + w;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.22, t + 0.02);
    g.gain.setValueAtTime(0.22, t + len - 0.05);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(band).connect(g).connect(a.master);
    o.start(t);
    lfo.start(t);
    o.stop(t + len + 0.05);
    lfo.stop(t + len + 0.05);
  }
}

function filteredNoise(a, type, freq, q, peak, attack, decay, when = 0, sweepTo = 0) {
  const n = noiseSource(a);
  const f = a.ctx.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  const g = a.ctx.createGain();
  const t = env(a, g, peak, attack, decay, when);
  if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t + attack + decay);
  n.connect(f).connect(g).connect(a.master);
  n.start(t, Math.random());
  n.stop(t + attack + decay + 0.05);
}

function post(a) {
  for (const [freq, peak] of [[640, 0.25], [1610, 0.12], [2900, 0.06]]) {
    const o = a.ctx.createOscillator();
    const g = a.ctx.createGain();
    o.type = 'triangle';
    o.frequency.value = freq;
    const t = env(a, g, peak, 0.003, 0.7);
    o.connect(g).connect(a.master);
    o.start(t);
    o.stop(t + 0.8);
  }
}

function chant(a) {
  // A rising three-note horn call from the stands.
  [0, 0.3, 0.6].forEach((w, i) => {
    const o = a.ctx.createOscillator();
    const g = a.ctx.createGain();
    o.type = 'sawtooth';
    o.frequency.value = [233, 277, 349][i];
    const f = a.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 900;
    const t = env(a, g, 0.07, 0.05, 0.35, 0.5 + w);
    o.connect(f).connect(g).connect(a.master);
    o.start(t);
    o.stop(t + 0.5);
  });
}

/** Plays the sound for one simulation event. */
export function playEvent(a, e) {
  if (!a.ctx || a.muted) return;
  switch (e.name) {
    case 'kick': kick(a, e.power); break;
    case 'touch': if (!e.soft) kick(a, 6); break;
    case 'bounce': kick(a, 2); break;
    case 'whistle': whistle(a, e.kind); break;
    case 'post': post(a); filteredNoise(a, 'bandpass', 380, 0.8, 0.35, 0.15, 1.2); break;
    case 'net': filteredNoise(a, 'bandpass', 1500, 0.7, 0.35, 0.01, 0.35, 0, 500); break;
    case 'slide': filteredNoise(a, 'lowpass', 900, 0.5, 0.25, 0.02, 0.3); break;
    case 'tackle': kick(a, e.won ? 9 : 4); break;
    case 'save': filteredNoise(a, 'bandpass', 420, 0.7, 0.32, 0.12, 1.3); kick(a, 8); break;
    case 'miss': filteredNoise(a, 'bandpass', 330, 1.0, 0.3, 0.18, 1.2); break;
    case 'goal':
      filteredNoise(a, 'bandpass', 420, 0.6, 0.65, 0.25, 3.6, 0, 900);
      filteredNoise(a, 'highpass', 2500, 0.5, 0.12, 0.3, 3.0);
      chant(a);
      break;
    case 'ui': {
      const o = a.ctx.createOscillator();
      const g = a.ctx.createGain();
      o.frequency.value = 880;
      const t = env(a, g, 0.15, 0.005, 0.12);
      o.connect(g).connect(a.master);
      o.start(t);
      o.stop(t + 0.2);
      break;
    }
    default: break;
  }
}
