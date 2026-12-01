// Telão da Copa: abra seu-site/?copa=1 no computador ligado no projetor. Atualiza sozinho.
import React, { useEffect, useMemo, useState } from 'react';
import qrcode from 'qrcode-generator';
import { type HoodPoints, type TopRow, fetchHoodPoints, fetchTop } from './score';
import { Bunting } from '../forro/ForroHook';

const Qr: React.FC<{ url: string }> = ({ url }) => {
  const svg = useMemo(() => { const q = qrcode(0, 'M'); q.addData(url); q.make(); return q.createSvgTag({ cellSize: 6, margin: 2, scalable: true }); }, [url]);
  return <div className="w-full aspect-square bg-white rounded-2xl p-2 [&>svg]:w-full [&>svg]:h-full" dangerouslySetInnerHTML={{ __html: svg }} role="img" aria-label="QR code para jogar" />;
};

export const Telao: React.FC = () => {
  const [hoods, setHoods] = useState<HoodPoints[] | null>(null);
  const [top, setTop] = useState<TopRow[] | null>(null);
  useEffect(() => {
    let alive = true;
    const load = () => { fetchHoodPoints().then((r) => alive && setHoods(r)); fetchTop(8).then((r) => alive && setTop(r)); };
    load(); const iv = window.setInterval(load, 8000);
    return () => { alive = false; window.clearInterval(iv); };
  }, []);
  const url = `${window.location.origin}${import.meta.env.BASE_URL}?r=telao`;
  const hi = Math.max(1, ...(hoods ?? []).map((h) => h.points));

  return (
    <div className="min-h-screen text-zinc-900 bg-white p-6 md:p-10 relative overflow-hidden">
      <Bunting className="absolute top-0 left-0 w-full h-14" />
      <div className="relative max-w-6xl mx-auto pt-12 grid md:grid-cols-[1fr_280px] gap-8">
        <div>
          <p className="text-[18px] font-extrabold uppercase tracking-[0.2em] text-orange-600">Forró do Vaqueiro · Copa Vaquejada</p>
          <h1 className="text-[52px] md:text-[72px] leading-none font-extrabold tracking-tight mt-2">Qual bairro derruba mais boi?</h1>
          <ol className="mt-8 space-y-3">
            {(hoods ?? []).slice(0, 7).map((h, i) => (
              <li key={h.hood} className="relative h-16 md:h-20 rounded-2xl overflow-hidden bg-zinc-100">
                <span className={`absolute inset-y-0 left-0 rounded-2xl transition-[width] duration-1000 ${i === 0 ? 'bg-orange-500' : 'bg-orange-200'}`} style={{ width: `${Math.max(6, (h.points / hi) * 100)}%` }} />
                <span className="relative h-full px-5 flex items-center justify-between text-[26px] md:text-[34px] font-extrabold"><span className={i === 0 ? 'text-white' : ''}>{i + 1}º {h.hood}</span><span className={`tabular-nums ${i === 0 ? 'text-white' : ''}`}>{h.points.toLocaleString('pt-BR')}</span></span>
              </li>
            ))}
            {hoods && hoods.length === 0 && <li className="text-[26px] font-bold text-zinc-500">Ninguém jogou ainda. Seja o primeiro!</li>}
            {!hoods && <li className="text-[22px] font-bold text-zinc-400">Carregando…</li>}
          </ol>
        </div>
        <aside className="space-y-6">
          <div>
            <p className="text-[22px] font-extrabold text-center mb-3">Aponta a câmera e joga</p>
            <div className="ring-1 ring-zinc-200 rounded-2xl"><Qr url={url} /></div>
            <p className="text-center text-[16px] font-bold text-zinc-600 mt-2">{window.location.host}</p>
          </div>
          <div className="rounded-2xl bg-zinc-50 ring-1 ring-zinc-200 p-4">
            <p className="text-[14px] font-extrabold uppercase tracking-wider text-orange-600 mb-2">Melhores vaqueiros</p>
            <ol className="space-y-1.5">
              {(top ?? []).map((r, i) => <li key={`${r.name}${i}`} className="flex items-center justify-between gap-2 text-[18px] font-bold"><span className="truncate">{i + 1}. {r.name} <span className="text-zinc-500 text-[14px]">· {r.hood}</span></span><span className="tabular-nums text-orange-600">{r.best}</span></li>)}
              {top && top.length === 0 && <li className="text-zinc-400">Sem pontuação ainda.</li>}
            </ol>
          </div>
        </aside>
      </div>
    </div>
  );
};
