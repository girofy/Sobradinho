import React, { useEffect, useState } from 'react';
import { Trophy } from 'lucide-react';
import { type BoardRow, boardLine, fetchBoard } from './pass';

/** Placar ao vivo: bairro contra bairro. Só aparece com dados reais do banco (nada inventado). */
export const HoodBoard: React.FC<{ mine?: string; tick?: number; dark?: boolean }> = ({ mine, tick = 0, dark }) => {
  const [rows, setRows] = useState<BoardRow[] | null>(null);
  useEffect(() => {
    let alive = true;
    const load = () => fetchBoard().then((r) => { if (alive) setRows(r); });
    load();
    const iv = window.setInterval(load, 20_000);
    return () => { alive = false; window.clearInterval(iv); };
  }, [tick]);

  if (!rows || rows.length === 0) return null;
  const top = rows.slice(0, 5);
  const max = Math.max(1, ...top.map((r) => r.passes));
  const line = mine ? boardLine(rows, mine) : null;
  const total = rows.reduce((n, r) => n + r.passes, 0);
  const tx = dark ? 'text-white' : 'text-zinc-900';
  const sub = dark ? 'text-white/65' : 'text-zinc-500';

  return (
    <div className={`rounded-2xl p-4 ${dark ? 'bg-white/10 ring-1 ring-white/15' : 'bg-zinc-50 ring-1 ring-zinc-200'}`}>
      <div className="flex items-center justify-between">
        <p className={`text-[12px] font-extrabold uppercase tracking-wider flex items-center gap-1.5 ${dark ? 'text-amber-300' : 'text-orange-600'}`}><Trophy className="w-4 h-4" /> Placar dos bairros</p>
        <span className={`text-[12px] font-bold ${sub}`}>{total} ingressos</span>
      </div>
      <ol className="mt-3 space-y-2">
        {top.map((r, i) => {
          const me = r.hood === mine;
          return (
            <li key={r.hood} className="relative h-9 rounded-xl overflow-hidden" style={{ background: dark ? 'rgba(255,255,255,.08)' : '#E4E4E7' }}>
              <span aria-hidden="true" className={`absolute inset-y-0 left-0 rounded-xl transition-[width] duration-700 ${me ? 'bg-orange-500' : 'bg-orange-200'}`} style={{ width: `${Math.max(8, (r.passes / max) * 100)}%` }} />
              <span className="relative h-full px-3 flex items-center justify-between gap-2 text-[14px] font-extrabold">
                <span className={`truncate ${me ? 'text-white' : tx}`}>{i + 1}º {r.hood}{me ? ' · você' : ''}</span>
                <span className={`tabular-nums ${me ? 'text-white' : tx}`}>{r.passes}</span>
              </span>
            </li>
          );
        })}
      </ol>
      {line && <p className={`mt-3 text-[14px] font-bold leading-snug ${tx}`}>{line}</p>}
    </div>
  );
};
