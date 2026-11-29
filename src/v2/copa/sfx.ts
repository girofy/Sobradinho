// Sons do jogo, sintetizados na hora (sem arquivo): batida de baião, acertos que sobem de tom, erro grave.
let ctx: AudioContext | null = null;
let muted = false;
try { muted = localStorage.getItem('so_mute') === '1' || JSON.parse(localStorage.getItem('so_v2_local') || '{}').prefs?.sounds === false; } catch { /* ok */ }
let timer = 0, step = 0, bpm = 100;

function ac(): AudioContext | null {
  try {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    return ctx || (ctx = new AC());
  } catch { return null; }
}
function tone(f: number, dur: number, type: OscillatorType = 'sine', gain = 0.14, delay = 0, slideTo?: number) {
  const c = ac(); if (!c || muted) return;
  const t0 = c.currentTime + delay;
  const o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t0);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(gain, t0 + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g); g.connect(c.destination); o.start(t0); o.stop(t0 + dur + 0.03);
}
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];

export const sfx = {
  get muted() { return muted; },
  setMuted(m: boolean) { muted = m; try { localStorage.setItem('so_mute', m ? '1' : '0'); } catch { /* ok */ } if (m) sfx.stopBeat(); },
  unlock() { const c = ac(); if (c && c.state === 'suspended') void c.resume(); },
  hit(combo: number, perfect: boolean) {
    const f = 330 * Math.pow(2, SCALE[Math.min(combo, SCALE.length - 1)] / 12);
    tone(f, perfect ? 0.22 : 0.16, 'triangle', perfect ? 0.2 : 0.14);
    if (perfect) tone(f * 2, 0.16, 'sine', 0.08, 0.04);
    tone(140, 0.12, 'sine', 0.2, 0, 60);
  },
  hoof() { tone(95, 0.06, 'sine', 0.09, 0, 55); },
  crash() { tone(90, 0.4, 'sawtooth', 0.16, 0, 38); tone(58, 0.45, 'sine', 0.22); },
  whip() { tone(2000, 0.09, 'square', 0.05, 0, 380); },
  gold() { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.22, 'triangle', 0.16, i * 0.07)); },
  miss() { tone(170, 0.32, 'sawtooth', 0.11, 0, 70); },
  over() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.3, 'triangle', 0.14, i * 0.14)); },
  setBpm(b: number) { bpm = b; },
  startBeat(b: number) {
    sfx.stopBeat(); bpm = b; step = 0;
    const tick = () => {
      if (!muted) {
        const s = step % 8;
        if ([0, 3, 4].includes(s)) tone(s === 0 ? 78 : 92, 0.16, 'sine', 0.2, 0, 48);        // zabumba
        if ([1, 2, 4, 5, 7].includes(s)) tone(2400, 0.04, 'square', 0.018);                    // triângulo
        if (s === 6) tone(1700, 0.05, 'square', 0.015);
      }
      step++; timer = window.setTimeout(tick, (60 / bpm / 2) * 1000);
    };
    tick();
  },
  stopBeat() { window.clearTimeout(timer); timer = 0; },
};
