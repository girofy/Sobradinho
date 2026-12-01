import React, { useEffect, useState } from 'react';
import { ArrowRight, Download, RotateCcw, Share2 } from 'lucide-react';
import { haptic } from '../ui';
import { celebrate } from '../celebrate';
import { useStore } from '../store';
import { inviteCodeFor } from '../../lib/growth';
import { track } from '../track';
import { QUESTIONS, TYPES, clearQuizFlag, readQuiz, saveQuiz, saveQuizImage, scoreQuiz, shareQuiz, wantsQuiz, type TypeKey } from './quiz';

/** Tela cheia do teste. Não depende de login nem do banco. */
export const Quiz: React.FC<{ onClose: () => void; closeLabel?: string; name?: string; code?: string; friend?: { n: string; k: TypeKey } | null }> = ({ onClose, closeLabel = 'Fechar', name = '', code = '', friend = null }) => {
  const [i, setI] = useState(0);
  const [picks, setPicks] = useState<TypeKey[]>([]);
  const [result, setResult] = useState<TypeKey | null>(null);
  const [who, setWho] = useState(name);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const total = QUESTIONS.length;

  const pick = (k: TypeKey) => {
    haptic('pop');
    const next = [...picks, k];
    setPicks(next);
    if (next.length === total) {
      const r = scoreQuiz(next);
      saveQuiz(r);
      track('quiz_done', { type: r });
      setResult(r);
      haptic('success');
      celebrate('big');
    } else setI(i + 1);
  };
  const again = () => { haptic(); setPicks([]); setI(0); setResult(null); setNote(''); };
  const share = async () => {
    if (!result || busy) return;
    setBusy(true); haptic('pop');
    const r = await shareQuiz(result, who.trim(), code);
    setBusy(false);
    setNote(r === 'copied' ? 'Copiado! Cole no WhatsApp ou no status.' : '');
  };
  const save = async () => {
    if (!result || busy) return;
    setBusy(true);
    try { await saveQuizImage(result, who.trim(), code); setNote('Imagem salva. Poste no seu status!'); } finally { setBusy(false); }
  };

  const shell = 'fixed inset-0 z-[100] mx-auto max-w-md bg-white flex flex-col overflow-y-auto';
  const shellStyle: React.CSSProperties = { height: '100dvh', paddingTop: 'env(safe-area-inset-top, 0px)', paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 16px)' };

  if (result) {
    const t = TYPES[result];
    return (
      <div className={shell} style={shellStyle} role="dialog" aria-label="Resultado do teste">
        <div className={`bg-gradient-to-br ${t.grad} text-white px-6 pt-10 pb-8 text-center`}>
          <p className="text-[13px] font-extrabold uppercase tracking-[0.16em] text-white/80">Você é</p>
          <div className="text-[96px] leading-none mt-3 animate-pop" aria-hidden="true">{t.emoji}</div>
          <h2 className="text-[32px] leading-[1.05] font-extrabold tracking-tight mt-3">{t.title}</h2>
          <p className="text-[16px] leading-snug text-white/90 mt-3">{t.tagline}</p>
          {friend && <p className="mt-4 rounded-2xl bg-black/20 px-4 py-2.5 text-[15px] font-extrabold">{friend.k === result ? `${friend.n || 'Seu amigo'} saiu igual a você. Almas gêmeas. 🤝` : `${friend.n || 'Seu amigo'} é ${TYPES[friend.k].emoji} ${TYPES[friend.k].title}. Vocês são bem diferentes!`}</p>}
        </div>
        <div className="px-6 pt-5 flex-1 flex flex-col">
          <div className="space-y-2">
            {t.traits.map((x) => <p key={x} className="rounded-2xl bg-zinc-100 px-4 py-3 text-[15px] font-bold">✓ {x}</p>)}
          </div>
          <label className="block text-[13px] font-extrabold uppercase tracking-wider text-zinc-400 mt-5 mb-1.5" htmlFor="quiz-name">Seu nome no cartão (opcional)</label>
          <input id="quiz-name" value={who} onChange={(e) => setWho(e.target.value)} maxLength={30} placeholder="Como te chamam?" className="w-full h-12 px-4 rounded-2xl bg-zinc-100 outline-none text-[16px] font-semibold focus:ring-2 focus:ring-blue-600" />
          <button onClick={share} disabled={busy} className="mt-4 h-14 w-full rounded-2xl bg-gradient-to-r from-orange-500 to-amber-400 text-zinc-950 text-[17px] font-extrabold flex items-center justify-center gap-2 active:scale-[.98] transition-transform disabled:opacity-60">
            <Share2 className="w-5 h-5" /> Desafiar a galera no WhatsApp
          </button>
          {note && <p className="text-[14px] font-semibold text-emerald-700 text-center mt-2" role="status">{note}</p>}
          <div className="flex gap-2 mt-2">
            <button onClick={save} disabled={busy} className="flex-1 h-12 rounded-2xl text-[15px] font-bold text-zinc-700 bg-zinc-100 flex items-center justify-center gap-2 active:bg-zinc-200"><Download className="w-4 h-4" /> Salvar imagem</button>
            <button onClick={again} className="flex-1 h-12 rounded-2xl text-[15px] font-bold text-zinc-700 bg-zinc-100 flex items-center justify-center gap-2 active:bg-zinc-200"><RotateCcw className="w-4 h-4" /> Refazer</button>
          </div>
          <div className="flex-1 min-h-4" />
          <button onClick={() => { haptic(); onClose(); }} className="mt-3 h-14 w-full rounded-2xl bg-zinc-950 text-white text-[17px] font-extrabold flex items-center justify-center gap-2 active:scale-[.98]">{closeLabel} <ArrowRight className="w-5 h-5" /></button>
        </div>
      </div>
    );
  }

  const q = QUESTIONS[i];
  return (
    <div className={shell} style={shellStyle} role="dialog" aria-label="Teste: que tipo de sobradinhense é você?">
      <div className="px-6 pt-5">
        <div className="flex items-center gap-3">
          <div className="flex-1 h-2 rounded-full bg-zinc-100 overflow-hidden"><div className="h-full rounded-full bg-gradient-to-r from-orange-500 to-amber-400 transition-all duration-300" style={{ width: `${((i + 1) / total) * 100}%` }} /></div>
          <span className="text-[13px] font-extrabold text-zinc-400">{i + 1}/{total}</span>
          <button onClick={() => { haptic(); onClose(); }} className="h-10 px-2 text-[14px] font-bold text-zinc-500">Sair</button>
        </div>
        <p className="text-[13px] font-extrabold uppercase tracking-[0.14em] text-orange-600 mt-8">Que tipo de sobradinhense é você?</p>
        <h2 key={i} className="text-[28px] leading-[1.1] font-extrabold tracking-tight mt-2 animate-fade-in">{q.q}</h2>
      </div>
      <div key={`o${i}`} className="px-6 mt-6 space-y-3 animate-fade-in">
        {q.a.map((o) => (
          <button key={o.t} onClick={() => pick(o.k)} className="w-full min-h-[60px] px-5 py-3 rounded-2xl bg-white ring-1 ring-zinc-200 text-left text-[17px] font-bold active:scale-[.98] active:bg-zinc-50 transition-transform">{o.t}</button>
        ))}
      </div>
    </div>
  );
};

/** Cartão do teste na tela Início. Abre sozinho quando a pessoa chegou por um link de desafio. */
export const QuizCard: React.FC = () => {
  const { me, say } = useStore();
  const [open, setOpen] = useState(() => wantsQuiz());
  const [done, setDone] = useState<TypeKey | null>(() => readQuiz());
  const code = inviteCodeFor(me.name);
  useEffect(() => { if (open) clearQuizFlag(); }, [open]);

  const t = done ? TYPES[done] : null;
  return (
    <>
      <div className={`mx-3 mt-3 rounded-[26px] p-4 text-white bg-gradient-to-br ${t ? t.grad : 'from-violet-600 to-fuchsia-500'}`}>
        {t ? (
          <>
            <p className="text-[12px] font-extrabold uppercase tracking-wider text-white/80">Seu tipo em Sobradinho</p>
            <p className="text-[22px] font-extrabold leading-tight mt-1">{t.emoji} {t.title}</p>
            <div className="flex gap-2 mt-3">
              <button onClick={async () => { haptic('pop'); const r = await shareQuiz(done!, me.name, code); if (r === 'copied') say('Copiado! Cole no WhatsApp ou no status.'); }} className="flex-1 h-12 rounded-2xl bg-white text-zinc-950 text-[15px] font-extrabold flex items-center justify-center gap-2 active:scale-[.98]"><Share2 className="w-4 h-4" /> Desafiar</button>
              <button onClick={() => { haptic(); setOpen(true); }} className="h-12 px-4 rounded-2xl bg-white/20 text-[15px] font-bold active:bg-white/30">Refazer</button>
            </div>
          </>
        ) : (
          <>
            <p className="text-[12px] font-extrabold uppercase tracking-wider text-white/80">1 minuto · 7 perguntas</p>
            <p className="text-[22px] font-extrabold leading-tight mt-1">Que tipo de sobradinhense é você?</p>
            <p className="text-[14px] text-white/85 mt-1 leading-snug">Descubra e desafie os vizinhos a sair diferente de você.</p>
            <button onClick={() => { haptic('pop'); setOpen(true); }} className="mt-3 h-12 w-full rounded-2xl bg-white text-zinc-950 text-[16px] font-extrabold active:scale-[.98] transition-transform">Fazer o teste</button>
          </>
        )}
      </div>
      {open && <Quiz name={me.name} code={code} onClose={() => { setOpen(false); setDone(readQuiz()); }} />}
    </>
  );
};
