// Som do jogo, todo sintetizado (sem arquivos, sem direitos de terceiros):
// trilha ORIGINAL de baião em camadas (zabumba + triângulo sempre; baixo e sanfona entram com o embalo) e efeitos.
type Mode = 'all' | 'sfx' | 'mute';
let ctx: AudioContext | null = null, master: GainNode, musicBus: GainNode, sfxBus: GainNode, musicLP: BiquadFilterNode, noise: AudioBuffer;
let mode: Mode = 'all';
try { const m = localStorage.getItem('so_audio3d'); if (m === 'sfx' || m === 'mute' || m === 'all') mode = m; } catch { /* ok */ }

function init(): AudioContext | null {
  if (ctx) return ctx;
  try {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = 0.9; master.connect(ctx.destination);
    musicLP = ctx.createBiquadFilter(); musicLP.type = 'lowpass'; musicLP.frequency.value = 18000; musicLP.connect(master);
    musicBus = ctx.createGain(); musicBus.connect(musicLP); sfxBus = ctx.createGain(); sfxBus.connect(master);
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    apply();
    return ctx;
  } catch { return null; }
}
function apply() { if (!ctx) return; musicBus.gain.value = mode === 'all' ? 0.75 : 0; sfxBus.gain.value = mode === 'mute' ? 0 : 0.45; }
const mtof = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

function env(g: GainNode, t: number, a: number, peak: number, d: number, sustain = 0.0001) {
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(Math.max(0.0001, sustain), t + a + d);
}
function osc(type: OscillatorType, f: number, t: number, dur: number, peak: number, bus: AudioNode, opts: { slide?: number; a?: number; detune?: number; filter?: number } = {}) {
  if (!ctx) return;
  const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (opts.detune) o.detune.value = opts.detune;
  if (opts.slide) o.frequency.exponentialRampToValueAtTime(opts.slide, t + dur);
  env(g, t, opts.a ?? 0.005, peak, dur);
  let out: AudioNode = g;
  if (opts.filter) { const f2 = ctx.createBiquadFilter(); f2.type = 'lowpass'; f2.frequency.value = opts.filter; g.connect(f2); out = f2; }
  o.connect(g); out.connect(bus); o.start(t); o.stop(t + dur + 0.05);
}
function burst(t: number, dur: number, peak: number, bus: AudioNode, type: BiquadFilterType, freq: number, q = 1, sweepTo?: number) {
  if (!ctx) return;
  const s = ctx.createBufferSource(); s.buffer = noise; const f = ctx.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
  if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t + dur);
  const g = ctx.createGain(); env(g, t, 0.003, peak, dur); s.connect(f); f.connect(g); g.connect(bus); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05);
}

// ---------- Trilha: baião original em sol mixolídio ----------
const CHORDS = [[55, 59, 62], [55, 59, 62], [48, 52, 55], [55, 59, 62], [50, 54, 57], [48, 52, 55], [53, 57, 60], [55, 59, 62]]; // G G C G D C F G
const ROOT = [43, 43, 48, 43, 50, 48, 41, 43];
const MEL: [number, number, number][][] = [
  [[0, 74, 2], [2, 71, 2], [4, 74, 2], [6, 76, 2], [8, 74, 4], [12, 71, 4]],
  [[0, 67, 2], [2, 69, 2], [4, 71, 4], [8, 69, 2], [10, 67, 2], [12, 64, 4]],
  [[0, 72, 2], [2, 76, 2], [4, 79, 4], [8, 77, 2], [10, 76, 2], [12, 72, 4]],
  [[0, 74, 4], [4, 71, 2], [6, 69, 2], [8, 67, 8]],
  [[0, 69, 2], [2, 71, 2], [4, 72, 2], [6, 74, 2], [8, 78, 4], [12, 76, 4]],
  [[0, 76, 2], [2, 74, 2], [4, 72, 4], [8, 76, 2], [10, 74, 2], [12, 72, 4]],
  [[0, 77, 2], [2, 74, 2], [4, 72, 2], [6, 69, 2], [8, 72, 4], [12, 74, 4]],
  [[0, 71, 4], [4, 74, 4], [8, 67, 8]],
];
let playing = false, timer = 0, step = 0, nextT = 0, bpm = 112, energy = 0, loops = 0;
function sanfona(m: number, t: number, dur: number, peak: number) {
  if (!ctx) return;
  [-8, 8].forEach((dt) => osc('sawtooth', mtof(m), t, dur, peak, musicBus, { a: 0.02, detune: dt, filter: 2300 }));
  osc('square', mtof(m - 12), t, dur, peak * 0.35, musicBus, { a: 0.02, filter: 1400 });
}
function schedule(st: number, t: number) {
  const s16 = 60 / bpm / 4; const bar = Math.floor(st / 16) % 8; const s = st % 16;
  // zabumba (baião: 1, a-do-1, 2) e bacalhau
  if ([0, 3, 4, 8, 11, 12].includes(s)) osc('sine', s % 4 === 0 ? 96 : 84, t, 0.2, s % 8 === 0 ? 0.9 : 0.6, musicBus, { slide: 44 });
  if (s === 6 || s === 14) burst(t, 0.06, 0.25, musicBus, 'highpass', 2500, 1);
  // triângulo: aberto nos contratempos
  const open = s % 4 === 2;
  [2800, 4150, 5600].forEach((f, i) => osc('sine', f, t, open ? 0.22 : 0.05, (open ? 0.05 : 0.025) / (i + 1), musicBus));
  // baixo e acordes de sanfona com o embalo
  if (energy > 0.15 && [0, 3, 8, 11].includes(s)) osc('triangle', mtof(ROOT[bar] + (s === 11 ? 7 : 0)), t, s16 * 2.5, 0.5, musicBus, { filter: 900 });
  if (energy > 0.3 && (s === 2 || s === 6 || s === 10 || s === 14)) CHORDS[bar].forEach((n) => sanfona(n + 12, t, s16 * 1.4, 0.05));
  // melodia: entra no embalo alto, e descansa uma volta sim, outra não
  if (energy > 0.55 && loops % 2 === 0) MEL[bar].forEach(([at, m, len]) => { if (at === s) sanfona(m, t, s16 * len * 0.92, 0.075); });
}
function tick() {
  if (!ctx || !playing) return;
  const s16 = 60 / bpm / 4;
  while (nextT < ctx.currentTime + 0.12) { schedule(step, nextT); nextT += s16; step++; if (step % 128 === 0) loops++; }
  timer = window.setTimeout(tick, 25);
}

export const audio = {
  get mode() { return mode; },
  cycleMode(): Mode { mode = mode === 'all' ? 'sfx' : mode === 'sfx' ? 'mute' : 'all'; try { localStorage.setItem('so_audio3d', mode); } catch { /* ok */ } apply(); return mode; },
  unlock() { const c = init(); if (c && c.state === 'suspended') void c.resume(); },
  startMusic() { const c = init(); if (!c || playing) return; playing = true; step = 0; loops = 0; nextT = c.currentTime + 0.05; tick(); },
  stopMusic() { playing = false; window.clearTimeout(timer); },
  /** 0..1: quanto mais embalo, mais instrumentos entram */
  setEnergy(e: number) { energy = e; bpm = 108 + Math.round(e * 14); },
  /** abafa a trilha (câmera lenta, faixa) */
  muffle(on: boolean) { if (!ctx) return; musicLP.frequency.setTargetAtTime(on ? 700 : 18000, ctx.currentTime, 0.08); },
  shoe(streak: number, gold = false) { const c = init(); if (!c) return; const t = c.currentTime; const sc = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24]; const f = mtof(79 + sc[Math.min(streak % 11, 10)]); osc('triangle', f, t, 0.14, 0.32, sfxBus); osc('sine', f * 2, t + 0.03, 0.12, 0.12, sfxBus); if (gold) [0, 4, 7, 12].forEach((d, i) => osc('triangle', mtof(84 + d), t + i * 0.06, 0.16, 0.25, sfxBus)); },
  jump() { const c = init(); if (!c) return; burst(c.currentTime, 0.26, 0.12, sfxBus, 'bandpass', 500, 1.2, 2400); },
  land() { const c = init(); if (!c) return; osc('sine', 110, c.currentTime, 0.14, 0.5, sfxBus, { slide: 50 }); burst(c.currentTime, 0.1, 0.18, sfxBus, 'lowpass', 600); },
  hit(heavy: boolean) { const c = init(); if (!c) return; const t = c.currentTime; osc('sine', heavy ? 90 : 140, t, 0.3, 0.5, sfxBus, { slide: 40 }); burst(t, heavy ? 0.3 : 0.15, heavy ? 0.18 : 0.1, sfxBus, 'lowpass', heavy ? 900 : 1600); },
  whip() { const c = init(); if (!c) return; burst(c.currentTime, 0.05, 0.2, sfxBus, 'highpass', 3000, 0.8); },
  moo() { const c = init(); if (!c) return; const t = c.currentTime; osc('sawtooth', 150, t, 0.9, 0.35, sfxBus, { slide: 96, a: 0.08, filter: 650 }); osc('sawtooth', 152, t, 0.9, 0.25, sfxBus, { slide: 98, a: 0.08, filter: 500 }); },
  cheer() { const c = init(); if (!c) return; const t = c.currentTime; burst(t, 1.2, 0.05, sfxBus, 'bandpass', 1400, 0.6); for (let i = 0; i < 12; i++) burst(t + Math.random() * 1.0, 0.03, 0.04, sfxBus, 'highpass', 1800); },
  perfect() { const c = init(); if (!c) return; [0, 4, 7, 12, 16].forEach((d, i) => osc('triangle', mtof(72 + d), c.currentTime + i * 0.07, 0.25, 0.3, sfxBus)); },
  count(go: boolean) { const c = init(); if (!c) return; osc('square', go ? 988 : 659, c.currentTime, go ? 0.35 : 0.14, 0.18, sfxBus, { filter: 3000 }); },
  miss() { const c = init(); if (!c) return; osc('sawtooth', 220, c.currentTime, 0.4, 0.25, sfxBus, { slide: 90, filter: 1200 }); },
  hoof() { const c = init(); if (!c || mode === 'mute') return; const t = c.currentTime; [0, 0.07, 0.14].forEach((d, i) => osc('sine', 120 - i * 10, t + d, 0.05, 0.22, sfxBus, { slide: 60 })); },
  tick() { const c = init(); if (!c) return; osc('sine', 1500, c.currentTime, 0.04, 0.12, sfxBus); },
};
