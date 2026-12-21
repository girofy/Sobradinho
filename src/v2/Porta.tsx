// Portas: cada módulo com endereço próprio (/jogo, /quiz, /voto, /telefones), sem login e sem depender dos outros.
import React from 'react';
import { ArrowRight, Phone, Share2 } from 'lucide-react';
import { UTILITY } from './data';
import { haptic } from './ui';
import { GuestDailyQuestion } from './home/Poll';
import { Quiz } from './quiz/Quiz';
import { TYPES, type TypeKey } from './quiz/quiz';
import { nativeShare } from './shareKit';
import { appHome, readArrival, track } from './track';

export type PortaId = 'jogo' | 'praca' | 'quiz' | 'voto' | 'telefones';
const IDS: PortaId[] = ['jogo', 'praca', 'quiz', 'voto', 'telefones'];
/** O Worker marca a porta no HTML; ?porta= serve pra testar em qualquer endereço. */
export function readPorta(): PortaId | null {
  if (typeof window === 'undefined') return null;
  const p = (window as unknown as { __PORTA?: string }).__PORTA ?? new URLSearchParams(window.location.search).get('porta');
  return IDS.includes(p as PortaId) ? (p as PortaId) : null;
}
const site = () => (window.location.hostname === 'sobradinho.online' ? '' : 'https://sobradinho.online');
export const portaUrl = (p: PortaId | 'servicos' | 'criar') => `${site()}/${p}`;
/** Dentro do domínio usa o endereço bonito; fora dele (teste local) usa ?porta=. */
export const goPorta = (p: PortaId) => { track('porta', { surface: 'vitrine', p }); window.location.href = window.location.hostname === 'sobradinho.online' ? `/${p}` : `${appHome()}?porta=${p}`; };

const Topo: React.FC = () => (
  <a href={appHome()} className="flex items-center gap-2 px-5 pt-5 text-[15px] font-extrabold text-[#0B1F4D]"><img src={`${import.meta.env.BASE_URL}img/icon-192.png`} alt="" className="w-8 h-8 rounded-[10px]" /> Sobradinho Online</a>
);
const Mais: React.FC = () => (
  <a href={appHome()} className="mt-6 h-14 rounded-2xl bg-zinc-100 text-[16px] font-extrabold flex items-center justify-center gap-2 active:bg-zinc-200">Ver o que mais tem <ArrowRight className="w-5 h-5" /></a>
);

const Telefones: React.FC = () => {
  const [note, setNote] = React.useState('');
  // a lista vai escrita na mensagem: serve pra quem não abre link e pra quando a internet cai
  const text = `📞 Telefones que salvam\n${UTILITY.flatMap((g) => g.items).map((i) => `${i.label}: *${i.phone}*`).join('\n')}\n\nGuarda essa mensagem.`;
  return (
    <div className="px-5 pb-10">
      <h1 className="mt-6 text-[36px] leading-[1.02] font-extrabold tracking-tight text-[#0B1F4D]">Telefones que salvam</h1>
      <p className="mt-2 text-[17px] text-zinc-600 leading-snug">Toca no número e ele já liga. Manda pra sua mãe, pra sua avó, pro grupo da família.</p>
      <button onClick={async () => { haptic('pop'); const r = await nativeShare({ text, url: 'https://sobradinho.online/telefones', surface: 'telefones' }); if (r === 'copied') setNote('Copiado! Cola no WhatsApp.'); }} className="mt-4 w-full h-14 rounded-2xl bg-[#25D366] text-zinc-950 text-[17px] font-extrabold flex items-center justify-center gap-2 active:scale-[.98]"><Share2 className="w-5 h-5" /> Mandar a lista no zap</button>
      {note && <p role="status" className="mt-2 text-[14px] font-bold text-emerald-700">{note}</p>}
      {UTILITY.map((g) => (
        <section key={g.group}>
          <h2 className="mt-6 mb-2 text-[20px] font-extrabold">{g.group}</h2>
          <div className="space-y-2">
            {g.items.map((i) => (
              <a key={i.label} href={`tel:${i.phone!.replace(/\D/g, '')}`} className="flex items-center gap-3 min-h-[72px] px-4 py-3 rounded-2xl bg-white ring-1 ring-zinc-200 active:bg-zinc-50">
                <span className="flex-1 min-w-0"><span className="block text-[18px] font-extrabold leading-tight">{i.label}</span>{i.note && <span className="block mt-0.5 text-[14px] text-zinc-600 leading-snug">{i.note}</span>}</span>
                <span className="shrink-0 h-12 px-4 rounded-xl bg-blue-600 text-white text-[20px] font-extrabold flex items-center gap-2 tabular-nums"><Phone className="w-5 h-5" /> {i.phone}</span>
              </a>
            ))}
          </div>
        </section>
      ))}
      <p className="mt-6 text-[14px] text-zinc-600 leading-snug">Projeto independente, sem ligação com a prefeitura. Os números da cidade (hospital, água) entram aqui quando forem conferidos.</p>
      <Mais />
    </div>
  );
};

export const Porta: React.FC<{ id: Exclude<PortaId, 'jogo' | 'praca'> }> = ({ id }) => {
  const pl = readArrival()?.payload ?? null;
  if (id === 'quiz') return <Quiz closeLabel="Ver o que mais tem" friend={pl?.t === 'quiz' && pl.k in TYPES ? { n: pl.n, k: pl.k as TypeKey } : null} onClose={() => { window.location.href = appHome(); }} />;
  return (
    <div className="min-h-screen max-w-md mx-auto bg-white text-zinc-900" style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}>
      <Topo />
      {id === 'telefones' ? <Telefones /> : (
        <div className="px-5 pb-10 pt-6"><GuestDailyQuestion friend={pl?.t === 'vote' ? pl : null} /><Mais /></div>
      )}
    </div>
  );
};
