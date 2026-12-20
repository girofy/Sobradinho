import React, { useEffect, useState } from 'react';
import { type WeekBoardData, fetchWeek } from './score';

const dm = (iso: string) => iso.split('-').reverse().slice(0, 2).join('/');

/** Bairro contra bairro: a semana vale pontos de verdade e zera sozinha na segunda. Mais jogador no bairro, mais ponto. */
export const WeekBoard: React.FC<{ mine?: string; tick?: number }> = ({ mine, tick = 0 }) => {
  const [data, setData] = useState<WeekBoardData | null>(null);
  useEffect(() => {
    let alive = true;
    const load = () => fetchWeek().then((r) => { if (alive) setData(r); });
    load(); const iv = window.setInterval(load, 20_000);
    return () => { alive = false; window.clearInterval(iv); };
  }, [tick]);
  if (!data) return null;
  const rows = data.hoods; const i = mine ? rows.findIndex((r) => r.hood === mine) : -1;
  const line = rows.length === 0
    ? 'Ninguém pontuou essa semana ainda. Joga uma corrida e leva o seu bairro pro topo.'
    : i === 0 ? `${mine} lidera a semana! Chama a turma pra segurar.`
    : i > 0 ? `${mine} é o ${i + 1}º da semana. Faltam ${rows[i - 1].points - rows[i].points + 1} pontos pra passar o ${rows[i - 1].hood}. Cada vizinho que joga soma pro bairro.`
    : mine ? `${mine} ainda não pontuou essa semana. Seja o primeiro.` : null;
  return (
    <div className="rounded-2xl bg-white ring-1 ring-zinc-200 overflow-hidden">
      <div className="px-4 py-2.5 bg-blue-600 text-white flex items-center justify-between"><p className="text-[13px] font-extrabold tracking-wide">⚔️ Bairro contra bairro</p><p className="text-[11px] font-bold text-white/80">semana de {dm(data.week)} · zera domingo {dm(data.ends)}</p></div>
      <ol>
        {rows.slice(0, 7).map((r, k) => {
          const me = r.hood === mine;
          return (
            <li key={r.hood} className={`flex items-center gap-3 px-4 h-11 border-t border-zinc-100 ${me ? 'bg-[#0B1F4D] text-white' : k % 2 ? 'bg-zinc-50' : 'bg-white'}`}>
              <span className={`w-6 text-[15px] font-extrabold tabular-nums ${me ? 'text-white' : k < 1 ? 'text-blue-600' : 'text-zinc-500'}`}>{k + 1}</span>
              <span className="flex-1 truncate text-[15px] font-extrabold">{r.hood}{me ? ' · você' : ''}</span>
              <span className={`text-[12px] font-bold ${me ? 'text-white/80' : 'text-zinc-400'}`}>{r.players} {r.players === 1 ? 'jogador' : 'jogadores'}</span>
              <span className="w-14 text-right text-[16px] font-extrabold tabular-nums">{r.points.toLocaleString('pt-BR')}</span>
            </li>
          );
        })}
      </ol>
      {line && <p className="px-4 py-3 text-[14px] font-bold text-zinc-700 leading-snug border-t border-zinc-100">{line}</p>}
    </div>
  );
};
