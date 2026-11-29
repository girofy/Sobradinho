import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, Check, Download, MessageCircle, Pencil, Share2, X } from 'lucide-react';
import { FEATURED_EVENT, countdownLabel } from '../../data/event';
import { HOODS } from '../data';
import { haptic } from '../ui';
import { celebrate } from '../celebrate';
import { downloadFile, passCard } from '../shareCard';
import { nativeShare, openWhatsApp } from '../shareKit';
import { shareLink, track } from '../track';
import { HoodBoard } from './HoodBoard';
import { type Pass, boardLine, claimPass, daysText, fetchBoard, nights, readPass, savePass } from './pass';

export interface PassSheetProps {
  initialName?: string;
  initialHood?: string;
  /** código de convite de quem já tem conta (vai escondido no link) */
  code?: string;
  /** quem mandou o link, pra lembrar que a turma tá junta */
  friend?: { n: string; h: string } | null;
  surface: string;
  onClose: () => void;
  /** só pra quem ainda não tem conta */
  onSignup?: () => void;
}

const monthShort = () => (FEATURED_EVENT.date ? new Date(FEATURED_EVENT.date).toLocaleDateString('pt-BR', { month: 'short', timeZone: 'America/Bahia' }).replace('.', '') : 'nov');

async function render(p: Pass): Promise<File> {
  return passCard({
    name: p.name, hood: p.hood, seq: p.seq, total: p.total, month: monthShort(), edition: FEATURED_EVENT.edition,
    nights: nights().map((n) => ({ short: n.short, day: n.day, on: !!(p.days & n.bit) })),
  });
}

export const PassSheet: React.FC<PassSheetProps> = ({ initialName = '', initialHood = '', code, friend, surface, onClose, onSignup }) => {
  const existing = useRef(readPass()).current;
  const [name, setName] = useState(existing?.name || initialName);
  const [hood, setHood] = useState(existing?.hood || initialHood);
  const [days, setDays] = useState(existing ? existing.days : 7);
  const [pass, setPass] = useState<Pass | null>(existing);
  const [editing, setEditing] = useState(!existing);
  const [file, setFile] = useState<File | null>(null);
  const [img, setImg] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const [tick, setTick] = useState(0);
  const [pitch, setPitch] = useState('');

  useEffect(() => { track('pass_open', { surface }); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ingresso que já existe: desenha de novo pra mostrar e compartilhar
  useEffect(() => {
    if (!pass || file) return;
    let alive = true;
    render(pass).then((f) => { if (alive) { setFile(f); setImg(URL.createObjectURL(f)); } });
    return () => { alive = false; };
  }, [pass]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { if (img) URL.revokeObjectURL(img); }, [img]);

  const first = (name.trim().split(/\s+/)[0] || '').slice(0, 24);
  const canMake = first.length >= 2 && !!hood && !busy;

  const make = async () => {
    if (!canMake) return;
    setBusy(true); haptic('pop'); setNote('');
    try {
      const got = await claimPass(first, hood, days);
      const p: Pass = { name: first, hood, days, seq: got.seq ?? pass?.seq ?? null, total: got.total ?? pass?.total ?? null, at: Date.now() };
      savePass(p);
      const f = await render(p);
      if (img) URL.revokeObjectURL(img);
      setFile(f); setImg(URL.createObjectURL(f)); setPass(p); setEditing(false); setTick((t) => t + 1);
      const rows = await fetchBoard();
      setPitch(rows ? boardLine(rows, hood) ?? '' : '');
      track('pass', { days, seq: p.seq ?? 0 }, hood);
      haptic('success'); celebrate('big');
    } finally { setBusy(false); }
  };

  const textFor = (p: Pass) => `Fiz meu ingresso do Forró do Vaqueiro (${daysText(p.days)}). ${pitch ? pitch + ' ' : ''}Faz o seu em 10 segundos e vê quem do seu bairro vai:`;
  const linkFor = (p: Pass) => shareLink({ t: 'pass', n: p.name, h: p.hood, d: p.days, s: p.seq ?? undefined }, code);

  const share = async () => {
    if (!pass || !file) return;
    haptic('pop');
    const r = await nativeShare({ text: textFor(pass), url: linkFor(pass), file, surface: 'pass-card', hood: pass.hood });
    if (r === 'failed') { downloadFile(file); setNote('Imagem salva. Poste no seu status!'); }
    else if (r === 'copied') setNote('Copiado! Cole no WhatsApp.');
  };
  const wa = () => { if (pass) { haptic('pop'); openWhatsApp(textFor(pass), linkFor(pass), 'pass-whatsapp', pass.hood); } };
  const save = () => { if (file) { downloadFile(file); setNote('Imagem salva. Poste no seu status!'); } };

  const chip = (on: boolean) => `h-11 px-4 rounded-full text-[15px] font-extrabold transition-colors ${on ? 'bg-blue-600 text-white' : 'bg-zinc-100 text-zinc-800 ring-1 ring-zinc-200 active:bg-zinc-200'}`;

  return (
    <div className="fixed inset-0 z-[100] mx-auto max-w-md text-zinc-900 overflow-y-auto bg-white"
      style={{ height: '100dvh', paddingTop: 'env(safe-area-inset-top, 0px)', paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 20px)' }} role="dialog" aria-label="Ingresso do Forró do Vaqueiro">
      <div className="px-5 pt-4 flex items-center justify-between">
        <span className="h-8 px-3 rounded-full bg-amber-300 text-zinc-950 text-[13px] font-extrabold inline-flex items-center">{countdownLabel()}</span>
        <button onClick={() => { haptic(); onClose(); }} aria-label="Fechar" className="w-11 h-11 rounded-full bg-zinc-100 flex items-center justify-center active:bg-zinc-200"><X className="w-6 h-6" /></button>
      </div>

      {editing ? (
        <div className="px-5 pb-6">
          <p className="mt-3 text-[12px] font-extrabold uppercase tracking-[0.16em] text-blue-600">{FEATURED_EVENT.edition} · Forró do Vaqueiro</p>
          <h2 className="text-[34px] leading-[1.04] font-extrabold tracking-tight mt-1">Faz o seu ingresso.</h2>
          <p className="text-[16px] text-zinc-600 mt-2 leading-snug">
            {friend ? <><b className="text-zinc-900">{friend.n}</b> ({friend.h}) já fez o dele. Leva 10 segundos, sem cadastro, e vira um cartão pra mandar no grupo.</> : 'Leva 10 segundos, sem cadastro, e vira um cartão pra mandar no grupo e no status.'}
          </p>

          <label htmlFor="pass-name" className="block text-[12px] font-extrabold uppercase tracking-wider text-zinc-500 mt-6 mb-1.5">Seu primeiro nome</label>
          <input id="pass-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={24} placeholder="Como te chamam?" autoComplete="given-name"
            className="w-full h-14 px-4 rounded-2xl bg-zinc-100 text-zinc-950 outline-none text-[18px] font-bold focus:ring-4 focus:ring-orange-300" />

          <p className="text-[12px] font-extrabold uppercase tracking-wider text-zinc-500 mt-5 mb-2">Seu bairro (vale ponto pro placar)</p>
          <div className="flex flex-wrap gap-2">
            {HOODS.map((h) => <button key={h} onClick={() => { haptic(); setHood(h); }} aria-pressed={hood === h} className={chip(hood === h)}>{h}</button>)}
          </div>

          <p className="text-[12px] font-extrabold uppercase tracking-wider text-zinc-500 mt-5 mb-2">Quais noites?</p>
          <div className="grid grid-cols-3 gap-2">
            {nights().map((n) => {
              const on = !!(days & n.bit);
              return (
                <button key={n.bit} onClick={() => { haptic(); setDays(days ^ n.bit); }} aria-pressed={on}
                  className={`h-[76px] rounded-2xl flex flex-col items-center justify-center transition-colors ${on ? 'bg-orange-500 text-white' : 'bg-white text-zinc-400 ring-1 ring-dashed ring-zinc-300'}`}>
                  <span className="text-[13px] font-extrabold tracking-wider">{n.short}</span>
                  <span className="text-[26px] leading-none font-extrabold">{n.day}</span>
                </button>
              );
            })}
          </div>

          <button onClick={make} disabled={!canMake}
            className="mt-7 w-full h-16 rounded-2xl bg-blue-600 text-white text-[19px] font-extrabold flex items-center justify-center gap-2 active:scale-[.98] transition-transform disabled:opacity-45">
            {busy ? 'Imprimindo…' : <>Gerar meu ingresso <ArrowRight className="w-6 h-6" /></>}
          </button>
          <p className="text-[12px] text-zinc-400 text-center mt-3 leading-snug">Só o primeiro nome vai no ingresso. Nada é publicado no app.</p>
        </div>
      ) : (
        <div className="px-5 pb-6">
          <div className="mt-3 mx-auto w-[78%] rounded-[22px] overflow-hidden shadow-xl shadow-zinc-300/70 ring-1 ring-zinc-200 bg-zinc-50 animate-pop" style={{ aspectRatio: '9 / 16' }}>
            {img ? <img src={img} alt={`Ingresso de ${pass?.name} do bairro ${pass?.hood} para o Forró do Vaqueiro`} className="w-full h-full object-cover" /> : <div className="w-full h-full animate-pulse bg-white/10" />}
          </div>
          <h2 className="text-[26px] leading-tight font-extrabold tracking-tight mt-5 text-center">Tá dentro, {pass?.name}! 🤠</h2>
          <p className="text-[15px] text-zinc-600 text-center mt-1 leading-snug">Agora é o que importa: <b className="text-zinc-900">quem do {pass?.hood} ainda não fez o dele?</b> Manda no grupo da rua, da família e do trabalho.</p>

          <button onClick={share} disabled={!file} className="mt-4 w-full min-h-[60px] rounded-2xl bg-blue-600 text-white text-[18px] font-extrabold flex items-center justify-center gap-2 active:scale-[.98] transition-transform disabled:opacity-50">
            <Share2 className="w-6 h-6" /> Mandar meu ingresso
          </button>
          <div className="grid grid-cols-2 gap-2 mt-2">
            <button onClick={wa} className="h-12 rounded-2xl bg-[#25D366] text-zinc-950 text-[15px] font-extrabold flex items-center justify-center gap-2 active:scale-[.98]"><MessageCircle className="w-5 h-5" /> WhatsApp</button>
            <button onClick={save} disabled={!file} className="h-12 rounded-2xl bg-zinc-100 text-[15px] font-bold flex items-center justify-center gap-2 active:bg-zinc-200 disabled:opacity-50"><Download className="w-5 h-5" /> Salvar</button>
          </div>
          {note && <p className="text-[14px] font-semibold text-emerald-700 text-center mt-2 flex items-center justify-center gap-1.5" role="status"><Check className="w-4 h-4" /> {note}</p>}

          <div className="mt-5"><HoodBoard mine={pass?.hood} tick={tick} /></div>

          {onSignup ? (
            <button onClick={() => { haptic('pop'); onClose(); onSignup(); }} className="mt-5 w-full h-14 rounded-2xl bg-zinc-950 text-white text-[17px] font-extrabold flex items-center justify-center gap-2 active:scale-[.98]">
              Criar conta e guardar meu ingresso <ArrowRight className="w-5 h-5" />
            </button>
          ) : (
            <button onClick={() => { haptic(); onClose(); }} className="mt-5 w-full h-14 rounded-2xl bg-zinc-950 text-white text-[17px] font-extrabold active:scale-[.98]">Concluir</button>
          )}
          <button onClick={() => { haptic(); setEditing(true); }} className="mt-2 w-full h-11 rounded-2xl text-[14px] font-bold text-zinc-500 flex items-center justify-center gap-1.5"><Pencil className="w-4 h-4" /> Mudar nome, bairro ou noites</button>
        </div>
      )}
    </div>
  );
};
