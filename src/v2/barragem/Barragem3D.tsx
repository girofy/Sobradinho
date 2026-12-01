import React, { useEffect, useRef, useState } from 'react';
import { MapPin, Music, Volume2, VolumeX, X } from 'lucide-react';
import { haptic } from '../ui';
import { createGame, type BannerKind, type EndResult, type Game, type Hud } from './game';
import { audio } from './audio';
import { FAIXAS, TRACK_END } from './world';
import { todayBahia } from './course';

export type { EndResult };
const HUD0: Hud = { score: 0, lives: 3, streak: 0, mult: 1, embalo: 0.15, kmh: 0, gap: 99, progress: 0, faixa: 1, canPull: false, shoes: 0, hint: '', bx: 50, by: 40, bvis: false };
const BANNER: Record<BannerKind, { bg: string; fg: string; size: number }> = {
  perfect: { bg: '#F97316', fg: '#fff', size: 46 }, good: { bg: '#16A34A', fg: '#fff', size: 42 }, late: { bg: '#2563EB', fg: '#fff', size: 38 },
  miss: { bg: '#E11D48', fg: '#fff', size: 38 }, hit: { bg: '#E11D48', fg: '#fff', size: 34 }, info: { bg: '#ffffff', fg: '#0B1F4D', size: 26 },
  faixa: { bg: '#0B1F4D', fg: '#fff', size: 40 }, gold: { bg: '#FACC15', fg: '#422006', size: 32 },
};

const Shoe: React.FC<{ on: boolean }> = ({ on }) => (
  <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path d="M6 3c-2 3-3 6-3 9a9 9 0 0 0 18 0c0-3-1-6-3-9h-3c1.6 2.8 2.4 5.6 2.4 8.3a5.4 5.4 0 0 1-10.8 0C6.6 8.6 7.4 5.8 9 3z" fill={on ? '#F59E0B' : 'rgba(255,255,255,.35)'} stroke={on ? '#7C2D12' : 'rgba(0,0,0,.25)'} strokeWidth="1" /><circle cx="6.2" cy="10" r=".9" fill="#7C2D12" opacity={on ? 1 : 0} /><circle cx="17.8" cy="10" r=".9" fill="#7C2D12" opacity={on ? 1 : 0} /></svg>
);

const CSS = `
@keyframes bIn{0%{transform:translate(-50%,0) scale(.4) rotate(-6deg);opacity:0}18%{transform:translate(-50%,0) scale(1.12) rotate(2deg);opacity:1}30%{transform:translate(-50%,0) scale(1) rotate(0)}80%{opacity:1}100%{transform:translate(-50%,-26px) scale(1);opacity:0}}
@keyframes cIn{0%{transform:scale(2.4);opacity:0}25%{transform:scale(1);opacity:1}85%{opacity:1}100%{transform:scale(.8);opacity:0}}
@keyframes zIn{0%{transform:translateX(-120%)}12%{transform:translateX(0)}85%{transform:translateX(0);opacity:1}100%{transform:translateX(0);opacity:0}}
@keyframes tIn{0%{transform:translateY(30px);opacity:0}100%{transform:translateY(0);opacity:1}}
@keyframes ringPulse{0%,100%{opacity:.9}50%{opacity:.6}}
@keyframes spin{from{transform:rotate(0)}to{transform:rotate(3deg)}}
@keyframes handL{0%,100%{transform:translateX(18px)}50%{transform:translateX(-18px)}}
@keyframes handU{0%,100%{transform:translateY(10px)}50%{transform:translateY(-16px)}}
`;

/** Jogo 3D em tela cheia. Deslize ← → troca de pista, ↑ pula, toque puxa o rabo na faixa. */
const Barragem3D: React.FC<{ onDone: (r: EndResult) => void; onExit: () => void; bot?: boolean; debug?: boolean; quality?: 'high' | 'low' }> = ({ onDone, onExit, bot, debug, quality }) => {
  const mount = useRef<HTMLDivElement>(null);
  const game = useRef<Game | null>(null);
  const [hud, setHud] = useState<Hud>(HUD0);
  const [phase, setPhase] = useState<'intro' | 'count' | 'run' | 'end'>('intro');
  const [banner, setBanner] = useState<{ k: number; t: string; kind: BannerKind; sub?: string } | null>(null);
  const [zone, setZone] = useState<{ k: number; n: string } | null>(null);
  const [count, setCount] = useState<{ k: number; n: string } | null>(null);
  const [ring, setRing] = useState<{ on: boolean; p: number }>({ on: false, p: 0 });
  const [mode, setMode] = useState(audio.mode);
  const [tutor, setTutor] = useState(false);
  const [err, setErr] = useState('');
  const gesture = useRef<{ x: number; y: number; t: number; used: boolean } | null>(null);

  useEffect(() => {
    const el = mount.current!; audio.unlock();
    let g: Game;
    try {
      g = createGame(el, {
        onHud: setHud,
        onBanner: (t, kind, sub) => { setBanner({ k: Date.now() + Math.random(), t, kind, sub }); if (kind === 'perfect' || kind === 'good') haptic('success'); if (kind === 'hit') haptic('pop'); },
        onZone: (n) => setZone({ k: Date.now(), n }),
        onPhase: (p) => { setPhase(p); if (p === 'run') { setTutor(true); window.setTimeout(() => setTutor(false), 4200); } },
        onCount: (n) => setCount({ k: Date.now(), n }),
        onPuxa: (on, p) => setRing((q) => (q.on === on && Math.abs(q.p - p) < 0.01 ? q : { on, p })),
        onEnd: (r) => onDone(r),
      }, { quality, bot });
    } catch { setErr('Seu aparelho não conseguiu abrir o 3D.'); return; }
    game.current = g;
    if (debug) (window as unknown as { __barragem: unknown }).__barragem = g;
    const kd = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a') g.lane(-1); else if (e.key === 'ArrowRight' || e.key === 'd') g.lane(1);
      else if (e.key === 'ArrowUp' || e.key === 'w') g.jump(); else if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); g.tap(); }
    };
    window.addEventListener('keydown', kd);
    return () => { window.removeEventListener('keydown', kd); g.dispose(); game.current = null; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // gestos: deslizar troca de pista/pula; toque curto puxa
  const down = (e: React.PointerEvent) => { gesture.current = { x: e.clientX, y: e.clientY, t: performance.now(), used: false }; };
  const move = (e: React.PointerEvent) => {
    const g = gesture.current; if (!g || g.used) return;
    const dx = e.clientX - g.x, dy = e.clientY - g.y;
    if (Math.abs(dx) > 26 && Math.abs(dx) > Math.abs(dy)) { g.used = true; game.current?.lane(dx > 0 ? 1 : -1); haptic('tap'); }
    else if (dy < -26 && Math.abs(dy) > Math.abs(dx)) { g.used = true; game.current?.jump(); haptic('tap'); }
  };
  const up = () => { const g = gesture.current; gesture.current = null; if (g && !g.used && performance.now() - g.t < 350) { game.current?.tap(); } };

  const inGreen = ring.on && Math.abs(ring.p - 0.5) <= 0.13;
  const b = banner ? BANNER[banner.kind] : null;
  const AudioIcon = mode === 'all' ? Music : mode === 'sfx' ? Volume2 : VolumeX;
  const day = todayBahia().split('-').reverse().slice(0, 2).join('/');

  return (
    <div className="fixed inset-0 z-[110] mx-auto max-w-md overflow-hidden select-none bg-sky-200" style={{ height: '100dvh', touchAction: 'none' }} role="dialog" aria-label="Vaquejada na Barragem">
      <style>{CSS}</style>
      <div ref={mount} className="absolute inset-0" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => { gesture.current = null; }} />
      {err && <div className="absolute inset-0 bg-white flex flex-col items-center justify-center gap-4 p-8 text-center"><p className="text-[18px] font-extrabold">{err}</p><button onClick={onExit} className="h-12 px-6 rounded-full bg-zinc-950 text-white font-extrabold">Voltar</button></div>}

      {/* linhas de velocidade e vinheta da câmera lenta */}
      {hud.embalo > 0.7 && phase === 'run' && <div className="absolute inset-0 pointer-events-none" style={{ backgroundImage: 'repeating-conic-gradient(from 0deg at 50% 46%, rgba(255,255,255,0) 0deg 5deg, rgba(255,255,255,.5) 5deg 5.5deg)', maskImage: 'radial-gradient(circle at 50% 46%, transparent 38%, black 80%)', WebkitMaskImage: 'radial-gradient(circle at 50% 46%, transparent 38%, black 80%)', opacity: (hud.embalo - 0.7) * 1.6, animation: 'spin 0.25s steps(3) infinite' }} />}
      {ring.on && <div className="absolute inset-0 pointer-events-none" style={{ boxShadow: 'inset 0 0 140px 30px rgba(11,31,77,.55)' }} />}

      {/* abertura de cinema */}
      {phase === 'intro' && (
        <div className="absolute inset-0 pointer-events-none">
          <div className="absolute top-0 inset-x-0 h-[11%] bg-black" /><div className="absolute bottom-0 inset-x-0 h-[11%] bg-black" />
          <div className="absolute left-6 right-6" style={{ bottom: '17%', animation: 'tIn .8s .3s both' }}>
            <p className="text-[13px] font-extrabold tracking-[0.3em] text-white/85">SOBRADINHO · BAHIA</p>
            <h1 className="text-[44px] leading-[0.95] font-extrabold text-white tracking-tight mt-1" style={{ textShadow: '0 4px 24px rgba(0,0,0,.5)' }}>Vaquejada<br />na Barragem</h1>
            <p className="mt-3 inline-block px-3 py-1 rounded-full bg-orange-500 text-white text-[13px] font-extrabold">Pista do dia · {day}</p>
          </div>
          <p className="absolute inset-x-0 text-center text-white/80 text-[13px] font-bold" style={{ bottom: '4%' }}>toque pra pular</p>
        </div>
      )}
      {count && phase === 'count' && <p key={count.k} className="absolute inset-x-0 text-center font-extrabold text-white pointer-events-none" style={{ top: '30%', fontSize: count.n.length > 1 ? 96 : 150, lineHeight: 1, WebkitTextStroke: '3px #0B1F4D', paintOrder: 'stroke fill', textShadow: '0 8px 30px rgba(0,0,0,.35)', animation: 'cIn .62s ease-out both' }}>{count.n}</p>}

      {/* HUD */}
      {(phase === 'run' || phase === 'end') && (
        <>
          <div className="absolute left-0 right-0 top-0 px-3 flex items-start justify-between pointer-events-none" style={{ paddingTop: 'calc(env(safe-area-inset-top, 0px) + 10px)' }}>
            <div className="flex gap-0.5 rounded-2xl bg-black/25 backdrop-blur-md px-2 py-1.5" aria-label={`${hud.lives} vidas`}>{[0, 1, 2].map((i) => <Shoe key={i} on={i < hud.lives} />)}</div>
            <div className="text-center">
              <p className="text-[38px] leading-none font-extrabold text-white tabular-nums" style={{ textShadow: '0 2px 10px rgba(0,0,0,.45)' }}>{hud.score.toLocaleString('pt-BR')}</p>
              <div className="mt-1 flex items-center justify-center gap-1.5">
                {hud.mult > 1 && <span className="px-2.5 py-0.5 rounded-full bg-orange-500 text-white text-[12px] font-extrabold">x{String(hud.mult).replace('.', ',')}</span>}
                {hud.streak >= 3 && <span className="px-2.5 py-0.5 rounded-full bg-white/85 text-zinc-900 text-[12px] font-extrabold">🔥 {hud.streak}</span>}
              </div>
            </div>
            <div className="flex gap-2 pointer-events-auto">
              <button onClick={() => { const m = audio.cycleMode(); setMode(m); }} aria-label={mode === 'all' ? 'Som: música e efeitos' : mode === 'sfx' ? 'Som: só efeitos' : 'Som desligado'} className="w-10 h-10 rounded-full bg-black/25 backdrop-blur-md text-white flex items-center justify-center"><AudioIcon className="w-5 h-5" /></button>
              <button onClick={() => { haptic(); onExit(); }} aria-label="Sair" className="w-10 h-10 rounded-full bg-black/25 backdrop-blur-md text-white flex items-center justify-center"><X className="w-5 h-5" /></button>
            </div>
          </div>
          {/* mapa da pista: usina → faixas → morro */}
          <div className="absolute left-4 right-4 pointer-events-none" style={{ top: 'calc(env(safe-area-inset-top, 0px) + 86px)' }}>
            <div className="relative h-1.5 rounded-full bg-black/25">
              <div className="absolute inset-y-0 left-0 rounded-full bg-white" style={{ width: `${hud.progress * 100}%` }} />
              {FAIXAS.map((f, i) => <span key={i} className={`absolute -top-[5px] w-4 h-4 rounded-full ring-2 ring-white ${hud.faixa - 1 > i ? 'bg-emerald-500' : 'bg-orange-500'}`} style={{ left: `calc(${((f.s0 + f.s1) / 2 / TRACK_END) * 100}% - 8px)` }} />)}
              <span className="absolute -top-[9px] -right-1 text-[16px]">⛰️</span>
            </div>
            <div className="mt-2 flex justify-between text-[12px] font-extrabold text-white" style={{ textShadow: '0 1px 4px rgba(0,0,0,.6)' }}><span>Usina</span><span>{hud.gap > 60 ? 'boi longe' : `boi a ${Math.max(0, Math.round(hud.gap))} m`}</span><span>Morro</span></div>
          </div>
          {zone && <div key={zone.k} className="absolute left-3 pointer-events-none flex items-center gap-1.5 pl-2 pr-3 py-1.5 rounded-full bg-white text-zinc-900 text-[13px] font-extrabold shadow-lg" style={{ top: 'calc(env(safe-area-inset-top, 0px) + 128px)', animation: 'zIn 3.2s ease-out both' }}><MapPin className="w-4 h-4 text-orange-600" />{zone.n}</div>}
          {/* embalo */}
          <div className="absolute left-1/2 -translate-x-1/2 w-[70%] pointer-events-none" style={{ bottom: 'calc(env(safe-area-inset-bottom, 0px) + 22px)' }}>
            <div className="flex justify-between text-[11px] font-extrabold text-white mb-1" style={{ textShadow: '0 1px 4px rgba(0,0,0,.6)' }}><span>EMBALO</span><span>{hud.kmh} km/h</span></div>
            <div className="h-3 rounded-full bg-black/30 overflow-hidden ring-1 ring-white/40"><div className="h-full rounded-full transition-[width] duration-150" style={{ width: `${hud.embalo * 100}%`, background: hud.embalo > 0.7 ? '#F97316' : '#FACC15' }} /></div>
          </div>
        </>
      )}

      {/* tutorial rápido */}
      {tutor && phase === 'run' && (
        <div className="absolute inset-x-6 pointer-events-none text-center" style={{ bottom: '22%' }}>
          <div className="inline-flex items-center gap-6 rounded-2xl bg-black/45 backdrop-blur-md px-5 py-3 text-white">
            <div className="flex flex-col items-center"><span className="text-[28px]" style={{ animation: 'handL 1s ease-in-out infinite' }}>👆</span><span className="text-[12px] font-extrabold mt-1">deslize ← → muda de pista</span></div>
            <div className="flex flex-col items-center"><span className="text-[28px]" style={{ animation: 'handU 1s ease-in-out infinite' }}>👆</span><span className="text-[12px] font-extrabold mt-1">↑ pula</span></div>
          </div>
        </div>
      )}

      {/* marcador do boi: sempre dá pra saber onde ele está */}
      {phase === 'run' && hud.bvis && !ring.on && (
        <div className="absolute pointer-events-none -translate-x-1/2 -translate-y-full" style={{ left: `${Math.max(8, Math.min(92, hud.bx))}%`, top: `${Math.max(16, Math.min(80, hud.by))}%` }}>
          <div className="px-2 py-0.5 rounded-full bg-white text-zinc-900 text-[12px] font-extrabold shadow-lg whitespace-nowrap">🐂 {hud.gap > 60 ? 'longe' : `${Math.max(0, Math.round(hud.gap))} m`}</div>
          <div className="mx-auto w-0 h-0 border-x-[6px] border-x-transparent border-t-[7px] border-t-white" />
        </div>
      )}
      {hud.hint && !ring.on && <p className="absolute inset-x-6 text-center pointer-events-none text-[15px] font-extrabold text-white rounded-2xl bg-black/45 backdrop-blur-md px-3 py-2" style={{ bottom: 'calc(env(safe-area-inset-bottom, 0px) + 84px)' }}>{hud.hint}</p>}

      {/* medidor da puxada: toque quando o ponteiro estiver no verde */}
      {ring.on && (
        <div className="absolute inset-x-5 pointer-events-none" style={{ bottom: 'calc(env(safe-area-inset-bottom, 0px) + 78px)' }}>
          <p className="text-center text-[26px] font-extrabold text-white mb-2" style={{ WebkitTextStroke: '1.5px #0B1F4D', paintOrder: 'stroke fill' }}>{inGreen ? 'AGORA! TOQUE!' : 'TOQUE NO VERDE!'}</p>
          <div className="relative h-12 rounded-2xl overflow-hidden ring-4 ring-white shadow-2xl" style={{ background: 'linear-gradient(90deg,#E11D48 0%,#F59E0B 26%,#22C55E 37%,#16A34A 50%,#22C55E 63%,#F59E0B 74%,#E11D48 100%)' }}>
            <div className="absolute inset-y-0 left-[43%] right-[43%] bg-white/25 border-x-2 border-white/80" />
            <div className="absolute -top-1 -bottom-1 w-2.5 rounded-full bg-white shadow-[0_0_12px_rgba(0,0,0,.6)]" style={{ left: `calc(${ring.p * 100}% - 5px)` }} />
          </div>
          <p className="text-center text-[13px] font-extrabold text-white mt-2" style={{ textShadow: '0 1px 4px rgba(0,0,0,.7)' }}>puxa o rabo do boi</p>
        </div>
      )}

      {/* faixa de destaque (tipografia cinética) */}
      {banner && b && (
        <div key={banner.k} className="absolute left-1/2 pointer-events-none text-center" style={{ top: '23%', animation: 'bIn 1.5s cubic-bezier(.2,.8,.2,1) both' }}>
          <p className="px-5 py-1.5 rounded-2xl font-extrabold whitespace-nowrap shadow-2xl" style={{ background: b.bg, color: b.fg, fontSize: b.size, lineHeight: 1.1, transform: 'rotate(-2deg)' }}>{banner.t}</p>
          {banner.sub && <p className="mt-2 text-[15px] font-extrabold text-white whitespace-nowrap" style={{ textShadow: '0 2px 8px rgba(0,0,0,.7)' }}>{banner.sub}</p>}
        </div>
      )}
    </div>
  );
};
export default Barragem3D;
