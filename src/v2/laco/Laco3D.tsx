import React, { useEffect, useRef, useState } from 'react';
import { Music, Volume2, VolumeX, X } from 'lucide-react';
import { haptic } from '../ui';
import { audio } from '../barragem/audio';
import { loadModels } from './models';
import { createLaco, type BannerKind, type LacoEnd, type LacoGame, type LacoHud, type PullState } from './engine';
import { TIER_NAME } from './daily';

export type { LacoEnd };
const HUD0: LacoHud = { lacos: 0, ropes: 5, streak: 0, level: 1, perfects: 0, guide: true, near: false, taught: false, bx: 60, by: 45, bvis: false, golden: false, bullIdx: 0, bullTotal: 5, bullName: '', bullTier: 1, segLeft: 1, score: 0, assist: false };
const K_TAUGHT = 'so_laco_taught';
const BANNER: Record<BannerKind, { bg: string; fg: string; size: number }> = {
  perfect: { bg: '#2563EB', fg: '#fff', size: 44 }, catch: { bg: '#16A34A', fg: '#fff', size: 42 }, miss: { bg: '#E11D48', fg: '#fff', size: 38 },
  info: { bg: '#fff', fg: '#0B1F4D', size: 26 }, level: { bg: '#0B1F4D', fg: '#fff', size: 36 },
};
const Coil: React.FC<{ on: boolean }> = ({ on }) => (
  <svg viewBox="0 0 28 28" width="22" height="22" aria-hidden="true"><circle cx="14" cy="14" r="10" fill="none" stroke={on ? '#F5D78E' : 'rgba(255,255,255,.3)'} strokeWidth="3.2" /><circle cx="14" cy="14" r="5.5" fill="none" stroke={on ? '#E9C46A' : 'rgba(255,255,255,.25)'} strokeWidth="2.6" /><path d="M24 14 Q28 6 25 2" fill="none" stroke={on ? '#F5D78E' : 'rgba(255,255,255,.3)'} strokeWidth="2.6" strokeLinecap="round" /></svg>
);
const CSS = `
@keyframes bIn{0%{transform:translate(-50%,0) scale(.4) rotate(-6deg);opacity:0}18%{transform:translate(-50%,0) scale(1.12) rotate(2deg);opacity:1}30%{transform:translate(-50%,0) scale(1) rotate(0)}80%{opacity:1}100%{transform:translate(-50%,-26px) scale(1);opacity:0}}
@keyframes tIn{0%{transform:translateY(30px);opacity:0}100%{transform:translateY(0);opacity:1}}
@keyframes handDrag{0%{transform:translate(-60px,50px);opacity:0}15%{opacity:1}70%{transform:translate(0,0);opacity:1}100%{transform:translate(0,0);opacity:0}}
@keyframes ping{0%{transform:translate(-50%,-50%) scale(.6);opacity:.9}100%{transform:translate(-50%,-50%) scale(1.8);opacity:0}}
@keyframes shakeX{0%,100%{transform:translateX(0)}25%{transform:translateX(-5px)}75%{transform:translateX(5px)}}
@keyframes tapPulse{0%,100%{transform:scale(1)}50%{transform:scale(1.06)}}
`;

/** "Laço na Barragem": arraste até o boi, solte pra laçar, bata na tela pra puxar. */
const Laco3D: React.FC<{ onDone: (r: LacoEnd) => void; onExit: () => void; onLoaded?: (ms: number, ok: boolean) => void; bot?: boolean; debug?: boolean; quality?: 'high' | 'low'; skipIntro?: boolean; dayKey?: string; hatColor?: number; novice?: boolean }> = ({ onDone, onExit, onLoaded, bot, debug, quality, skipIntro, dayKey, hatColor, novice }) => {
  const mount = useRef<HTMLDivElement>(null);
  const game = useRef<LacoGame | null>(null);
  const [hud, setHud] = useState<LacoHud>(HUD0);
  const [phase, setPhase] = useState<'intro' | 'run' | 'end'>('intro');
  const [banner, setBanner] = useState<{ k: number; t: string; kind: BannerKind; sub?: string } | null>(null);
  const [pull, setPull] = useState<PullState>({ on: false, v: 0, need: 1, danger: false });
  const [aim, setAim] = useState<{ on: boolean; x: number; y: number; hit: boolean }>({ on: false, x: 0.5, y: 0.5, hit: false });
  const [mode, setMode] = useState(audio.mode);
  const [err, setErr] = useState('');
  const aiming = useRef(false);
  const marker = useRef<HTMLDivElement>(null);
  const taughtBefore = useRef((() => { try { return localStorage.getItem(K_TAUGHT) === '1'; } catch { return false; } })()).current;

  useEffect(() => {
    const el = mount.current!; audio.unlock();
    let g: LacoGame | null = null; let alive = true;
    const t0 = performance.now();
    loadModels().then((ok) => { onLoaded?.(Math.round(performance.now() - t0), ok); if (!alive) return; try {
      g = createLaco(el, {
        onHud: setHud,
        onBanner: (t, kind, sub) => { setBanner({ k: Date.now() + Math.random(), t, kind, sub }); if (kind === 'perfect' || kind === 'catch') haptic('success'); if (kind === 'miss') haptic('pop'); },
        onPhase: setPhase,
        onPull: (p) => setPull(p),
        onMarker: (pos) => { const el2 = marker.current; if (el2) el2.style.left = `${pos * 100}%`; },
        onAim: (on, x, y, hit) => setAim((q) => (q.on === on && q.hit === hit && Math.abs(q.x - x) < 0.01 && Math.abs(q.y - y) < 0.01 ? q : { on, x, y, hit })),
        onEnd: (r) => { try { localStorage.setItem(K_TAUGHT, '1'); } catch { /* ok */ } onDone(r); },
      }, { quality, bot, skipIntro, dayKey, hatColor, novice, taught: taughtBefore });
    } catch { setErr('Seu aparelho não conseguiu abrir o 3D.'); return; }
    game.current = g;
    if (debug) (window as unknown as { __laco: unknown }).__laco = g; });
    return () => { alive = false; g?.dispose(); game.current = null; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const norm = (e: React.PointerEvent) => { const r = (e.currentTarget as HTMLElement).getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height }; };
  const down = (e: React.PointerEvent) => { const g = game.current; if (!g) return; (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); const n = norm(e); g.tap(); if (phase === 'run') { aiming.current = true; g.aim(n.x, n.y); } };
  const move = (e: React.PointerEvent) => { if (!aiming.current) return; const n = norm(e); game.current?.aim(n.x, n.y); };
  const up = () => { if (aiming.current) { aiming.current = false; game.current?.release(); } };
  const b = banner ? BANNER[banner.kind] : null;
  const AudioIcon = mode === 'all' ? Music : mode === 'sfx' ? Volume2 : VolumeX;
  const showTutor = phase === 'run' && !taughtBefore && !hud.taught;

  return (
    <div className="fixed inset-0 z-[110] mx-auto max-w-md overflow-hidden select-none bg-sky-200" style={{ height: '100dvh', touchAction: 'none' }} role="dialog" aria-label="Laço na Barragem">
      <style>{CSS}</style>
      <div ref={mount} className="absolute inset-0" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} />
      {err && <div className="absolute inset-0 bg-white flex flex-col items-center justify-center gap-4 p-8 text-center"><p className="text-[18px] font-extrabold">{err}</p><button onClick={onExit} className="h-12 px-6 rounded-full bg-zinc-950 text-white font-extrabold">Voltar</button></div>}

      {phase === 'intro' && (
        <div className="absolute inset-0 pointer-events-none">
          <div className="absolute top-0 inset-x-0 h-[11%] bg-black" /><div className="absolute bottom-0 inset-x-0 h-[11%] bg-black" />
          <div className="absolute left-6 right-6" style={{ bottom: '17%', animation: 'tIn .8s .3s both' }}>
            <p className="text-[13px] font-extrabold tracking-[0.3em] text-white/90">SOBRADINHO · BAHIA</p>
            <h1 className="text-[48px] leading-[0.95] font-extrabold text-white tracking-tight mt-1" style={{ textShadow: '0 4px 24px rgba(0,0,0,.5)' }}>Laço na<br />Barragem</h1>
            <p className="mt-3 text-[16px] font-bold text-white/90" style={{ textShadow: '0 2px 10px rgba(0,0,0,.5)' }}>Cada laço conta pro seu bairro.</p>
          </div>
          <p className="absolute inset-x-0 text-center text-white/80 text-[13px] font-bold" style={{ bottom: '4%' }}>toque pra pular</p>
        </div>
      )}

      {phase !== 'intro' && (
        <>
          <div className="absolute left-0 right-0 top-0 px-3 flex items-start justify-between pointer-events-none" style={{ paddingTop: 'calc(env(safe-area-inset-top, 0px) + 10px)' }}>
            <div className="flex gap-0.5 rounded-2xl bg-[#0B1F4D]/70 backdrop-blur-md px-2 py-1.5" aria-label={`${hud.ropes} cordas`}>{Array.from({ length: Math.max(5, hud.ropes) }, (_, i) => <Coil key={i} on={i < hud.ropes} />)}</div>
            <div className="text-center">
              <p key={hud.score} className="text-[44px] leading-none font-extrabold text-white tabular-nums" style={{ textShadow: '0 2px 12px rgba(11,31,77,.7)', animation: 'tIn .25s both' }}>{hud.score}</p>
              <p className="text-[11px] font-extrabold tracking-[0.2em] text-white" style={{ textShadow: '0 1px 6px rgba(11,31,77,.8)' }}>PONTOS</p>
            </div>
            <div className="flex gap-2 pointer-events-auto">
              <button onClick={() => { setMode(audio.cycleMode()); }} aria-label="Som" className="w-10 h-10 rounded-full bg-[#0B1F4D]/70 backdrop-blur-md text-white flex items-center justify-center"><AudioIcon className="w-5 h-5" /></button>
              <button onClick={() => { haptic(); onExit(); }} aria-label="Sair" className="w-10 h-10 rounded-full bg-[#0B1F4D]/70 backdrop-blur-md text-white flex items-center justify-center"><X className="w-5 h-5" /></button>
            </div>
          </div>
          <div className="absolute left-0 right-0 flex flex-col items-center gap-1.5 pointer-events-none" style={{ top: 'calc(env(safe-area-inset-top, 0px) + 92px)' }}>
            <div className="flex gap-1.5 items-center">
              <span className="px-2.5 py-0.5 rounded-full text-[12px] font-extrabold" style={{ background: hud.bullTier === 5 ? '#F2B632' : '#fff', color: '#0B1F4D' }}>{hud.bullTier === 5 ? '⭐ ' : '🐂 '}{hud.bullName || '...'}</span>
              <span className="px-2.5 py-0.5 rounded-full bg-[#0B1F4D]/70 text-white text-[12px] font-extrabold">{TIER_NAME[hud.bullTier]} · {hud.bullIdx + 1}/{hud.bullTotal}</span>
              {hud.streak >= 2 && <span className="px-2.5 py-0.5 rounded-full bg-white text-[#0B1F4D] text-[12px] font-extrabold">🔥 {hud.streak}</span>}
            </div>
            <div className="w-44 h-2 rounded-full bg-[#0B1F4D]/55 overflow-hidden" aria-label="distância até o marco"><div className="h-full rounded-full" style={{ width: `${Math.round(hud.segLeft * 100)}%`, background: hud.segLeft < 0.25 ? '#E11D48' : '#FBBF24', transition: 'width .1s linear' }} /></div>
            {hud.assist && <span className="px-2 py-0.5 rounded-full bg-emerald-600/90 text-white text-[11px] font-extrabold">ajudinha ligada</span>}
          </div>
        </>
      )}

      {/* marcador e dica: o boi sempre fica claro */}
      {phase === 'run' && hud.bvis && !pull.on && (
        <div className="absolute pointer-events-none" style={{ left: `${hud.bx}%`, top: `${hud.by}%` }}>
          {showTutor && <span className="absolute w-24 h-24 rounded-full border-4 border-white" style={{ left: 0, top: 24, animation: 'ping 1.2s ease-out infinite' }} />}
          {(showTutor || hud.golden) && <div className="absolute -translate-x-1/2 -translate-y-full px-2 py-0.5 rounded-full text-[12px] font-extrabold shadow-lg whitespace-nowrap" style={{ background: hud.golden ? '#F2B632' : '#fff', color: '#0B1F4D' }}>{hud.golden ? '⭐ boi dourado' : '🐂 boi'}</div>}
        </div>
      )}
      {phase === 'run' && aim.on && (
        <p className="absolute inset-x-0 text-center text-[26px] font-extrabold pointer-events-none" style={{ top: '30%', color: aim.hit ? '#86EFAC' : '#fff', WebkitTextStroke: '1.5px #0B1F4D', paintOrder: 'stroke fill' }}>{aim.hit ? 'SOLTA!' : 'mire no boi'}</p>
      )}
      {showTutor && !aim.on && (
        <div className="absolute inset-x-5 pointer-events-none" style={{ bottom: 'calc(env(safe-area-inset-bottom, 0px) + 28px)' }}>
          <div className="rounded-2xl bg-white/95 shadow-2xl p-4 text-[#0B1F4D]">
            <p className="text-[19px] leading-tight font-extrabold text-center">Arraste até o boi e <span className="text-blue-600">solte</span> pra laçar</p>
            <div className="mt-2 flex items-center justify-center gap-5 text-[13px] font-bold text-zinc-600"><span>① arraste</span><span>② solte</span><span>③ toque na faixa verde</span></div>
          </div>
        </div>
      )}
      {showTutor && !aim.on && <div className="absolute pointer-events-none text-[40px]" style={{ left: `${Math.max(10, hud.bx - 8)}%`, top: `${Math.min(75, hud.by + 14)}%`, animation: 'handDrag 1.8s ease-in-out infinite' }}>👆</div>}

      {/* puxada: um toque quando a barrinha passa na faixa verde */}
      {pull.on && pull.timing && (
        <div className="absolute inset-x-5 pointer-events-none" style={{ bottom: 'calc(env(safe-area-inset-bottom, 0px) + 34px)' }}>
          <p className="text-center text-[34px] font-extrabold text-white mb-2" style={{ WebkitTextStroke: '2px #0B1F4D', paintOrder: 'stroke fill', animation: 'tapPulse .45s infinite' }}>{pull.timing.tries > 0 ? 'DE NOVO! TOQUE!' : 'TOQUE NO VERDE!'}</p>
          <div className="relative h-11 rounded-2xl overflow-hidden ring-4 ring-white shadow-2xl bg-[#0B1F4D]/75">
            <div className="absolute inset-y-0 rounded-md bg-emerald-400/90" style={{ left: `${pull.timing.a * 100}%`, width: `${(pull.timing.b - pull.timing.a) * 100}%` }} />
            <div ref={marker} className="absolute top-0 bottom-0 w-2 -ml-1 rounded-full bg-white shadow-[0_0_14px_rgba(255,255,255,.9)]" style={{ left: '5%' }} />
          </div>
          <p className="mt-2 text-center text-[13px] font-extrabold text-white" style={{ textShadow: '0 1px 6px rgba(0,0,0,.7)' }}>{pull.timing.tries > 0 ? 'última chance antes da corda estourar' : 'um toque só. Vale o meio da faixa.'}</p>
        </div>
      )}

      {banner && b && (
        <div key={banner.k} className="absolute left-1/2 pointer-events-none text-center" style={{ top: '22%', animation: 'bIn 1.5s cubic-bezier(.2,.8,.2,1) both' }}>
          <p className="px-5 py-1.5 rounded-2xl font-extrabold whitespace-nowrap shadow-2xl" style={{ background: b.bg, color: b.fg, fontSize: b.size, lineHeight: 1.1, transform: 'rotate(-2deg)' }}>{banner.t}</p>
          {banner.sub && <p className="mt-2 text-[15px] font-extrabold text-white whitespace-nowrap" style={{ textShadow: '0 2px 8px rgba(0,0,0,.7)' }}>{banner.sub}</p>}
        </div>
      )}
    </div>
  );
};
export default Laco3D;
