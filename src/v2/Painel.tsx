// Painel dos 3 números. Abra: seu-site/?painel=1  (só mostra contagens, nada de quem fez o quê)
import React, { useEffect, useState } from 'react';
import { type Stats, fetchStats } from './track';
import { HoodBoard } from './forro/HoodBoard';

const pct = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 100) : 0);
const f1 = (n: number) => (Number.isFinite(n) ? (Math.round(n * 100) / 100).toString().replace('.', ',') : '0');

const Big: React.FC<{ title: string; value: string; goal: string; ok: boolean | null; hint: string }> = ({ title, value, goal, ok, hint }) => (
  <div className={`rounded-2xl p-4 ring-1 ${ok === null ? 'bg-zinc-50 ring-zinc-200' : ok ? 'bg-emerald-50 ring-emerald-200' : 'bg-amber-50 ring-amber-200'}`}>
    <p className="text-[12px] font-extrabold uppercase tracking-wider text-zinc-500">{title}</p>
    <p className="text-[40px] leading-none font-extrabold tracking-tight mt-1.5">{value}</p>
    <p className="text-[13px] font-bold mt-2 text-zinc-700">{ok === null ? 'sem dados ainda' : ok ? '✓ ' : '↗ '}meta: {goal}</p>
    <p className="text-[12px] text-zinc-500 mt-1 leading-snug">{hint}</p>
  </div>
);

export const Painel: React.FC = () => {
  const [days, setDays] = useState(7);
  const [st, setSt] = useState<Stats | null | undefined>(undefined);
  useEffect(() => { setSt(undefined); fetchStats(days).then(setSt); }, [days]);

  const perActive = st && st.active > 0 ? st.shares / st.active : 0;
  const conv = st && st.shares > 0 ? st.arrivals / st.shares : 0;
  const d1 = st?.d1 ? pct(st.d1.back, st.d1.cohort) : null;
  const k = perActive * conv;

  return (
    <div className="min-h-screen max-w-md mx-auto bg-white px-4 pt-6 pb-16">
      <p className="text-[12px] font-extrabold uppercase tracking-[0.16em] text-orange-600">Sobradinho Online</p>
      <h1 className="text-[30px] leading-tight font-extrabold tracking-tight">Painel de crescimento</h1>
      <div className="flex gap-2 mt-3">
        {[1, 7, 30].map((d) => <button key={d} onClick={() => setDays(d)} aria-pressed={days === d} className={`h-10 px-4 rounded-full text-[14px] font-extrabold ${days === d ? 'bg-zinc-950 text-white' : 'bg-zinc-100 text-zinc-700'}`}>{d === 1 ? 'Hoje' : `${d} dias`}</button>)}
      </div>

      {st === undefined && <p className="mt-8 text-zinc-500 font-semibold">Carregando…</p>}
      {st === null && (
        <p className="mt-6 rounded-2xl bg-amber-50 ring-1 ring-amber-200 p-4 text-[15px] leading-snug">
          Não consegui ler os números. Rode o arquivo <b>supabase/06_viral.sql</b> no SQL Editor do Supabase (uma vez) e recarregue.
        </p>
      )}

      {st && (
        <>
          <div className="grid grid-cols-1 gap-3 mt-5">
            <Big title="Compartilhamentos por pessoa ativa" value={f1(perActive)} goal="1 ou mais" ok={st.active > 0 ? perActive >= 1 : null} hint={`${st.shares} envios de ${st.active} pessoas que abriram (${st.sharers} mandaram de fato).`} />
            <Big title="Chegaram por link, a cada envio" value={f1(conv)} goal="0,2 (1 a cada 5)" ok={st.shares > 0 ? conv >= 0.2 : null} hint={`${st.arrivals} pessoas novas chegaram pelo link de alguém.`} />
            <Big title="Voltou no dia seguinte" value={d1 === null ? '–' : `${d1}%`} goal="30% ou mais" ok={d1 === null ? null : d1 >= 30} hint={st.d1 ? `${st.d1.back} de ${st.d1.cohort} que entraram nos últimos dias abriram de novo no dia seguinte.` : 'Precisa de pelo menos 1 dia de dados.'} />
          </div>

          <div className={`mt-3 rounded-2xl p-4 ${k >= 1 ? 'bg-emerald-600 text-white' : 'bg-zinc-950 text-white'}`}>
            <p className="text-[12px] font-extrabold uppercase tracking-wider text-white/70">Fator de espalhamento</p>
            <p className="text-[34px] leading-none font-extrabold mt-1">{f1(k)}</p>
            <p className="text-[13px] text-white/80 mt-2 leading-snug">{k >= 1 ? 'Cada pessoa traz mais de uma. O app cresce sozinho.' : 'Abaixo de 1: cada pessoa traz menos de uma. Falta empurrar mais envios por pessoa ou mais gente entrando por link.'}</p>
          </div>

          <div className="grid grid-cols-4 gap-2 mt-3 text-center">
            {[['Abriram', st.active], ['Ingressos', st.passes], ['Contas', st.joins], ['Envios', st.shares]].map(([l, v]) => (
              <div key={l as string} className="rounded-2xl bg-zinc-100 py-3"><p className="text-[22px] font-extrabold leading-none">{v as number}</p><p className="text-[11px] font-bold text-zinc-500 mt-1">{l}</p></div>
            ))}
          </div>

          <h2 className="text-[15px] font-extrabold mt-6 mb-2">Dia a dia</h2>
          <div className="rounded-2xl ring-1 ring-zinc-200 overflow-hidden text-[13px]">
            <div className="grid grid-cols-5 bg-zinc-100 font-extrabold text-zinc-600 px-3 py-2"><span>Dia</span><span className="text-right">Abriram</span><span className="text-right">Envios</span><span className="text-right">Ingr.</span><span className="text-right">Contas</span></div>
            {[...st.series].reverse().map((r) => (
              <div key={r.day} className="grid grid-cols-5 px-3 py-2 border-t border-zinc-100 tabular-nums"><span className="font-bold">{r.day.slice(8)}/{r.day.slice(5, 7)}</span><span className="text-right">{r.open}</span><span className="text-right">{r.share}</span><span className="text-right">{r.pass}</span><span className="text-right">{r.join}</span></div>
            ))}
          </div>
        </>
      )}
      <div className="mt-6"><HoodBoard /></div>
    </div>
  );
};
