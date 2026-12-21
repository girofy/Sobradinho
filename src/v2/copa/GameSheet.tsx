import { ehCelular } from '../laco/leve';
import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, Download, MessageCircle, RotateCcw, Share2, X } from 'lucide-react';
import { HOODS } from '../data';
import { haptic } from '../ui';
import { celebrate } from '../celebrate';
import { downloadFile, gameCard } from '../shareCard';
import { nativeShare, openWhatsApp } from '../shareKit';
import { appHome, readGuest, saveGuest, shortLink, track } from '../track';
import { readPass } from '../forro/pass';
import { Arena, type RunResult } from './Arena';
import { sfx } from './sfx';
import { CopaBoard } from './CopaBoard';
import { WeekBoard } from './WeekBoard';
import { type HoodPoints, type LacoResult, fetchHoodPoints, sendFeedback, submitLaco } from './score';
import { type Medal, applyRun } from '../laco/medals';
import type { LacoEnd, BullResult } from '../laco/engine';
import { ROSTER, dayRoster, dayLabel, dayNumber, squares, todayKey, TIER_NAME } from '../laco/daily';
import { RARITY_COLOR, albumCaught, readAlbum, recordAlbum } from '../laco/album';
import { applyRank, nextPatente, patenteOf, readDay, readRank, recordDay, runsDone, type Patente } from '../laco/rank';
import type { BullDef } from '../laco/daily';
import { BullFace } from '../laco/BullFace';
import { HATS, hatColor, hatUnlocked, readCurral, saveCurral } from '../laco/curral';

const praca = typeof window !== 'undefined' && window.location.hostname === 'sobradinho.online' ? '/praca' : `${appHome()}?porta=praca`;
const Laco3D = React.lazy(() => import('../laco/Laco3D'));

/** WebGL2 e um aparelho que aguenta: 3D. Senão, o jogo leve 2D. */
function detect(): { can3d: boolean; quality: 'high' | 'low'; slow?: boolean } {
  try {
    const c = document.createElement('canvas'); const gl = c.getContext('webgl2');
    if (!gl) return { can3d: false, quality: 'low' };
    const mem = (navigator as unknown as { deviceMemory?: number }).deviceMemory; const cores = navigator.hardwareConcurrency || 4;
    const cn = (navigator as unknown as { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
    const slow = !!cn && (!!cn.saveData || cn.effectiveType === 'slow-2g' || cn.effectiveType === '2g');
    if ((mem && mem < 2) || cores < 4) return { can3d: false, quality: 'low' };
    if (slow) return { can3d: true, quality: 'low', slow: true };
    return { can3d: true, quality: ehCelular() || (mem && mem <= 3) || cores <= 4 ? 'low' : 'high' };
  } catch { return { can3d: false, quality: 'low' }; }
}

export interface GameSheetProps {
  initialName?: string;
  initialHood?: string;
  code?: string;
  /** quem desafiou: nome, bairro e laços */
  friend?: { n: string; h: string; l: number; s?: number; d?: number } | null;
  surface: string;
  onClose: () => void;
}

interface Run { lacos: number; perfects: number; bestStreak: number; level: number; shot: string | null; engine: '3d' | '2d'; score: number; bulls?: BullResult[]; day?: string; tomorrowBoss?: string; complete?: boolean; caught?: number }

export const GameSheet: React.FC<GameSheetProps> = ({ initialName = '', initialHood = '', friend, surface, onClose }) => {
  const pass = useRef(readPass()).current;
  const guest = useRef(readGuest()).current;
  const [name, setName] = useState(pass?.name || guest.name || initialName);
  const [hood, setHood] = useState(pass?.hood || guest.hood || initialHood);
  const [phase, setPhase] = useState<'intro' | 'play' | 'result'>('intro');
  const [run, setRun] = useState<Run | null>(null);
  const [res, setRes] = useState<LacoResult | null>(null);
  const [fresh, setFresh] = useState<Medal[]>([]);
  const [next, setNext] = useState<{ medal: Medal; left: number } | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [link, setLink] = useState('');
  const [note, setNote] = useState('');
  const [tick, setTick] = useState(0);
  const [key, setKey] = useState(0);
  const [table, setTable] = useState<HoodPoints[] | null>(null);
  const [shared, setShared] = useState(false);
  const [exit, setExit] = useState(false);
  const [fb, setFb] = useState<{ open: boolean; rating: number; text: string; sent: boolean }>({ open: false, rating: 0, text: '', sent: false });
  const cap = useRef(detect()).current;
  const [engine, setEngine] = useState<'3d' | '2d'>(cap.can3d && !cap.slow ? '3d' : '2d');
  const [alb, setAlb] = useState<BullDef[]>([]);
  const [rk, setRk] = useState<{ before: Patente; after: Patente; up: boolean; xp: number } | null>(null);
  const [dayR, setDayR] = useState<{ best: number; tries: number; isBest: boolean } | null>(null);
  const [albumOpen, setAlbumOpen] = useState(false);
  const [curral, setCurral] = useState(readCurral);
  const upCurral = (c: Partial<typeof curral>) => setCurral((p) => { const n = { ...p, ...c }; saveCurral(n); return n; });
  const today = todayKey();
  const cardP = useRef<Promise<File | null> | null>(null);
  const album = readAlbum();

  useEffect(() => { track('game_view', { surface }); fetchHoodPoints().then(setTable); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const first = (name.trim().split(/\s+/)[0] || '').slice(0, 24);
  const who = first.length >= 2 ? first : 'Vaqueiro';

  const start = (h?: string) => {
    const hh = h ?? hood;
    haptic('pop'); sfx.unlock(); if (hh) { setHood(hh); saveGuest({ name: first, hood: hh }); }
    track('game_play', { surface, engine, day: today }, hh || undefined);
    setRun(null); setRes(null); setFile(null); setLink(''); setNote(''); setShared(false); setKey((k) => k + 1); setPhase('play');
  };

  const finish = async (r: Run) => {
    setRun(r); setPhase('result');
    const m = applyRun({ lacos: r.lacos, perfects: r.perfects, bestStreak: r.bestStreak }); setFresh(m.fresh); setNext(m.next);
    if (r.bulls && r.day) {
      setAlb(recordAlbum(r.bulls, r.day).fresh);
      const k = applyRank(r.score, !!r.complete); setRk({ before: k.before, after: k.after, up: k.up, xp: k.state.xp });
      const d = recordDay(r.day, r.score); setDayR({ best: d.state.best, tries: d.state.tries, isBest: d.isBest });
    }
    track('game_done', { lacos: r.lacos, perfects: r.perfects, engine: r.engine, score: r.score, caught: r.caught ?? 0 }, hood || undefined);
    celebrate(r.lacos >= 5 ? 'big' : 'small');
    if (hood) await settle(r, hood); else prepare(r, '', null);
  };
  /** Primeira corrida: os pontos já existem, falta dizer de quem são. Só aí o bairro entra na conta. */
  const pickHood = (h: string) => { if (!run) return; haptic('success'); setHood(h); saveGuest({ name: first, hood: h }); setFile(null); setLink(''); void settle(run, h); };
  const settle = async (r: Run, hood: string) => {
    const s = await submitLaco(who, hood, r.lacos, r.perfects, r.bulls ? r.score : undefined);
    setRes(s); setTick((t) => t + 1);
    fetchHoodPoints().then(setTable);
    prepare(r, hood, s);
  };
  const prepare = (r: Run, hood: string, s: LacoResult | null) => {
    // cartão e link curto começam na hora; o botão espera ficarem prontos
    const line = s?.hoodPos ? `${hood} é o ${s.hoodPos}º na tabela` : hood ? `Jogando pelo ${hood}` : 'Laço na Barragem';
    cardP.current = (async () => {
      const pt = patenteOf(readRank());
      const o = r.bulls ? { name: who, hood, score: r.score, tierTitle: pt.name, tierEmoji: pt.emoji, rank: null, players: null, unit: 'pontos', line: hood ? `${squares(r.bulls)} · ${hood}` : squares(r.bulls) } : { name: who, hood, score: r.lacos, tierTitle: '', tierEmoji: '', rank: null, players: null, unit: r.lacos === 1 ? 'laço' : 'laços', line };
      let f: File | null = null; try { f = await gameCard({ ...o, scene: r.shot ?? null }); } catch { try { f = await gameCard(o); } catch { f = null; } }
      setFile(f); return f;
    })();
    shortLink({ t: 'laco', n: who, h: hood, l: r.lacos, pos: s?.hoodPos || undefined, s: r.bulls ? r.score : undefined, d: r.bulls && r.day ? dayNumber(r.day) : undefined }).then(setLink);
  };
  const finish3d = (e: LacoEnd) => finish({ lacos: e.lacos, perfects: e.perfects, bestStreak: e.bestStreak, level: e.level, shot: e.shot, engine: '3d', score: e.score, bulls: e.bulls, day: e.day, tomorrowBoss: e.tomorrowBoss, complete: e.complete, caught: e.caught });
  const finish2d = (r: RunResult) => finish({ lacos: r.hits, perfects: r.perfects, bestStreak: r.combo, level: r.level, shot: null, engine: '2d', score: r.hits });

  const pos = res?.hoodPos || 0;
  const text = () => {
    const l = run?.lacos ?? 0;
    if (run?.bulls) {
      const boss = run.bulls[run.bulls.length - 1];
      const brag = boss?.caught ? `Lacei o ${boss.name}` : run.caught ? `Lacei ${run.caught} ${run.caught === 1 ? 'boi' : 'bois'}` : 'Tentei laçar';
      return `🐂 Laço na Barragem ${dayLabel(run.day!)}\n${squares(run.bulls)} ${run.score} pts\n${brag}${hood ? ` pelo ${hood}` : ''}${curral.horse.trim() ? ` com o ${curral.horse.trim()}` : ''}. Duvido você bater!${pos > 1 ? ` O ${hood} tá em ${pos}º, ajuda a subir.` : ''}`;
    }
    const head = `🐂 Laço na Barragem de Sobradinho: lacei ${l} ${l === 1 ? 'boi' : 'bois'}${hood ? ` pelo ${hood}` : ''}.`;
    const mid = pos ? (pos === 1 ? ` O ${hood} lidera a tabela. Ajuda a segurar!` : ` O ${hood} tá em ${pos}º. Ajuda a subir!`) : ' Ajuda o seu bairro a subir na tabela!';
    return head + mid;
  };
  const getLink = async () => link || (await shortLink({ t: 'laco', n: who, h: hood, l: run?.lacos ?? 0, pos: pos || undefined, s: run?.bulls ? run.score : undefined, d: run?.bulls && run.day ? dayNumber(run.day) : undefined }));
  const share = async () => {
    haptic('pop');
    const f = file ?? (cardP.current ? await cardP.current : null); const url = await getLink();
    const r = await nativeShare({ text: text(), url, file: f ?? undefined, surface: 'laco-card', hood });
    if (r === 'shared' || r === 'copied') setShared(true);
    if (r === 'failed' && f) { downloadFile(f); setNote('Imagem salva. Poste no seu status!'); }
    else if (r === 'copied') setNote('Copiado! Cole no WhatsApp.');
  };
  const wa = async () => { haptic('pop'); const url = await getLink(); setShared(true); openWhatsApp(text(), url, 'laco-whatsapp', hood); };

  const close = () => { if (phase === 'result' && run && run.lacos > 0 && !shared) setExit(true); else onClose(); };
  const saveName = (v: string) => { setName(v); };
  const commitName = () => { saveGuest({ name: first, hood }); if (run && first.length >= 2) void submitLaco(first, hood, 0, 0); };

  const beat = friend && run ? (friend.s && run.bulls
    ? (run.score > friend.s ? `Você ganhou de ${friend.n || 'seu amigo'}! (${run.score} a ${friend.s}) 🏆` : run.score === friend.s ? `Empate com ${friend.n || 'seu amigo'}. Joga de novo pra desempatar.` : `${friend.n || 'Seu amigo'} ainda ganha: ${friend.s} a ${run.score}. Revanche?`)
    : (run.lacos > friend.l ? `Você ganhou de ${friend.n || 'seu amigo'}! (${run.lacos} a ${friend.l}) 🏆` : run.lacos === friend.l ? `Empate com ${friend.n || 'seu amigo'}. Joga de novo pra desempatar.` : `${friend.n || 'Seu amigo'} ainda ganha: ${friend.l} a ${run.lacos}. Revanche?`)) : null;
  const mine = table?.findIndex((t) => t.hood === hood) ?? -1;

const actions = run ? (
        <>
          <button onClick={share} disabled={!file && !cardP.current} className="mt-4 w-full min-h-[60px] rounded-2xl bg-blue-600 text-white text-[18px] font-extrabold flex items-center justify-center gap-2 active:scale-[.98] disabled:opacity-60"><Share2 className="w-6 h-6" /> {beat && friend?.n ? `Responder ${friend.n}` : 'Desafiar alguém'}</button>
          <div className="grid grid-cols-2 gap-2 mt-2">
            <button onClick={wa} className="h-12 rounded-2xl bg-[#25D366] text-zinc-950 text-[15px] font-extrabold flex items-center justify-center gap-2 active:scale-[.98]"><MessageCircle className="w-5 h-5" /> WhatsApp</button>
            <button onClick={() => { if (file) { downloadFile(file); setNote('Imagem salva. Poste no seu status!'); } }} disabled={!file} className="h-12 rounded-2xl bg-zinc-100 text-[15px] font-bold flex items-center justify-center gap-2 active:bg-zinc-200 disabled:opacity-50"><Download className="w-5 h-5" /> Salvar</button>
          </div>
          {note && <p className="text-[14px] font-semibold text-emerald-700 mt-2" role="status">{note}</p>}
          <button onClick={() => start()} className="mt-3 w-full h-14 rounded-2xl bg-[#0B1F4D] text-white text-[17px] font-extrabold flex items-center justify-center gap-2 active:scale-[.98]"><RotateCcw className="w-5 h-5" /> Jogar de novo</button>
          <a href={praca} onClick={() => track('porta', { surface: 'fim-jogo', p: 'praca' })} className="mt-3 flex items-center gap-3 min-h-[76px] rounded-2xl bg-[#FF7A1A] text-[#2A1000] px-4 py-3 active:scale-[.98] transition-transform"><span className="flex-1"><span className="block text-[19px] font-extrabold leading-tight">Agora leva o cavalo pra praça</span><span className="block text-[15px] font-semibold leading-snug">Tem boi solto lá, e você vê quem mais tá jogando.</span></span><ArrowRight className="w-6 h-6 shrink-0" /></a>
        </>
      ) : null;
  return (
    <div className="fixed inset-0 z-[100] mx-auto max-w-md text-zinc-900 overflow-y-auto bg-white"
      style={{ height: '100dvh', paddingTop: 'env(safe-area-inset-top, 0px)', paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 20px)' }} role="dialog" aria-label="Laço na Barragem">
      <div className="px-5 pt-4 flex items-center justify-between relative z-10">
        <span className="h-8 px-3 rounded-full bg-blue-600 text-white text-[13px] font-extrabold inline-flex items-center gap-1.5">🐂 Laço na Barragem <span className="px-1.5 py-0.5 rounded bg-white/20 text-[10px] tracking-wider">BETA</span></span>
        <button onClick={() => { haptic(); close(); }} aria-label="Fechar" className="w-11 h-11 rounded-full bg-zinc-100 flex items-center justify-center active:bg-zinc-200"><X className="w-6 h-6" /></button>
      </div>

      {phase === 'intro' && (
        <div>
          <div className="absolute inset-x-0 top-0 h-[300px] overflow-hidden" style={{ background: 'linear-gradient(180deg,rgba(4,30,120,.62) 0%,rgba(4,30,120,0) 34%,rgba(4,30,120,.82) 100%), url(/img/barragem-capa.jpg) 60% 40%/cover' }}>
            <div className="absolute left-5 right-5 bottom-[84px] text-white"><p className="text-[12px] font-extrabold tracking-[0.3em]" style={{ textShadow: '0 2px 10px rgba(0,0,0,.5)' }}>SOBRADINHO · BAHIA</p><h1 className="text-[44px] leading-[0.95] font-extrabold tracking-tight mt-1" style={{ textShadow: '0 4px 24px rgba(0,0,0,.55)' }}>Laço na<br />Barragem</h1></div>
          </div>
        <div className="relative px-5 pb-6 pt-5 rounded-t-[32px] bg-white" style={{ marginTop: 186, boxShadow: '0 -18px 40px -22px rgba(4,30,120,.55)' }}>
          {friend && (
            <div className="mt-3 rounded-2xl bg-blue-50 ring-1 ring-blue-200 p-3 flex items-center gap-3 animate-pop">
              <span className="w-11 h-11 rounded-full bg-blue-600 text-white font-extrabold text-[20px] flex items-center justify-center shrink-0">{(friend.n[0] || '?').toUpperCase()}</span>
              <div className="min-w-0"><p className="text-[15px] font-extrabold leading-tight truncate">{friend.n || 'Um vizinho'}{friend.h ? ` · ${friend.h}` : ''}</p><p className="text-[13px] text-zinc-600">{friend.s ? <>fez <b className="text-blue-700">{friend.s} pontos</b></> : <>laçou <b className="text-blue-700">{friend.l} {friend.l === 1 ? 'boi' : 'bois'}</b></>}. Consegue mais?</p></div>
            </div>
          )}
          <h2 className="text-[34px] leading-[1.04] font-extrabold tracking-tight mt-1 text-[#0B1F4D]">Lace os 5 bois de hoje</h2>
          <p className="text-[16px] text-zinc-600 mt-1.5 leading-snug">São os mesmos pra cidade toda. Amanhã muda.</p>
          <div className="mt-3 flex justify-between">{dayRoster(today).map((b) => { const got = (album[b.id]?.caught ?? 0) > 0; return <span key={b.id} className="w-[19%] text-center"><BullFace b={b} size={58} hidden={b.tier === 5 && !got} className="mx-auto" /><span className="mt-0.5 block text-[12px] font-bold leading-tight text-zinc-600">{b.name}</span></span>; })}</div>
          <button onClick={() => start()} className="mt-4 w-full h-16 rounded-2xl bg-[#FF7A1A] text-[#2A1000] text-[21px] font-extrabold flex items-center justify-center gap-2 active:scale-[.98] transition-transform">{friend ? 'Aceitar o desafio' : 'Jogar'} <ArrowRight className="w-6 h-6" /></button>
          {readDay(today).best > 0 && <p className="mt-2 text-center text-[15px] font-extrabold text-blue-700">Sua melhor de hoje: {readDay(today).best} pontos</p>}
          {cap.can3d && <button onClick={() => { haptic(); setEngine(engine === '3d' ? '2d' : '3d'); }} className="mt-1 w-full h-11 text-[14px] font-bold text-zinc-500">{engine === '3d' ? 'Celular travando? Usar o modo leve' : 'Voltar pro modo 3D da barragem'}</button>}
          {runsDone() > 0 && <>
          {(() => { const pt = patenteOf(readRank()); const nx = nextPatente(readRank()); return (
            <button onClick={() => { haptic(); setAlbumOpen(true); }} className="mt-3 w-full rounded-2xl bg-amber-50 ring-1 ring-amber-200 p-4 flex items-center gap-3 text-left">
              <span className="text-[30px]">{pt.emoji}</span><span className="flex-1"><span className="block text-[17px] font-extrabold">{pt.name}</span><span className="block text-[14px] font-semibold text-zinc-600">{nx ? `Faltam ${nx.left} pontos pra ${nx.p.name}` : 'Patente máxima'}</span></span><span className="text-[15px] font-extrabold text-amber-800">Álbum {albumCaught(album)}/{ROSTER.length}</span>
            </button>); })()}
          <details className="mt-3 rounded-2xl ring-1 ring-zinc-200 p-4">
            <summary className="text-[16px] font-extrabold cursor-pointer">Meu cavalo e meu bairro</summary>
            <input value={curral.horse} onChange={(e) => upCurral({ horse: e.target.value.slice(0, 14) })} maxLength={14} placeholder="Dê um nome ao seu cavalo" aria-label="Nome do cavalo" className="mt-3 w-full h-12 px-3 rounded-xl bg-zinc-50 ring-1 ring-zinc-200 outline-none text-[16px] font-bold focus:ring-2 focus:ring-blue-600" />
            <div className="mt-2 flex gap-2">{HATS.map((h) => { const ok = hatUnlocked(h); return <button key={h.id} onClick={() => ok && upCurral({ hat: h.id })} aria-pressed={curral.hat === h.id} disabled={!ok} className={`flex-1 h-11 rounded-xl text-[13px] font-extrabold ${curral.hat === h.id ? 'bg-blue-600 text-white' : ok ? 'bg-zinc-100' : 'bg-zinc-50 text-zinc-400'}`}>{ok ? '🤠' : '🔒'} {h.name}</button>; })}</div>
            <select value={hood} onChange={(e) => { setHood(e.target.value); saveGuest({ name: first, hood: e.target.value }); }} aria-label="Seu bairro" className="mt-2 w-full h-12 px-3 rounded-xl bg-zinc-50 ring-1 ring-zinc-200 text-[16px] font-bold"><option value="">Escolha seu bairro</option>{HOODS.map((h) => <option key={h}>{h}</option>)}</select>
          </details>
          <div className="mt-4"><WeekBoard mine={hood || undefined} /></div>
          <div className="mt-3"><CopaBoard mine={hood || undefined} title="Geral, desde o começo" /></div>
          </>}
        </div>
        </div>
      )}

      {phase === 'play' && engine === '2d' && <div className="px-4 pt-4 pb-6"><Arena key={key} onDone={finish2d} /></div>}
      {phase === 'play' && engine === '3d' && (
        <React.Suspense fallback={<div className="fixed inset-0 z-[110] bg-white flex items-center justify-center text-[17px] font-extrabold text-[#0B1F4D]">Carregando a barragem…</div>}>
          <Laco3D key={key} quality={cap.quality} skipIntro={runsDone() >= 1} novice={runsDone() === 0} dayKey={today} hatColor={hatColor(curral)} bot={new URLSearchParams(window.location.search).has('autobot')} onLoaded={(ms, ok) => track('game_load', { ms, ok, engine: '3d', surface })} onDone={finish3d} onExit={() => { track('game_quit', { surface, engine: '3d' }, hood); setPhase('intro'); }} />
        </React.Suspense>
      )}

      {phase === 'result' && run && (
        <div className="px-5 pb-6 text-center">
          {run.bulls ? (
            <>
              <p className="mt-4 text-[13px] font-extrabold uppercase tracking-[0.16em] text-blue-600">{run.complete ? (run.score >= 850 ? 'Corrida de ouro!' : 'Corrida limpa!') : (run.caught ?? 0) >= 3 ? 'Boa corrida, vaqueiro!' : (run.caught ?? 0) > 0 ? 'Quase lá, vaqueiro' : 'Não foi dessa vez'}</p>
              <p className="text-[96px] leading-none font-extrabold tracking-tight mt-1 text-[#0B1F4D] animate-pop tabular-nums">{run.score}</p>
              <p className="text-[17px] font-extrabold text-zinc-700">{hood ? `pontos pro ${hood}` : 'pontos'}</p>
              <p className="mt-2 text-[28px] tracking-[0.12em]" aria-label="resultado por boi">{squares(run.bulls)}</p>
              {dayR && <p className="text-[14px] font-bold text-zinc-600">{dayR.tries > 1 && dayR.isBest ? 'Nova melhor de hoje! ' : dayR.tries > 1 ? `Sua melhor de hoje: ${dayR.best}. ` : ''}Tentativa {dayR.tries} de hoje</p>}
              {res && res.added > 0 && <p className="mt-1 text-[14px] font-bold text-emerald-700">+{res.added} laços na tabela do bairro</p>}
              {beat && <p className="mt-3 rounded-2xl bg-blue-50 ring-1 ring-blue-200 px-4 py-3 text-[17px] font-extrabold">{beat}</p>}
              {!hood && (
                <div className="mt-3 rounded-[24px] bg-[#0B1F4D] p-4 text-left text-white animate-pop">
                  <p className="text-[21px] font-extrabold leading-tight">Pra que bairro vão seus {run.bulls ? `${run.score} pontos` : `${run.lacos} laços`}?</p>
                  <div className="mt-3 grid grid-cols-2 gap-2">{HOODS.map((h) => <button key={h} onClick={() => pickHood(h)} className="min-h-[52px] rounded-xl bg-white px-3 text-left text-[16px] font-extrabold leading-tight text-[#0B1F4D] active:scale-[.97]">{h}</button>)}</div>
                </div>
              )}
              {actions}
              <ul className="mt-3 text-left rounded-2xl ring-1 ring-zinc-200 overflow-hidden divide-y divide-zinc-100">
                {run.bulls.map((b, i) => (
                  <li key={i} className="flex items-center gap-3 px-3 py-2.5" style={{ opacity: b.reached ? 1 : 0.45 }}>
                    <BullFace b={ROSTER.find((x) => x.id === b.id)!} size={44} hidden={!b.reached} />
                    <span className="flex-1 min-w-0"><span className="block text-[15px] font-extrabold leading-tight truncate">{b.name}</span><span className="block text-[12px] font-bold text-zinc-500">{TIER_NAME[b.tier]}</span></span>
                    <span className="text-[15px] font-extrabold tabular-nums">{!b.reached ? 'não chegou' : b.caught ? `+${b.pts}` : 'escapou'}</span>
                  </li>
                ))}
              </ul>
              {rk && (() => { const nx = nextPatente(readRank()); return (
                <div className="mt-3 rounded-2xl bg-zinc-50 ring-1 ring-zinc-200 p-3 text-left">
                  <p className="text-[12px] font-extrabold uppercase tracking-wider text-zinc-500">{rk.up ? 'Subiu de patente!' : 'Sua patente'}</p>
                  <p className="text-[20px] font-extrabold mt-0.5">{rk.after.emoji} {rk.after.name}</p>
                  {nx && <><div className="mt-2 h-2.5 rounded-full bg-zinc-200 overflow-hidden"><div className="h-full rounded-full bg-blue-600" style={{ width: `${Math.round(nx.pct * 100)}%` }} /></div><p className="mt-1 text-[13px] font-bold text-zinc-600">Faltam {nx.left} XP pra {nx.p.name}. Cada corrida soma seus pontos.</p></>}
                </div>); })()}
              {alb.length > 0 && (
                <div className="mt-3 rounded-2xl bg-amber-50 ring-1 ring-amber-200 p-3 text-left animate-pop">
                  <p className="text-[12px] font-extrabold uppercase tracking-wider text-amber-700">{alb.length > 1 ? 'Bois novos no álbum' : 'Boi novo no álbum'}</p>
                  {alb.map((a) => <p key={a.id} className="mt-1 text-[15px] font-extrabold"><span style={{ color: RARITY_COLOR[a.rarity] }}>{a.rarity}</span> · {a.name}<span className="block text-[13px] font-semibold text-zinc-600">{a.story}</span></p>)}
                </div>
              )}
              {run.tomorrowBoss && <p className="mt-3 text-[14px] font-extrabold text-zinc-700">Amanhã o dourado é <span className="text-amber-600">{run.tomorrowBoss}</span> 🐂 Volta pra tentar.</p>}
            </>
          ) : (
            <>
              <p className="mt-4 text-[13px] font-extrabold uppercase tracking-[0.16em] text-blue-600">{run.lacos === 0 ? 'Não foi dessa vez' : run.lacos >= 5 ? 'Que partida!' : 'Boa, vaqueiro!'}</p>
              <p className="text-[104px] leading-none font-extrabold tracking-tight mt-1 text-[#0B1F4D] animate-pop">{run.lacos}</p>
              <p className="text-[17px] font-extrabold text-zinc-700">{run.lacos === 1 ? 'laço' : 'laços'}{hood ? ` pro ${hood}` : ''}</p>
              {!hood && (
                <div className="mt-3 rounded-[24px] bg-[#0B1F4D] p-4 text-left text-white animate-pop">
                  <p className="text-[21px] font-extrabold leading-tight">Pra que bairro vão seus {run.bulls ? `${run.score} pontos` : `${run.lacos} laços`}?</p>
                  <div className="mt-3 grid grid-cols-2 gap-2">{HOODS.map((h) => <button key={h} onClick={() => pickHood(h)} className="min-h-[52px] rounded-xl bg-white px-3 text-left text-[16px] font-extrabold leading-tight text-[#0B1F4D] active:scale-[.97]">{h}</button>)}</div>
                </div>
              )}
              {res && res.added > 0 && <p className="mt-1 text-[14px] font-bold text-emerald-700">+{res.added} na tabela do bairro</p>}
            </>
          )}

          {!run.bulls && beat && <p className="mt-3 rounded-2xl bg-blue-50 ring-1 ring-blue-200 px-4 py-3 text-[16px] font-extrabold">{beat}</p>}
          {fresh.length > 0 && (
            <div className="mt-3 rounded-2xl bg-amber-50 ring-1 ring-amber-200 p-3 animate-pop">
              <p className="text-[12px] font-extrabold uppercase tracking-wider text-amber-700">{fresh.length > 1 ? 'Medalhas novas' : 'Medalha nova'}</p>
              <div className="mt-1 flex flex-wrap justify-center gap-2">{fresh.map((m) => <span key={m.id} className="px-3 py-1.5 rounded-full bg-white ring-1 ring-amber-300 text-[14px] font-extrabold">{m.emoji} {m.title}</span>)}</div>
            </div>
          )}
          {next && <p className="mt-3 text-[14px] font-bold text-zinc-600">Próxima medalha: <b className="text-zinc-900">{next.medal.emoji} {next.medal.title}</b> · faltam {next.left} {next.medal.id === 'trinca' || next.medal.id === 'sequencia' || next.medal.id === 'perfeito' ? '' : next.left === 1 ? 'laço' : 'laços'}{next.medal.id === 'trinca' ? ' numa partida' : next.medal.id === 'sequencia' ? ' seguidos' : next.medal.id === 'perfeito' ? ' (acerte no meio)' : ''}</p>}

          {!run.bulls && actions}
          <button onClick={() => { track('porta', { surface: 'jogo-fim' }, hood || undefined); window.location.href = appHome(); }} className="mt-2 w-full h-14 rounded-2xl bg-zinc-100 text-[16px] font-extrabold text-zinc-900 active:bg-zinc-200">Ver o que mais tem em Sobradinho</button>

          {first.length < 2 && (
            <div className="mt-4 text-left rounded-2xl bg-zinc-50 ring-1 ring-zinc-200 p-3">
              <label htmlFor="g-name" className="block text-[12px] font-extrabold uppercase tracking-wider text-zinc-500 mb-1.5">Seu nome na tabela (opcional)</label>
              <input id="g-name" value={name} onChange={(e) => saveName(e.target.value)} onBlur={commitName} maxLength={24} placeholder="Como te chamam?" autoComplete="given-name" className="w-full h-12 px-4 rounded-xl bg-white ring-1 ring-zinc-200 outline-none text-[16px] font-bold focus:ring-2 focus:ring-blue-600" />
            </div>
          )}
          <div className="mt-4 text-left"><WeekBoard mine={hood} tick={tick} /></div>
          <div className="mt-3 text-left"><CopaBoard mine={hood} tick={tick} title="Geral, desde o começo" /></div>
          {mine < 0 && table && <p className="text-[12px] text-zinc-400 text-center mt-2">Sua posição aparece quando a tabela atualizar.</p>}

          <div className="mt-4 rounded-2xl bg-zinc-50 ring-1 ring-zinc-200 p-3 text-left">
            <p className="text-[14px] font-extrabold">Versão beta: me ajuda a melhorar</p>
            {!fb.open && !fb.sent && <button onClick={() => setFb({ ...fb, open: true })} className="mt-2 h-11 px-4 rounded-xl bg-white ring-1 ring-zinc-300 text-[14px] font-extrabold">Dar minha opinião</button>}
            {fb.sent && <p className="mt-1 text-[14px] font-bold text-emerald-700">Valeu! Sua opinião chegou.</p>}
            {fb.open && !fb.sent && (
              <div className="mt-2">
                <div className="flex gap-1.5">{[1, 2, 3, 4, 5].map((n) => <button key={n} onClick={() => setFb({ ...fb, rating: n })} aria-label={`${n} de 5`} className={`w-11 h-11 rounded-xl text-[22px] ${fb.rating >= n ? 'bg-amber-100 ring-2 ring-amber-400' : 'bg-white ring-1 ring-zinc-200 grayscale'}`}>⭐</button>)}</div>
                <textarea value={fb.text} onChange={(e) => setFb({ ...fb, text: e.target.value })} maxLength={400} rows={3} placeholder="O que você gostou? O que não entendeu? O que faltou?" className="mt-2 w-full p-3 rounded-xl bg-white ring-1 ring-zinc-200 outline-none text-[15px] font-semibold focus:ring-2 focus:ring-blue-600" />
                <button onClick={() => { void sendFeedback(fb.rating, fb.text, `laco-${run.engine}-${run.lacos}`); setFb({ ...fb, sent: true, open: false }); }} disabled={!fb.rating && !fb.text.trim()} className="mt-2 h-11 px-5 rounded-xl bg-blue-600 text-white text-[14px] font-extrabold disabled:opacity-50">Enviar</button>
              </div>
            )}
          </div>
        </div>
      )}

      {albumOpen && (
        <div className="fixed inset-0 z-[130] bg-black/50 flex items-end justify-center" role="dialog" aria-label="Álbum de bois" onClick={() => setAlbumOpen(false)}>
          <div className="w-full max-w-md bg-white rounded-t-[28px] p-5 max-h-[86dvh] overflow-y-auto" style={{ paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 20px)' }} onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between"><h3 className="text-[26px] font-extrabold text-[#0B1F4D]">Álbum de bois</h3><button onClick={() => setAlbumOpen(false)} aria-label="Fechar" className="w-10 h-10 rounded-full bg-zinc-100 flex items-center justify-center"><X className="w-5 h-5" /></button></div>
            <p className="text-[14px] font-semibold text-zinc-600 mt-1">{albumCaught(readAlbum())} de {ROSTER.length} laçados. Cada dia solta bois diferentes. O dourado é raro.</p>
            <div className="mt-3 grid grid-cols-3 gap-2">
              {ROSTER.map((b) => { const e = album[b.id]; const got = (e?.caught ?? 0) > 0; return (
                <div key={b.id} className={`rounded-2xl p-2.5 text-center ${got ? 'bg-amber-50 ring-1 ring-amber-200' : 'bg-zinc-50'}`}>
                  <BullFace b={b} size={72} hidden={!got} className="mx-auto" />
                  <p className="mt-1 text-[14px] font-extrabold leading-tight">{got || e ? b.name : '???'}</p>
                  <p className="text-[12px] font-bold" style={{ color: got ? RARITY_COLOR[b.rarity] : '#52525B' }}>{got ? `${b.rarity} · ${e!.best}` : e ? 'escapou' : b.rarity}</p>
                </div>); })}
            </div>
          </div>
        </div>
      )}
      {exit && (
        <div className="fixed inset-0 z-[120] bg-black/50 flex items-end justify-center" role="dialog" aria-label="Antes de sair">
          <div className="w-full max-w-md bg-white rounded-t-[28px] p-6 animate-pop" style={{ paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 20px)' }}>
            <p className="text-[12px] font-extrabold uppercase tracking-[0.14em] text-blue-600">Antes de sair</p>
            <h3 className="text-[26px] leading-tight font-extrabold text-[#0B1F4D] mt-1">{pos > 1 ? `O ${hood} tá em ${pos}º.` : `${hood || 'Seu bairro'} precisa de você.`}<br />Chama a turma!</h3>
            <p className="text-[15px] text-zinc-600 mt-2 leading-snug">Um toque e o convite vai com a imagem do jogo. Cada amigo que laça sobe o seu bairro.</p>
            <button onClick={async () => { setExit(false); await share(); }} className="mt-4 w-full h-14 rounded-2xl bg-blue-600 text-white text-[17px] font-extrabold flex items-center justify-center gap-2"><Share2 className="w-5 h-5" /> Mandar pros amigos</button>
            <button onClick={() => { setExit(false); onClose(); }} className="mt-2 w-full h-12 rounded-2xl text-[15px] font-bold text-zinc-500">Sair mesmo assim</button>
          </div>
        </div>
      )}
    </div>
  );
};
