import React, { useEffect, useState } from 'react';
import { ArrowRight, Check } from 'lucide-react';
import { FEATURED_EVENT, countdownLabel, eventRange } from '../../data/event';
import { haptic } from '../ui';
import { type BoardRow, daysText, fetchBoard, forroOpen, nights, readPass } from './pass';
import { PassSheet } from './PassSheet';
import { type Payload } from '../track';

const FLAGS = ['#F97316', '#FBBF24', '#2563EB', '#F43F5E', '#16A34A', '#7C3AED'];

/** Bandeirinhas de São João em SVG: leve e já diz "festa" antes de ler qualquer coisa. */
export const Bunting: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg viewBox="0 0 400 44" preserveAspectRatio="none" className={className} aria-hidden="true">
    <path d="M-10 4 Q100 40 200 4 Q300 40 410 4" fill="none" stroke="#D4D4D8" strokeWidth="1.5" />
    {Array.from({ length: 16 }).map((_, i) => {
      const t = (i + 0.5) / 16;
      const seg = t < 0.5 ? t * 2 : (t - 0.5) * 2;
      const x0 = t < 0.5 ? -10 : 200, x1 = t < 0.5 ? 200 : 410;
      const u = 1 - seg;
      const x = u * u * x0 + 2 * u * seg * ((x0 + x1) / 2) + seg * seg * x1;
      const y = u * u * 4 + 2 * u * seg * 40 + seg * seg * 4;
      return <path key={i} d={`M${x - 9} ${y} L${x + 9} ${y} L${x} ${y + 20}Z`} fill={FLAGS[i % FLAGS.length]} />;
    })}
  </svg>
);

export type FriendPass = Extract<Payload, { t: 'pass' }>;

interface Props {
  name?: string;
  hood?: string;
  code?: string;
  /** quem mandou o link (ingresso de um amigo) */
  friend?: FriendPass | null;
  surface: string;
  onSignup?: () => void;
  /** abre o formulário sozinho (usado quando a pessoa chegou por um ingresso de amigo) */
  autoOpen?: boolean;
}

/** O gancho do Forró: contagem regressiva + "faz o seu ingresso". Some depois do evento. */
export const ForroHook: React.FC<Props> = ({ name, hood, code, friend, surface, onSignup, autoOpen }) => {
  const [open, setOpen] = useState(false);
  const [pass, setPass] = useState(() => readPass());
  const [rows, setRows] = useState<BoardRow[] | null>(null);

  useEffect(() => { fetchBoard().then(setRows); }, [open]);
  useEffect(() => {
    if (!autoOpen) return;
    try { if (sessionStorage.getItem('so_pass_auto')) return; sessionStorage.setItem('so_pass_auto', '1'); } catch { /* ok */ }
    if (!readPass()) setOpen(true);
  }, [autoOpen]);

  if (!forroOpen()) return null;
  const total = rows ? rows.reduce((n, r) => n + r.passes, 0) : 0;
  const days = friend ? nights().filter((n) => friend.d & n.bit) : [];

  return (
    <>
      <section className="relative overflow-hidden rounded-[26px] text-zinc-900 bg-white ring-1 ring-zinc-200 shadow-[0_8px_30px_-12px_rgba(0,0,0,.18)]">
        <Bunting className="absolute top-0 left-0 w-full h-10" />
        <div className="relative px-5 pt-11 pb-5">
          {friend && (
            <div className="mb-4 rounded-2xl bg-blue-50 ring-1 ring-blue-200 p-3 flex items-center gap-3 animate-pop">
              <span className="w-11 h-11 rounded-full bg-blue-600 text-white font-extrabold text-[20px] flex items-center justify-center shrink-0">{(friend.n[0] || '?').toUpperCase()}</span>
              <div className="min-w-0">
                <p className="text-[15px] font-extrabold leading-tight truncate">{friend.n || 'Um vizinho'}{friend.h ? ` · ${friend.h}` : ''}</p>
                <p className="text-[13px] text-zinc-600 leading-tight">vai {daysText(friend.d)}{friend.s ? ` · ingresso nº ${String(friend.s).padStart(4, '0')}` : ''}</p>
                {days.length > 0 && days.length < 3 && <p className="text-[12px] text-orange-600 font-bold mt-0.5">{days.map((d) => d.short).join(' · ')}</p>}
              </div>
            </div>
          )}
          <p className="text-[12px] font-extrabold uppercase tracking-[0.16em] text-blue-600">{FEATURED_EVENT.edition} · {eventRange()}</p>
          <h3 className="text-[28px] leading-[1.05] font-extrabold tracking-tight mt-1 text-[#0B1F4D]">{pass ? <>Seu ingresso tá pronto, {pass.name}.</> : friend ? <>{friend.n} te chamou pro Forró.</> : <>Forró do Vaqueiro<br />começa em breve.</>}</h3>
          <p className="text-[15px] text-zinc-600 mt-2 leading-snug">
            {pass ? 'Quanto mais gente do seu bairro faz o ingresso, mais o seu bairro sobe no placar.' : 'Faz seu ingresso em 10 segundos e descobre quem da sua rua vai. Dá ponto pro seu bairro no placar.'}
          </p>
          <div className="flex items-center gap-2 mt-3 flex-wrap">
            <span className="h-8 px-3 rounded-full bg-amber-300 text-zinc-950 text-[13px] font-extrabold inline-flex items-center">{countdownLabel()}</span>
            {total >= 3 && <span className="h-8 px-3 rounded-full bg-zinc-100 text-zinc-700 text-[13px] font-bold inline-flex items-center">{total} {total === 1 ? 'já vai' : 'já vão'}</span>}
          </div>
          <button onClick={() => { haptic('pop'); setOpen(true); }}
            className="mt-4 w-full h-14 rounded-2xl bg-blue-600 text-white text-[17px] font-extrabold flex items-center justify-center gap-2 active:scale-[.98] transition-transform">
            {pass ? <><Check className="w-5 h-5" /> Ver e mandar meu ingresso</> : <>Fazer meu ingresso <ArrowRight className="w-5 h-5" /></>}
          </button>
        </div>
      </section>
      {open && (
        <PassSheet initialName={name} initialHood={hood} code={code} friend={friend ? { n: friend.n, h: friend.h } : null} surface={surface} onSignup={onSignup}
          onClose={() => { setOpen(false); setPass(readPass()); }} />
      )}
    </>
  );
};
