import React, { useEffect, useState } from 'react';
import { type HoodPoints, fetchHoodPoints } from './score';

/** Tabela dos bairros, estilo Brasileirão: posição, bairro, laços. Só mostra dados reais. */
export const CopaBoard: React.FC<{ mine?: string; tick?: number; max?: number; title?: string }> = ({ mine, tick = 0, max = 7, title = 'Tabela dos bairros' }) => {
  const [rows, setRows] = useState<HoodPoints[] | null>(null);
  useEffect(() => {
    let alive = true;
    const load = () => fetchHoodPoints().then((r) => { if (alive) setRows(r); });
    load(); const iv = window.setInterval(load, 15_000);
    return () => { alive = false; window.clearInterval(iv); };
  }, [tick]);
  if (!rows || rows.length === 0) return null;
  const i = mine ? rows.findIndex((r) => r.hood === mine) : -1;
  const line = i === 0 ? `${mine} lidera! Segura a liderança.` : i > 0 ? `${mine} é o ${i + 1}º. Faltam ${rows[i - 1].points - rows[i].points + 1} laços pra passar o ${rows[i - 1].hood}.` : mine ? `${mine} ainda não pontuou. Seja o primeiro.` : null;
  const shown = rows.slice(0, max);
  return (
    <div className="rounded-2xl bg-white ring-1 ring-zinc-200 overflow-hidden">
      <div className="px-4 py-2.5 bg-[#0B1F4D] text-white flex items-center justify-between"><p className="text-[13px] font-extrabold tracking-wide">🏆 {title}</p><p className="text-[11px] font-bold text-white/70">laços</p></div>
      <ol>
        {shown.map((r, k) => {
          const me = r.hood === mine;
          return (
            <li key={r.hood} className={`flex items-center gap-3 px-4 h-11 border-t border-zinc-100 ${me ? 'bg-blue-600 text-white' : k % 2 ? 'bg-zinc-50' : 'bg-white'}`}>
              <span className={`w-6 text-[15px] font-extrabold tabular-nums ${me ? 'text-white' : k < 1 ? 'text-blue-600' : 'text-zinc-500'}`}>{k + 1}</span>
              <span className="flex-1 truncate text-[15px] font-extrabold">{r.hood}{me ? ' · você' : ''}</span>
              <span className={`text-[12px] font-bold ${me ? 'text-white/80' : 'text-zinc-400'}`}>{r.players} {r.players === 1 ? 'jogador' : 'jogadores'}</span>
              <span className="w-12 text-right text-[16px] font-extrabold tabular-nums">{r.points.toLocaleString('pt-BR')}</span>
            </li>
          );
        })}
      </ol>
      {line && <p className="px-4 py-3 text-[14px] font-bold text-zinc-700 leading-snug border-t border-zinc-100">{line}</p>}
    </div>
  );
};
