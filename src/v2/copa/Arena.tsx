import React, { useEffect, useRef, useState } from 'react';
import { Heart, Volume2, VolumeX } from 'lucide-react';
import { haptic } from '../ui';
import { sfx } from './sfx';

export interface RunResult { score: number; perfects: number; hits: number; level: number; combo: number; summary?: string; shot?: string | null; grade?: string }
type Kind = 'normal' | 'fast' | 'zig' | 'gold';
const LIVES = 3;
const kindFor = (lv: number): Kind => (lv % 5 === 0 ? 'gold' : lv >= 4 && lv % 3 === 1 ? 'zig' : lv >= 3 && lv % 2 === 1 ? 'fast' : 'normal');
const KIND: Record<Kind, { label: string; speed: number; filter: string }> = {
  normal: { label: '', speed: 1, filter: 'none' },
  fast: { label: 'BOI RÁPIDO!', speed: 1.3, filter: 'hue-rotate(-38deg) saturate(1.9)' },
  zig: { label: 'BOI LOUCO!', speed: 1, filter: 'hue-rotate(150deg) saturate(1.5)' },
  gold: { label: 'BOI DOURADO! pontos x3', speed: 1.55, filter: 'sepia(1) saturate(5) hue-rotate(-8deg) brightness(1.25)' },
};

/** Boi de perfil em SVG (olha pra esquerda). As pernas balançam via CSS. */
const Bull: React.FC = () => (
  <svg viewBox="0 0 124 84" width="156" height="106" aria-hidden="true">
    <ellipse cx="66" cy="80" rx="42" ry="4" fill="rgba(0,0,0,.28)" />
    <path d="M104 34 Q118 40 112 60" fill="none" stroke="#3E2618" strokeWidth="4" strokeLinecap="round" />
    <circle cx="112" cy="62" r="5" fill="#2A1910" />
    {[40, 51, 80, 91].map((x, i) => <rect key={x} className={`leg ${i % 2 ? 'b' : 'a'}`} x={x} y="54" width="8" height="24" rx="3.5" fill="#3E2618" />)}
    <ellipse cx="66" cy="42" rx="40" ry="23" fill="#6B4630" />
    <circle cx="82" cy="26" r="15" fill="#6B4630" />
    <ellipse cx="60" cy="52" rx="26" ry="10" fill="#7A5238" opacity=".7" />
    <ellipse cx="28" cy="44" rx="19" ry="15" fill="#7A5238" />
    <ellipse cx="13" cy="51" rx="10" ry="8.5" fill="#E2B79B" />
    <circle cx="9" cy="50" r="1.8" fill="#6B3F2A" /><circle cx="16" cy="51" r="1.8" fill="#6B3F2A" />
    <path d="M32 34 Q22 12 6 17" fill="none" stroke="#F5E6C8" strokeWidth="5.5" strokeLinecap="round" />
    <path d="M39 33 Q43 12 31 4" fill="none" stroke="#F5E6C8" strokeWidth="5.5" strokeLinecap="round" />
    <ellipse cx="42" cy="38" rx="6" ry="4" fill="#5A3A28" transform="rotate(-30 42 38)" />
    <circle cx="26" cy="40" r="3.6" fill="#fff" /><circle cx="25" cy="40.5" r="1.8" fill="#111" />
  </svg>
);

const CSS = `
@keyframes legA{0%,100%{transform:rotate(-26deg)}50%{transform:rotate(26deg)}}
@keyframes legB{0%,100%{transform:rotate(26deg)}50%{transform:rotate(-26deg)}}
@keyframes ground{from{background-position:0 0}to{background-position:-160px 0}}
@keyframes hills{from{background-position:0 0}to{background-position:-300px 0}}
@keyframes lasso{0%{transform:translate(-50%,-50%) scale(.3);opacity:1}100%{transform:translate(-50%,-50%) scale(1.6);opacity:0}}
@keyframes zonePulse{0%,100%{opacity:.6}50%{opacity:1}}
@keyframes flashUp{0%{transform:translate(-50%,10px) scale(.6);opacity:0}20%{transform:translate(-50%,0) scale(1.15);opacity:1}100%{transform:translate(-50%,-30px) scale(1);opacity:0}}
@keyframes banner{0%{transform:translate(-50%,-8px) scale(.8);opacity:0}15%{transform:translate(-50%,0) scale(1);opacity:1}85%{opacity:1}100%{opacity:0}}
@keyframes riderHop{0%,100%{transform:translateY(0)}40%{transform:translateY(-14px) rotate(-8deg)}}
.bull[data-run="1"] .leg.a{animation:legA .26s linear infinite}
.bull[data-run="1"] .leg.b{animation:legB .26s linear infinite}
.bull .leg{transform-origin:50% 0}
@media (prefers-reduced-motion: reduce){.bull .leg{animation:none!important}}
`;

const COLORS = ['#FBBF24', '#F97316', '#FFFFFF', '#F43F5E', '#34D399', '#60A5FA'];

export const Arena: React.FC<{ onDone: (r: RunResult) => void }> = ({ onDone }) => {
  const wrap = useRef<HTMLDivElement>(null);
  const bullEl = useRef<HTMLDivElement>(null);
  const bullBox = useRef<HTMLDivElement>(null);
  const flashEl = useRef<HTMLDivElement>(null);
  const rider = useRef<HTMLDivElement>(null);
  const tapFn = useRef<() => void>(() => {});
  const [hud, setHud] = useState({ score: 0, lives: LIVES, level: 1, combo: 0, mult: 1 });
  const [flash, setFlash] = useState<{ k: number; text: string; tone: string } | null>(null);
  const [banner, setBanner] = useState<{ k: number; text: string } | null>(null);
  const [ring, setRing] = useState<{ k: number; x: number } | null>(null);
  const [ready, setReady] = useState(true);
  const [kind, setKind] = useState<Kind>('normal');
  const [zone, setZone] = useState({ x: 0, h: 50 });
  const [mute, setMute] = useState(sfx.muted);

  useEffect(() => {
    const el = wrap.current!, bull = bullEl.current!, box = bullBox.current!;
    const W = el.clientWidth, zx = W / 2;
    let raf = 0, last = 0, x = W + 90, lv = 1, k: Kind = 'normal', state: 'ready' | 'run' | 'fb' | 'end' = 'ready';
    let score = 0, lives = LIVES, combo = 0, bestCombo = 0, perfects = 0, hits = 0, tilt = 0, T = 0, dustT = 0;
    const timers: number[] = [];
    const later = (fn: () => void, ms: number) => { timers.push(window.setTimeout(fn, ms)); };

    const base = () => W * 0.8 * Math.min(2.3, 1 + 0.04 * (lv - 1)) * KIND[k].speed;
    const speed = () => base() * (k === 'zig' ? 1 + 0.3 * Math.sin(T * 3.4) : 1);
    const pw = () => Math.max(34, 58 - 2 * (lv - 1));       // janela do PERFEITO em ms
    const mult = () => Math.min(5, 1 + Math.floor(combo / 3));
    const bpm = () => Math.min(142, 96 + 4 * lv);

    const burst = (px: number, py: number, n: number, spread = 130) => {
      for (let i = 0; i < n; i++) {
        const p = document.createElement('i');
        const s = 5 + Math.random() * 7;
        p.style.cssText = `position:absolute;left:${px}px;top:${py}px;width:${s}px;height:${s}px;background:${COLORS[i % COLORS.length]};border-radius:${Math.random() > 0.5 ? '50%' : '2px'};pointer-events:none;z-index:5`;
        el.appendChild(p);
        const a = Math.random() * Math.PI * 2, d = 40 + Math.random() * spread;
        p.animate([{ transform: 'translate(0,0) rotate(0) scale(1)', opacity: 1 }, { transform: `translate(${Math.cos(a) * d}px,${Math.sin(a) * d - 40}px) rotate(${Math.random() * 540}deg) scale(0)`, opacity: 0 }], { duration: 520 + Math.random() * 300, easing: 'cubic-bezier(.2,.7,.3,1)' }).onfinish = () => p.remove();
      }
    };
    const dust = () => {
      const p = document.createElement('i');
      const s = 8 + Math.random() * 10;
      p.style.cssText = `position:absolute;left:${x + 20}px;top:${262 + Math.random() * 10}px;width:${s}px;height:${s}px;background:rgba(235,200,150,.55);border-radius:50%;pointer-events:none`;
      el.appendChild(p);
      p.animate([{ transform: 'translate(0,0) scale(1)', opacity: 0.8 }, { transform: `translate(${50 + Math.random() * 40}px,${-10 - Math.random() * 20}px) scale(2.2)`, opacity: 0 }], { duration: 480 }).onfinish = () => p.remove();
    };
    const shake = (amp: number) => el.animate([{ transform: 'translate(0,0)' }, { transform: `translate(${-amp}px,${amp / 2}px)` }, { transform: `translate(${amp}px,${-amp / 2}px)` }, { transform: `translate(${-amp / 2}px,0)` }, { transform: 'translate(0,0)' }], { duration: 240 });
    const whiteFlash = (o: number) => flashEl.current?.animate([{ opacity: o }, { opacity: 0 }], { duration: 260 });

    const draw = () => {
      const bob = state === 'run' ? Math.sin(T * 22) * 3 : 0;
      box.style.transform = `translate3d(${x - 78}px, ${bob}px, 0) rotate(${tilt}deg)`;
    };
    const sync = () => setHud({ score, lives, level: lv, combo, mult: mult() });

    const startRound = () => {
      k = kindFor(lv); setKind(k);
      const z = (base() * (pw() * 3.2)) / 1000;           // faixa = janela do "quase"
      setZone({ x: zx, h: Math.max(26, Math.min(96, z)) });
      box.style.transition = 'none'; tilt = 0; x = W + 90; T = 0; draw();
      bull.style.filter = KIND[k].filter;
      state = 'run'; box.dataset.run = '1'; last = 0;
      if (KIND[k].label) setBanner({ k: Date.now(), text: KIND[k].label });
      sfx.setBpm(bpm());
    };

    const judge = (passed: boolean) => {
      const dms = passed ? 9999 : (Math.abs(x - zx) / Math.max(1, speed())) * 1000;
      const P = pw();
      let pts = 0, text = 'ERROU!', tone = '#F43F5E', tier: 'perfect' | 'good' | 'ok' | 'miss' = 'miss';
      if (passed) text = 'PASSOU!';
      else if (dms <= P) { tier = 'perfect'; combo++; perfects++; hits++; pts = 100; text = 'PERFEITO!'; tone = '#F59E0B'; }
      else if (dms <= P * 2) { tier = 'good'; combo++; hits++; pts = 60; text = 'BOA!'; tone = '#10B981'; }
      else if (dms <= P * 3.2) { tier = 'ok'; pts = 30; text = 'QUASE!'; tone = '#3B82F6'; }
      if (tier === 'miss') { combo = 0; lives--; }
      bestCombo = Math.max(bestCombo, combo);
      pts = pts * mult() * (k === 'gold' && pts > 0 ? 3 : 1);
      score += pts;
      state = 'fb';
      const hit = tier === 'perfect' || tier === 'good';
      tilt = hit ? -78 : 0;
      box.style.transition = hit ? 'transform .35s cubic-bezier(.2,.8,.2,1)' : 'none';
      box.dataset.run = '0';
      sync();
      setFlash({ k: Date.now(), text: pts > 0 ? `${text} +${pts}` : text, tone });
      if (!passed) setRing({ k: Date.now(), x });
      rider.current?.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(-16px) rotate(-10deg)' }, { transform: 'translateY(0)' }], { duration: 300 });
      if (tier === 'perfect') { burst(x, 230, 22); shake(7); whiteFlash(0.35); sfx.hit(combo, true); haptic('success'); if (k === 'gold') { sfx.gold(); burst(x, 230, 26, 190); } }
      else if (tier === 'good') { burst(x, 230, 10, 90); shake(3); sfx.hit(combo, false); haptic('pop'); }
      else if (tier === 'ok') { sfx.hit(0, false); haptic('tap'); }
      else { sfx.miss(); shake(10); whiteFlash(0.0); haptic('tap'); el.animate([{ boxShadow: 'inset 0 0 0 0 rgba(244,63,94,0)' }, { boxShadow: 'inset 0 0 0 10px rgba(244,63,94,.7)' }, { boxShadow: 'inset 0 0 0 0 rgba(244,63,94,0)' }], { duration: 380 }); }
      later(() => {
        if (lives <= 0) { state = 'end'; sfx.stopBeat(); sfx.over(); later(() => onDone({ score, perfects, hits, level: lv, combo: bestCombo }), 650); return; }
        lv++; sync(); startRound();
      }, hit ? 780 : 640);
    };

    const loop = (t: number) => {
      raf = requestAnimationFrame(loop);
      if (state !== 'run') { last = t; return; }
      const dt = Math.min(0.05, last ? (t - last) / 1000 : 0.016);
      last = t; T += dt; dustT += dt;
      x -= speed() * dt;
      if (dustT > 0.07) { dustT = 0; dust(); }
      draw();
      if (x < -90) judge(true);
    };
    tapFn.current = () => { if (state === 'run') judge(false); };
    setZone({ x: zx, h: 50 });
    draw();
    raf = requestAnimationFrame(loop);
    later(() => { setReady(false); startRound(); sfx.startBeat(bpm()); }, 1500);
    return () => { cancelAnimationFrame(raf); timers.forEach(clearTimeout); sfx.stopBeat(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div>
      <style>{CSS}</style>
      <div className="flex items-center justify-between px-1 mb-2 gap-2">
        <div>
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-zinc-500">Nível {hud.level}</p>
          <div className="flex gap-1 mt-0.5" aria-label={`${hud.lives} vidas`}>{Array.from({ length: LIVES }).map((_, i) => <Heart key={i} className={`w-6 h-6 ${i < hud.lives ? 'fill-rose-500 text-rose-500' : 'text-zinc-300'}`} />)}</div>
        </div>
        <div className="text-center min-h-[40px]">{hud.combo >= 2 && <p key={hud.combo} className="text-[18px] leading-none font-extrabold text-orange-600 animate-pop">🔥 combo {hud.combo}<br /><span className="text-[13px] text-zinc-500">pontos x{hud.mult}</span></p>}</div>
        <div className="text-right">
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-zinc-500">Pontos</p>
          <p key={hud.score} className="text-[28px] leading-none font-extrabold tabular-nums text-zinc-950 animate-pop">{hud.score}</p>
        </div>
        <button onClick={() => { const m = !mute; sfx.setMuted(m); setMute(m); if (!m) sfx.unlock(); }} aria-label={mute ? 'Ligar som' : 'Desligar som'} className="w-10 h-10 rounded-full bg-zinc-100 flex items-center justify-center text-zinc-700 shrink-0">{mute ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}</button>
      </div>
      <div ref={wrap} onPointerDown={() => tapFn.current()} role="button" aria-label="Toque quando o boi passar na faixa" tabIndex={0}
        onKeyDown={(e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); tapFn.current(); } }}
        className="relative w-full h-[400px] rounded-[26px] overflow-hidden select-none touch-manipulation ring-1 ring-zinc-200 shadow-xl shadow-zinc-300/60"
        style={{ background: 'linear-gradient(180deg,#38BDF8 0%,#7DD3FC 30%,#FDBA74 62%,#FDE68A 100%)' }}>
        <div className="absolute rounded-full" style={{ right: 36, top: 140, width: 74, height: 74, background: '#FFF7D6', boxShadow: '0 0 60px 20px rgba(255,247,214,.7)' }} />
        <div className="absolute left-0 right-0" style={{ top: 168, height: 90, backgroundImage: "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='300' height='90' viewBox='0 0 300 90'><path d='M0 90 L0 60 Q40 20 80 54 Q120 84 160 40 Q200 6 240 50 Q270 70 300 56 L300 90Z' fill='%23B45309' fill-opacity='.45'/></svg>\")", backgroundRepeat: 'repeat-x', animation: 'hills 14s linear infinite' }} />
        <div className="absolute left-0 right-0 bottom-0" style={{ top: 250, background: '#C98A4B' }} />
        <div className="absolute left-0 right-0" style={{ top: 250, height: 8, background: 'rgba(0,0,0,.14)' }} />
        <div className="absolute left-0 right-0" style={{ top: 330, height: 5, backgroundImage: 'repeating-linear-gradient(90deg,rgba(255,255,255,.4) 0 40px,transparent 40px 80px)', animation: 'ground .9s linear infinite' }} />
        <div className="absolute left-0 right-0" style={{ top: 372, height: 5, backgroundImage: 'repeating-linear-gradient(90deg,rgba(255,255,255,.3) 0 28px,transparent 28px 80px)', animation: 'ground .6s linear infinite' }} />

        <div className="absolute pointer-events-none" style={{ left: zone.x - zone.h, width: zone.h * 2, top: 92, bottom: 0, background: 'rgba(255,255,255,.28)', borderLeft: '3px dashed #fff', borderRight: '3px dashed #fff', animation: 'zonePulse .9s ease-in-out infinite' }}>
          <span className="absolute -top-8 left-1/2 -translate-x-1/2 px-3 h-7 rounded-full bg-zinc-950 text-white text-[13px] font-extrabold flex items-center whitespace-nowrap">PUXA AQUI!</span>
          <span className="absolute left-1/2 -translate-x-1/2 w-[3px] bg-white" style={{ top: 0, bottom: 0, opacity: 0.8 }} />
          <div ref={rider} className="absolute left-1/2 -translate-x-1/2 text-[34px] leading-none" style={{ top: -2 }} aria-hidden="true">🤠</div>
        </div>

        <div ref={bullBox} className="bull absolute left-0" data-run="0" style={{ top: 168, width: 156, height: 106, willChange: 'transform' }}><div ref={bullEl}><Bull /></div></div>
        {ring && <span key={ring.k} className="absolute rounded-full pointer-events-none" style={{ left: ring.x, top: 232, width: 150, height: 150, border: '6px solid #fff', animation: 'lasso .45s ease-out forwards' }} />}
        {flash && <p key={flash.k} className="absolute left-1/2 text-[30px] font-extrabold tracking-tight pointer-events-none whitespace-nowrap" style={{ top: 100, color: flash.tone, WebkitTextStroke: '1.5px #fff', paintOrder: 'stroke fill', textShadow: '0 3px 12px rgba(0,0,0,.25)', animation: 'flashUp .85s ease-out forwards' }}>{flash.text}</p>}
        {banner && kind !== 'normal' && <p key={banner.k} className="absolute left-1/2 top-4 px-4 py-1.5 rounded-full text-[15px] font-extrabold text-white pointer-events-none whitespace-nowrap" style={{ background: kind === 'gold' ? '#D97706' : kind === 'fast' ? '#DC2626' : '#7C3AED', animation: 'banner 1.4s ease-out forwards' }}>{banner.text}</p>}
        <div ref={flashEl} className="absolute inset-0 bg-white pointer-events-none opacity-0" />
        {ready && <div className="absolute inset-0 bg-white/85 flex flex-col items-center justify-center text-center px-8"><p className="text-[34px] font-extrabold leading-tight text-zinc-950">Prepara…</p><p className="text-[16px] font-semibold text-zinc-600 mt-1">Toque quando o boi passar na faixa.<br />3 vidas. O boi acelera a cada rodada.</p></div>}
      </div>
    </div>
  );
};
