import React, { useEffect, useRef, useState } from 'react';
import { ArrowUp, MessageCircle, Volume1, Volume2, VolumeX, X } from 'lucide-react';
import { HOODS } from '../data';
import { audio } from '../barragem/audio';
import { openWhatsApp } from '../shareKit';
import { appHome, readGuest, saveGuest, track } from '../track';
import { ehCelular } from '../laco/leve';
import { ACENOS, criaPraca, ouro, type Hud, type PracaGame } from './engine';
import { FESTA } from './lugar';
import { ligaPraca, type Placar } from './net';

const LINK = 'https://sobradinho.online/praca'; const K = 'so_praca_v1';
const lido = () => { try { return Number(localStorage.getItem(K)) | 0; } catch { return 0; } };
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const qualidade = (): 'high' | 'low' | null => { try { const g = document.createElement('canvas').getContext('webgl2'); if (!g) return null; const m = (navigator as unknown as { deviceMemory?: number }).deviceMemory, c = navigator.hardwareConcurrency || 4; const q = new URLSearchParams(window.location.search).get('quali'); if (q === 'low' || q === 'high') return q; /* celular é SEMPRE modo leve: Android barato também tem 8 núcleos */ return ehCelular() || (m && m <= 4) || c <= 4 ? 'low' : 'high'; } catch { return null; } };

export const Praca: React.FC = () => {
  const box = useRef<HTMLDivElement>(null), game = useRef<PracaGame | null>(null), rede = useRef<ReturnType<typeof ligaPraca> | null>(null);
  const g0 = useRef(readGuest()).current; const [nome, setNome] = useState(g0.name), [hood, setHood] = useState(g0.hood);
  const [fase, setFase] = useState<'abre' | 'pronto' | 'joga' | 'sem'>('abre'); const [h, setH] = useState<Hud | null>(null); const [msg, setMsg] = useState<{ t: string; k: string; n: number } | null>(null);
  const [placar, setPlacar] = useState<Placar | null>(null), [on, setOn] = useState(false), [meus, setMeus] = useState(lido), [sess, setSess] = useState(0), [pts, setPts] = useState(0), [au, setAu] = useState(ouro()), [ac, setAc] = useState(false), [som, setSom] = useState(audio.mode), [ensina, setEnsina] = useState(true), [chama, setChama] = useState(false);
  const joy = useRef<HTMLDivElement>(null), pino = useRef<HTMLDivElement>(null), dedo = useRef<{ id: number; x: number; y: number } | null>(null); const solo = useRef(0);
  const diz = (t: string, k = 'info') => setMsg({ t, k, n: Date.now() });
  const total = placar?.total ?? solo.current; const passo = FESTA.find((f) => total < f.n);

  useEffect(() => {
    const q = qualidade(); if (!q || !box.current) { setFase('sem'); return; } let vivo = true; track('game_view', { surface: 'praca' });
    void criaPraca(box.current, { hud: setH, diz, anda: (...a) => rede.current?.pos(...a), entrega: (e) => { const foi = rede.current?.boi(e.ouro, e.x, e.z, e.r); if (!foi) { solo.current++; setPlacar((x) => ({ total: (x?.total ?? 0) + 1, hoje: x?.hoje ?? 0, on: 0, bairros: x?.bairros ?? [] })); } setSess((s) => { if (s + 1 === 3) window.setTimeout(() => setChama(true), 1600); return s + 1; }); setPts((s) => s + e.pts); setMeus((m) => { try { localStorage.setItem(K, String(m + 1)); } catch { /* ok */ } return m + 1; }); setEnsina(false); diz(`${e.ouro ? 'DOURADO no curral!' : 'Boi no curral!'} +${e.pts}${e.combo > 1 ? `  combo x${e.combo}` : ''}`, 'bom'); } }, { quality: q })
      .then((g) => { if (!vivo) { g.dispose(); return; } game.current = g; (window as unknown as { __praca: PracaGame }).__praca = g; g.festa(0); g.vitrine(true); setFase('pronto'); track('game_load', { surface: 'praca' }); }).catch(() => setFase('sem'));
    fetch('/api/praca').then((r) => (r.ok ? r.json() : null)).then((p) => { if (vivo && p && typeof p.total === 'number') { setPlacar((x) => x ?? p); } }).catch(() => undefined);
    const rel = window.setInterval(() => setAu(ouro()), 1000);
    return () => { vivo = false; window.clearInterval(rel); rede.current?.fecha(); audio.stopMusic(); game.current?.dispose(); game.current = null; };
  }, []);
  useEffect(() => { game.current?.festa(total); }, [total, fase]);
  useEffect(() => { if (!msg) return; const x = window.setTimeout(() => setMsg(null), 2300); return () => window.clearTimeout(x); }, [msg]);
  useEffect(() => { if (fase !== 'joga') return; const t: Record<string, boolean> = {}; const vai = () => game.current?.stick((t.d ? 1 : 0) - (t.a ? 1 : 0), (t.w ? 1 : 0) - (t.s ? 1 : 0)); const map: Record<string, string> = { ArrowUp: 'w', ArrowDown: 's', ArrowLeft: 'a', ArrowRight: 'd', w: 'w', a: 'a', s: 's', d: 'd' };
    const d = (e: KeyboardEvent) => { const k = map[e.key]; if (k) { t[k] = true; vai(); e.preventDefault(); } if (e.key === ' ' && !e.repeat) { game.current?.lacar(); e.preventDefault(); } }, u = (e: KeyboardEvent) => { const k = map[e.key]; if (k) { t[k] = false; vai(); } }; window.addEventListener('keydown', d); window.addEventListener('keyup', u); return () => { window.removeEventListener('keydown', d); window.removeEventListener('keyup', u); }; }, [fase]);

  const entrar = () => { game.current?.vitrine(false); audio.unlock(); audio.startMusic(); audio.setEnergy(0.6); const n = nome.trim().slice(0, 16) || 'Vaqueiro'; saveGuest({ name: nome.trim(), hood }); track('game_play', { surface: 'praca' }, hood || undefined); setFase('joga');
    rede.current = ligaPraca({ n, h: hood, c: 0 }, { ligado: setOn, placar: (p, q) => { setPlacar(p); if (q && !q.eu) diz(`${q.n} trouxe ${q.g ? 'o DOURADO' : 'um boi'}`, 'info'); }, entra: (o) => game.current?.entra(o), sai: (id) => game.current?.sai(id), anda: (l) => game.current?.mexe(l), aceno: (id, k) => game.current?.aceno(id, k) }); };
  const sair = () => { track('game_quit', { surface: 'praca', bois: sess }); window.location.href = appHome(); };
  const convida = () => openWhatsApp(passo && placar ? `🐂 Faltam ${passo.n - total} bois pra ${passo.nome.toLowerCase()} na praça de Sobradinho. Entra aí e traz um comigo:` : '🐂 Tem boi solto na praça de Sobradinho. Entra aí e laça comigo:', LINK, 'praca', hood || undefined);
  const baixo = (e: React.PointerEvent) => { if (dedo.current || fase !== 'joga') return; e.currentTarget.setPointerCapture(e.pointerId); dedo.current = { id: e.pointerId, x: e.clientX, y: e.clientY }; const j = joy.current!; j.style.opacity = '1'; j.style.transform = `translate(${e.clientX - 60}px,${e.clientY - 60}px)`; pino.current!.style.transform = ''; };
  const move = (e: React.PointerEvent) => { const d = dedo.current; if (!d || d.id !== e.pointerId) return; let x = (e.clientX - d.x) / 46, y = (e.clientY - d.y) / 46; const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; d.x = e.clientX - x * 46; d.y = e.clientY - y * 46; joy.current!.style.transform = `translate(${d.x - 60}px,${d.y - 60}px)`; } /* a base segue o dedo: nunca escapa */ pino.current!.style.transform = `translate(${x * 40}px,${y * 40}px)`; game.current?.stick(x, -y); };
  const cima = (e: React.PointerEvent) => { if (dedo.current?.id !== e.pointerId) return; dedo.current = null; joy.current!.style.opacity = '0'; game.current?.stick(0, 0); };
  const vidro = 'bg-[#0B1442]/80 text-white'; const Som = som === 'all' ? Volume2 : som === 'sfx' ? Volume1 : VolumeX;

  return (
    <div className="fixed inset-0 z-[80] bg-[#15122a] text-white overflow-hidden select-none" style={{ touchAction: 'none', WebkitUserSelect: 'none' }}>
      <div ref={box} className="absolute inset-0" onPointerDown={baixo} onPointerMove={move} onPointerUp={cima} onPointerCancel={cima} />
      <div ref={joy} aria-hidden className="pointer-events-none absolute left-0 top-0 w-[120px] h-[120px] rounded-full ring-4 ring-white/50 bg-white/10 opacity-0"><div ref={pino} className="absolute left-[34px] top-[34px] w-[52px] h-[52px] rounded-full bg-white/90" /></div>

      {fase === 'joga' && h && (
        <>
          <div className="pointer-events-none absolute inset-x-0 top-0 p-3 pt-[max(12px,env(safe-area-inset-top))] flex items-start gap-2">
            <div className={`flex-1 [@media(max-height:430px)]:flex-none [@media(max-height:430px)]:w-[300px] [@media(max-height:430px)]:mr-auto min-w-0 rounded-2xl px-3.5 py-2.5 ${vidro}`}>
              <div className="text-[15px] font-extrabold leading-tight">{passo ? `Faltam ${passo.n - total} ${passo.n - total === 1 ? 'boi' : 'bois'}: ${passo.nome} ${passo.ic}` : 'Festa completa! 🎆'}</div>
              <div className="mt-1.5 h-2 rounded-full bg-white/20 overflow-hidden"><div className="h-full bg-[#FF7A1A] transition-[width] duration-500" style={{ width: `${passo ? Math.max(4, (100 * total) / passo.n) : 100}%` }} /></div>
              <div className="mt-1.5 text-[13px] font-semibold text-white/85">{on && placar && placar.on > 1 ? `${placar.on} na praça agora` : on && placar && placar.hoje > 1 ? `${placar.hoje} vaqueiros passaram hoje` : 'Você abriu a praça'} · {au.solto ? `dourado solto ${mmss(au.falta)}` : `dourado em ${mmss(au.falta)}`}</div>
            </div>
            <button aria-label="Som" onClick={() => setSom(audio.cycleMode())} className={`pointer-events-auto w-12 h-12 rounded-2xl grid place-items-center ${vidro}`}><Som className="w-5 h-5" /></button>
            <button aria-label="Sair da praça" onClick={sair} className={`pointer-events-auto w-12 h-12 rounded-2xl grid place-items-center ${vidro}`}><X className="w-6 h-6" /></button>
          </div>
          {h.seta !== null && <div className="pointer-events-none absolute left-1/2 top-[128px] [@media(max-height:430px)]:top-3 -translate-x-1/2 flex flex-col items-center"><div className={`w-12 h-12 rounded-full grid place-items-center ${h.alvo === 'ouro' ? 'bg-[#FFC83D] text-[#3a2500]' : h.alvo === 'curral' ? 'bg-[#17A56B]' : 'bg-white text-[#0B1442]'}`} style={{ transform: `rotate(${h.seta}rad)` }}><ArrowUp className="w-7 h-7" strokeWidth={3} /></div><span className="mt-1 text-[14px] font-extrabold [text-shadow:0_1px_4px_#000]">{h.alvo === 'curral' ? 'curral' : h.alvo === 'ouro' ? 'dourado' : 'boi'} {h.dist} m</span></div>}
          {ensina && <div className="pointer-events-none absolute inset-x-6 bottom-[150px] text-center text-[19px] font-extrabold leading-snug [text-shadow:0_2px_6px_#000]">{h.puxa >= 0 ? 'Segue a seta verde até o curral' : h.perto ? 'Agora! Toca em LAÇAR' : h.trava ? 'Chega mais perto dele' : 'Dedo pra cima galopa, pros lados vira'}</div>}
          <div className="absolute left-3 bottom-[max(16px,env(safe-area-inset-bottom))] flex flex-col gap-2 items-start">
            {ac && <div className="flex flex-wrap w-[168px] gap-2">{ACENOS.map((e, i) => <button key={e} aria-label={`Aceno ${e}`} onClick={() => { game.current?.aceno(null, i); rede.current?.aceno(i); setAc(false); }} className={`w-12 h-12 rounded-2xl text-[24px] ${vidro}`}>{e}</button>)}</div>}
            <div className="flex gap-2"><button aria-label="Acenar" onClick={() => setAc((v) => !v)} className={`w-14 h-14 rounded-2xl text-[26px] ${vidro}`}>👋</button><button onClick={convida} aria-label="Chamar no zap" className="h-14 px-4 rounded-2xl bg-[#0B7A4B] text-[16px] font-extrabold flex items-center gap-2"><MessageCircle className="w-5 h-5" /><span className="max-[355px]:hidden">Chamar</span></button></div>
          </div>
          {h.puxa >= 0 ? <div role="img" aria-label={`Corda em ${Math.round(h.puxa * 100)} por cento`} className="pointer-events-none absolute right-4 bottom-[max(20px,env(safe-area-inset-bottom))] w-[116px] h-[116px] rounded-full grid place-items-center" style={{ background: `conic-gradient(${h.puxa < 0.3 ? '#D92D3A' : '#3ddc84'} ${h.puxa * 360}deg, rgba(0,0,0,.45) 0)` }}><div className="w-[92px] h-[92px] rounded-full bg-[#0B1442] grid place-items-center text-[17px] font-extrabold">CORDA</div></div>
          : <button onPointerDown={(e) => { e.preventDefault(); game.current?.lacar(); }} className={`absolute right-4 bottom-[max(20px,env(safe-area-inset-bottom))] w-[116px] h-[116px] rounded-full text-[20px] font-extrabold transition-transform active:scale-90 ${h.perto ? 'bg-[#FF7A1A] text-[#2A1000] scale-105 ring-8 ring-[#FF7A1A]/35' : 'bg-white/85 text-[#0B1442]'}`}>LAÇAR</button>}
          {sess > 0 && <div className="pointer-events-none absolute right-4 bottom-[150px] text-right text-[15px] font-extrabold [text-shadow:0_1px_4px_#000]">{sess} {sess === 1 ? 'boi' : 'bois'} · {pts} pts{h.combo > 1 && <span className="text-[#FFC83D]"> x{h.combo}</span>}</div>}
          {msg && <div key={msg.n} role="status" className={`pointer-events-none absolute left-1/2 top-[min(212px,34%)] -translate-x-1/2 w-max max-w-[88vw] px-4 py-2 rounded-2xl text-[18px] text-center font-extrabold ${msg.k === 'bom' ? 'bg-[#17A56B]' : msg.k === 'ruim' ? 'bg-[#B4232F]' : 'bg-[#0A3DFF]'}`}>{msg.t}</div>}
          {chama && <div className="absolute left-4 right-4 mx-auto max-w-sm bottom-[150px] [@media(max-height:430px)]:bottom-3 rounded-3xl bg-white text-[#0B1442] p-4"><div className="text-[18px] font-extrabold leading-tight">Você já trouxe 3 bois.</div><p className="mt-0.5 text-[15px] leading-snug text-zinc-700">{passo ? `Faltam ${passo.n - total} pra praça ganhar ${passo.nome.toLowerCase()}. Com mais gente vai rápido.` : 'A festa tá completa. Chama o povo pra ver.'}</p><div className="mt-3 flex gap-2"><button onClick={() => { convida(); setChama(false); }} className="flex-1 h-12 rounded-2xl bg-[#0B7A4B] text-white text-[17px] font-extrabold">Chamar no zap</button><button onClick={() => setChama(false)} className="h-12 px-4 rounded-2xl bg-zinc-100 text-[16px] font-bold">Depois</button></div></div>}
        </>
      )}

      {fase !== 'joga' && (
        <div className="absolute inset-0 flex flex-col p-5 pb-[max(20px,env(safe-area-inset-bottom))] overflow-y-auto" style={{ touchAction: 'auto', background: 'linear-gradient(180deg,rgba(11,20,66,.25) 0%,rgba(11,20,66,.1) 35%,rgba(11,20,66,.92) 72%)' }}>
          <button aria-label="Voltar" onClick={sair} className={`absolute right-4 top-4 w-12 h-12 rounded-2xl grid place-items-center ${vidro}`}><X className="w-6 h-6" /></button>
          <div className="mx-auto mt-auto w-full max-w-md">
            <h1 className="text-[46px] [@media(max-height:430px)]:text-[30px] leading-[.95] font-extrabold tracking-tight">Boi na Praça</h1>
            <p className="mt-2 text-[18px] [@media(max-height:430px)]:hidden leading-snug text-white/90">Os bois fugiram pra praça. Laça e leva pro curral. Cada boi ajuda a montar a festa da cidade, que recomeça toda segunda.</p>
            {placar && passo && <p className="mt-2 text-[16px] font-bold text-[#FFC83D]">{total > 0 ? `A cidade já trouxe ${total}. ` : ''}Faltam {passo.n - total} pra: {passo.nome} {passo.ic}</p>}
            {placar && placar.bairros.length > 1 && <p className="mt-1 text-[15px] font-semibold text-white/90">Na frente: {placar.bairros.slice(0, 2).map(([b, n]) => `${b} (${n})`).join(' e ')}</p>}
            {fase === 'sem' ? <p className="mt-4 rounded-2xl bg-white/10 p-4 text-[16px] font-semibold">Esse aparelho não abre a praça em 3D. <a className="underline" href="/jogo">Joga o Laço na Barragem</a>, que tem versão leve.</p> : <>
              <div className="mt-4 flex gap-2"><input value={nome} onChange={(e) => setNome(e.target.value)} maxLength={16} placeholder="Seu apelido" aria-label="Seu apelido" className="flex-1 min-w-0 h-14 rounded-2xl bg-white text-[#0B1442] placeholder:text-zinc-500 px-4 text-[17px] font-bold" /><select value={hood} onChange={(e) => setHood(e.target.value)} aria-label="De onde você é" className="w-[44%] h-14 rounded-2xl bg-white text-[#0B1442] px-3 text-[16px] font-bold"><option value="">De onde é?</option>{HOODS.map((x) => <option key={x}>{x}</option>)}<option>De fora</option></select></div>
              <button disabled={fase !== 'pronto'} onClick={entrar} className="mt-3 w-full h-16 rounded-2xl bg-[#FF7A1A] text-[#2A1000] text-[20px] font-extrabold active:scale-[.98] transition-transform disabled:opacity-60">{fase === 'pronto' ? 'Entrar na praça' : 'Montando a praça…'}</button>
              <p className="mt-3 text-[13px] leading-snug text-white/75">Seu apelido aparece pra quem estiver na praça. Não tem conversa escrita, só acenos.{meus > 0 && ` Você já trouxe ${meus} ${meus === 1 ? 'boi' : 'bois'}.`} Projeto independente, sem ligação com a prefeitura.</p>
            </>}
          </div>
        </div>
      )}
    </div>
  );
};
export default Praca;
