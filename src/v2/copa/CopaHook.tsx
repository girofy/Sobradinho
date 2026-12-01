import React, { useEffect, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { haptic } from '../ui';
import { forroOpen } from '../forro/pass';
import { GameSheet } from './GameSheet';
import { readStats } from '../laco/medals';
import { type Payload } from '../track';

export type FriendGame = Extract<Payload, { t: 'laco' }>;

interface Props { name?: string; hood?: string; code?: string; friend?: FriendGame | null; surface: string; autoOpen?: boolean }

/** O jogo na vitrine: um boi, 30 segundos, e o seu bairro soma pontos. */
export const CopaHook: React.FC<Props> = ({ name, hood, code, friend, surface, autoOpen }) => {
  const [open, setOpen] = useState(false);
  const [lacos, setLacos] = useState(() => readStats().total);

  useEffect(() => {
    if (!autoOpen) return;
    try { if (sessionStorage.getItem('so_game_auto')) return; sessionStorage.setItem('so_game_auto', '1'); } catch { /* ok */ }
    setOpen(true);
  }, [autoOpen]);

  if (!forroOpen()) return null;
  return (
    <>
      <section className="relative overflow-hidden rounded-[26px] text-zinc-900 bg-white ring-1 ring-zinc-200 shadow-[0_8px_30px_-12px_rgba(0,0,0,.18)]">
        <div aria-hidden="true" className="absolute -right-6 -top-4 text-[120px] leading-none opacity-15 rotate-[-8deg] select-none">🐂</div>
        <div className="relative px-5 py-5">
          {friend && (
            <div className="mb-3 rounded-2xl bg-blue-50 ring-1 ring-blue-200 p-3 flex items-center gap-3 animate-pop">
              <span className="w-11 h-11 rounded-full bg-blue-600 text-white font-extrabold text-[20px] flex items-center justify-center shrink-0">{(friend.n[0] || '?').toUpperCase()}</span>
              <div className="min-w-0"><p className="text-[15px] font-extrabold leading-tight truncate">{friend.n || 'Um vizinho'}{friend.h ? ` · ${friend.h}` : ''}</p><p className="text-[13px] text-zinc-600">laçou <b className="text-blue-700">{friend.l} {friend.l === 1 ? 'boi' : 'bois'}</b>. Consegue mais?</p></div>
            </div>
          )}
          <p className="text-[12px] font-extrabold uppercase tracking-[0.16em] text-blue-600">Tabela dos bairros · Forró do Vaqueiro</p>
          <h3 className="text-[27px] leading-[1.05] font-extrabold tracking-tight mt-1 text-[#0B1F4D]">Laça o boi na barragem.<br />Seu bairro sobe na tabela.</h3>
          <p className="text-[15px] text-zinc-600 mt-2 leading-snug">Arraste, solte o laço e puxe o boi. Cada laço vale 1 ponto pro seu bairro, pra sempre.</p>
          {lacos > 0 && <p className="mt-2 text-[14px] font-extrabold text-blue-700">Você já tem {lacos} {lacos === 1 ? 'laço' : 'laços'}</p>}
          <button onClick={() => { haptic('pop'); setOpen(true); }} className="mt-4 w-full h-14 rounded-2xl bg-blue-600 text-white text-[17px] font-extrabold flex items-center justify-center gap-2 active:scale-[.98] transition-transform">
            {friend ? 'Aceitar o desafio' : lacos > 0 ? 'Jogar de novo' : 'Jogar agora'} <ArrowRight className="w-5 h-5" />
          </button>
        </div>
      </section>
      {open && <GameSheet initialName={name} initialHood={hood} code={code} friend={friend ? { n: friend.n, h: friend.h, l: friend.l } : null} surface={surface} onClose={() => { setOpen(false); setLacos(readStats().total); }} />}
    </>
  );
};
