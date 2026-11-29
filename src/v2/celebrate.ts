// Momentos de vitória: confete em SVG (leve, sem imagem) + um som curto e agradável.
// Respeita as preferências do app: "sounds" (som) e "reduceMotion" (animação).
const COLORS = ['#2563EB', '#F97316', '#FBBF24', '#0F766E', '#7C3AED', '#F43F5E'];

function prefs(): { sounds: boolean; motion: boolean } {
  try {
    const p = JSON.parse(localStorage.getItem('so_v2_local') || '{}').prefs || {};
    return { sounds: p.sounds !== false, motion: p.reduceMotion !== true };
  } catch { return { sounds: true, motion: true }; }
}

let actx: AudioContext | null = null;
function chime(notes: number[]) {
  try {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    const ctx = actx || (actx = new AC());
    if (ctx.state === 'suspended') void ctx.resume();
    const t0 = ctx.currentTime;
    notes.forEach((f, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sine';
      o.frequency.value = f;
      const t = t0 + i * 0.09;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.16, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
      o.connect(g);
      g.connect(ctx.destination);
      o.start(t);
      o.stop(t + 0.5);
    });
  } catch { /* sem som, tudo bem */ }
}

function confetti(n: number) {
  try {
    const NS = 'http://www.w3.org/2000/svg';
    const w = window.innerWidth;
    const h = window.innerHeight;
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('width', String(w));
    svg.setAttribute('height', String(h));
    svg.setAttribute('aria-hidden', 'true');
    svg.style.cssText = 'position:fixed;left:0;top:0;z-index:90;pointer-events:none';
    const ox = w / 2;
    const oy = h * 0.42;
    for (let i = 0; i < n; i++) {
      const el = document.createElementNS(NS, i % 3 === 0 ? 'circle' : 'rect');
      if (i % 3 === 0) { el.setAttribute('r', '4'); } else {
        el.setAttribute('x', '-4'); el.setAttribute('y', '-6'); el.setAttribute('width', '8'); el.setAttribute('height', '12'); el.setAttribute('rx', '2');
      }
      el.setAttribute('fill', COLORS[i % COLORS.length]);
      const ang = Math.random() * Math.PI * 2;
      const sp = 80 + Math.random() * (n > 20 ? 220 : 120);
      const dx = Math.cos(ang) * sp;
      const dy = Math.sin(ang) * sp - 80;
      const rot = (Math.random() - 0.5) * 900;
      el.animate([
        { transform: `translate(${ox}px, ${oy}px) rotate(0deg)`, opacity: 1 },
        { transform: `translate(${ox + dx}px, ${oy + dy}px) rotate(${rot / 2}deg)`, opacity: 1, offset: 0.45 },
        { transform: `translate(${ox + dx * 1.15}px, ${oy + dy + 260}px) rotate(${rot}deg)`, opacity: 0 },
      ], { duration: 1100 + Math.random() * 500, easing: 'cubic-bezier(.2,.7,.4,1)', fill: 'forwards' });
      svg.appendChild(el);
    }
    document.body.appendChild(svg);
    window.setTimeout(() => svg.remove(), 1900);
  } catch { /* sem confete, tudo bem */ }
}

/** 'small' = voto, post. 'big' = entrar na cidade, anúncio publicado, app instalado. Use com moderação. */
export function celebrate(kind: 'small' | 'big' = 'big') {
  const p = prefs();
  if (p.sounds) chime(kind === 'big' ? [523.25, 659.25, 783.99, 1046.5] : [659.25, 880]);
  if (p.motion) confetti(kind === 'big' ? 40 : 14);
}
