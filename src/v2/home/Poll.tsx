import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Check, Lock, Share2, MessageCircle, Flame, MapPin } from 'lucide-react';
import { useNav } from '../nav';
import { useStore } from '../store';
import { DAILY_UNLOCK_AT, dailyFor, todayKey } from '../data';
import { haptic, shareWithCode } from '../ui';
import { celebrate } from '../celebrate';
import { voteCard, downloadFile } from '../shareCard';
import { inviteCodeFor } from '../../lib/growth';
import { nativeShare, openWhatsApp } from '../shareKit';
import { type Payload, readGuest, saveGuest, shareLink, track } from '../track';
import { HOODS } from '../data';
import { type DailyResults, castDaily, fetchDailyResults, pct, savePendingDaily, verdict, withMyVote } from '../viral';

export interface PollResults {
  /** porcentagem por opção, na mesma ordem das opções */
  pcts: number[];
  total: number;
  /** frase principal ("62% de Sobradinho tá com você") */
  line?: string;
  /** recorte do bairro ("No Centro, 70% votou igual") */
  hoodLine?: string;
}

interface PollViewProps {
  kicker: string;
  question: string;
  options: { id: string; text: string; votes?: number }[];
  myVote?: string;
  unlockAt: number;
  onVote: (id: string) => void;
  big?: boolean;
  /** Se existir, mostra "Defender meu lado" depois do voto (abre o publicar com o argumento). */
  onDefend?: (mine: string) => void;
  /** Resultado pronto (Pergunta do dia). Sem isso, calcula pelos votos das opções quando o banco liberar. */
  results?: PollResults | null;
  /** Link do desafio (leva o meu voto dentro). Sem isso, usa o link comum de convite. */
  challengeLink?: (mine: string) => string;
}

/** Enquete grande: 1 toque pra votar e o resultado aparece na hora. A recompensa vem antes do pedido. */
export const PollView: React.FC<PollViewProps> = ({ kicker, question, options, myVote, unlockAt, onVote, big, onDefend, results, challengeLink }) => {
  const { me, say } = useStore();
  const [busy, setBusy] = useState(false);
  const mine = options.find((o) => o.id === myVote);

  // Enquete de post: o banco só manda os números depois de liberar. Se vierem, mostra.
  const computed: PollResults | null = useMemo(() => {
    if (results !== undefined) return results;
    const sum = options.reduce((n, o) => n + (o.votes ?? 0), 0);
    if (!sum) return null;
    const mineVotes = mine?.votes ?? 0;
    return { pcts: options.map((o) => pct(o.votes ?? 0, sum)), total: sum, line: mine ? `${pct(mineVotes, sum)}% votou igual a você.` : undefined };
  }, [results, options, mine]);

  const shareImage = async () => {
    if (!mine) return;
    setBusy(true);
    haptic('pop');
    try {
      const file = await voteCard({ kicker, question, options: options.map((o) => o.text), mine: mine.text, code: inviteCodeFor(me.name), pcts: computed?.pcts });
      const ok = await shareWithCode(me.name, `${computed?.line ? computed.line + '\n' : ''}"${question}"\nEu votei "${mine.text}". E você?`, say, file, challengeLink?.(mine.text), 'vote-card');
      if (!ok) { downloadFile(file); say('Imagem salva. Poste no seu status!'); }
    } finally { setBusy(false); }
  };

  const shareText = () => shareWithCode(me.name, computed?.line && mine
    ? `"${question}"\nVotei "${mine.text}" e ${computed.line.charAt(0).toLowerCase() + computed.line.slice(1)} Duvido você votar igual:`
    : `"${question}"\nJá votei. Quero ver o que você acha:`, say, undefined, mine ? challengeLink?.(mine.text) : undefined, 'vote-text');

  return (
    <div>
      <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-orange-600">{kicker === 'Treta do dia' ? '🔥 Treta do dia' : kicker}</p>
      <h3 className={`${big ? 'text-[26px] leading-[1.12]' : 'text-[21px] leading-tight'} font-extrabold tracking-tight mt-1.5`}>{question}</h3>
      <div className="mt-4 space-y-2.5">
        {options.map((o, i) => {
          const picked = o.id === myVote;
          const p = myVote && computed ? computed.pcts[i] : undefined;
          return (
            <button
              key={o.id}
              disabled={!!myVote}
              onClick={() => { haptic('success'); celebrate('small'); onVote(o.id); }}
              className={`relative overflow-hidden w-full min-h-[56px] px-5 rounded-2xl text-left text-[17px] font-bold flex items-center justify-between gap-3 transition-all
                ${picked ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/25 scale-[1.01]' : myVote ? 'bg-zinc-100 text-zinc-600' : 'bg-white ring-1 ring-zinc-200 text-zinc-900 active:scale-[.98] active:bg-zinc-50'}`}
            >
              {p !== undefined && (
                <span aria-hidden="true" className={`absolute inset-y-0 left-0 ${picked ? 'bg-white/20' : 'bg-amber-200/70'} transition-[width] duration-700 ease-out`} style={{ width: `${p}%` }} />
              )}
              <span className="relative flex items-center gap-2">{picked && <Check className="w-5 h-5 animate-pop" strokeWidth={3} />}{o.text}</span>
              {p !== undefined && <span className="relative font-extrabold tabular-nums">{p}%</span>}
            </button>
          );
        })}
      </div>

      {myVote && (
        <div className="mt-4 rounded-2xl bg-zinc-950 text-white p-4 animate-pop">
          {computed ? (
            <div>
              <p className="text-[17px] font-extrabold leading-snug">{computed.line ?? 'Voto registrado.'}</p>
              {computed.hoodLine && <p className="text-[14px] text-amber-300 font-bold mt-1 flex items-center gap-1.5"><MapPin className="w-4 h-4 shrink-0" /> {computed.hoodLine}</p>}
              <p className="text-[13px] text-white/60 mt-1">{computed.total} {computed.total === 1 ? 'voto' : 'votos'} até agora. Quanto mais gente, mais o resultado vale.</p>
            </div>
          ) : (
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center shrink-0"><Lock className="w-5 h-5 text-amber-300" /></div>
              <div className="min-w-0">
                <p className="text-[15px] font-extrabold">Voto registrado</p>
                <p className="text-sm text-white/70 leading-snug">O resultado aparece quando {unlockAt} pessoas votarem. Manda pra quem você quer ver a opinião.</p>
              </div>
            </div>
          )}
          <div className="grid grid-cols-2 gap-2 mt-4">
            <button onClick={shareImage} disabled={busy} className="h-12 rounded-xl bg-gradient-to-r from-orange-500 to-amber-400 text-zinc-950 font-extrabold text-[15px] flex items-center justify-center gap-2 active:scale-[.98]">
              <Share2 className="w-5 h-5" /> {busy ? 'Gerando…' : 'Pro status'}
            </button>
            <button onClick={shareText} className="h-12 rounded-xl bg-white/10 font-bold text-[15px] flex items-center justify-center gap-2 active:bg-white/20">
              <MessageCircle className="w-5 h-5" /> Desafiar alguém
            </button>
          </div>
          {onDefend && mine && (
            <button onClick={() => { haptic(); onDefend(mine.text); }} className="mt-2 w-full h-12 rounded-xl bg-white text-zinc-950 font-extrabold text-[15px] flex items-center justify-center gap-2 active:scale-[.98]">
              <Flame className="w-5 h-5 text-orange-500" /> Defender meu lado no feed
            </button>
          )}
        </div>
      )}
    </div>
  );
};

/** Converte o resultado bruto da cidade no que a tela mostra, com o recorte do bairro de quem votou. */
function toView(r: DailyResults, options: string[], mine: string, hood?: string): PollResults {
  const out: PollResults = { pcts: options.map((t) => pct(r.byOption[t] ?? 0, r.total)), total: r.total, line: verdict(mine, r) };
  const h = hood ? r.byHood[hood] : undefined;
  if (hood && h && h.total >= 3) {
    const hp = pct(h.byOption[mine] ?? 0, h.total);
    // bairro rival: o que mais discorda de você (com pelo menos 3 votos)
    let rival = ''; let rivalP = 101;
    for (const [name, v] of Object.entries(r.byHood)) {
      if (name === hood || name === 'Sem bairro' || v.total < 3) continue;
      const p = pct(v.byOption[mine] ?? 0, v.total);
      if (p < rivalP) { rival = name; rivalP = p; }
    }
    out.hoodLine = rival && rivalP + 15 < hp
      ? `${hood}: ${hp}% com você. ${rival} discorda (${rivalP}%).`
      : `${hood}: ${hp}% votou igual a você.`;
  } else if (hood) {
    out.hoodLine = `Você é dos primeiros do ${hood} a votar. Chama o bairro.`;
  }
  return out;
}

/** Busca o resultado do dia e mantém atualizado. Null enquanto não tem (ou se o SQL 05 não foi rodado). */
function useDailyResults(day: string, mine: string | undefined) {
  const [res, setRes] = useState<DailyResults | null>(null);
  const [counted, setCounted] = useState(false);
  const load = useCallback(async () => {
    const r = await fetchDailyResults(day).catch(() => null);
    if (r) { setRes(r); setCounted(true); }
  }, [day]);
  useEffect(() => {
    if (!mine) return;
    setCounted(false);
    // espera o voto chegar no banco antes de buscar
    const t = window.setTimeout(load, 900);
    const iv = window.setInterval(load, 30_000);
    return () => { window.clearTimeout(t); window.clearInterval(iv); };
  }, [mine, load]);
  return { res, counted };
}

export const DailyQuestion: React.FC = () => {
  const { state, actions } = useStore();
  const { openComposer } = useNav();
  const day = todayKey();
  const q = useMemo(() => dailyFor(day), [day]);
  const options = q.options.map((t, i) => ({ id: `d${i}`, text: t }));
  const mineText = state.daily[day];
  const myVote = options.find((o) => o.text === mineText)?.id;
  const hoursLeft = 24 - new Date().getHours();
  const { res, counted } = useDailyResults(day, mineText);
  const results = mineText && res ? toView(withMyVote(res, mineText, state.me.hood, counted && (res.byOption[mineText] ?? 0) > 0), q.options, mineText, state.me.hood) : null;

  return (
    <section className="mx-3 mt-3 rounded-[28px] bg-gradient-to-br from-orange-50 via-amber-50 to-white ring-1 ring-orange-100 p-5 shadow-[0_8px_30px_-12px_rgba(234,88,12,.25)]">
      <div className="flex items-center justify-between mb-3">
        <span className="text-[13px] font-extrabold text-zinc-900 flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-orange-500 animate-pulse" /> Pergunta do dia</span>
        <span className="text-xs font-semibold text-zinc-500">nova em {hoursLeft} h</span>
      </div>
      <PollView big kicker={q.kicker} question={q.q} options={options} myVote={myVote} unlockAt={DAILY_UNLOCK_AT} results={results}
        challengeLink={(mine) => shareLink({ t: 'vote', n: state.me.name.split(' ')[0], h: state.me.hood, q: day, a: mine }, inviteCodeFor(state.me.name))}
        onVote={(id) => { track('vote_daily', { member: true }, state.me.hood); void castDaily(day, options.find((o) => o.id === id)!.text, state.me.hood); actions.voteDaily(day, options.find((o) => o.id === id)!.text); }}
        onDefend={(mine) => openComposer('texto', `${q.kicker}: ${q.q}\nVotei "${mine}" porque `)} />
    </section>
  );
};

/** Pergunta do dia na tela de entrada: vota sem conta, vê a cidade na hora, desafia um amigo e só depois cria a conta. */
export const GuestDailyQuestion: React.FC<{ friend?: Extract<Payload, { t: 'vote' }> | null }> = ({ friend }) => {
  const day = todayKey();
  const q = useMemo(() => dailyFor(day), [day]);
  const [mine, setMine] = useState<string | null>(() => { try { const v = JSON.parse(localStorage.getItem('so_voto_v1') || 'null'); return v?.day === day ? v.opt : null; } catch { return null; } });
  const [res, setRes] = useState<DailyResults | null>(null);
  const [who, setWho] = useState(() => readGuest());
  const [note, setNote] = useState('');

  // O amigo votou na pergunta de hoje? Se foi em outro dia, a gente só mostra a pergunta de hoje.
  const friendPick = friend && friend.q === day && q.options.includes(friend.a) ? friend : null;

  const vote = async (t: string) => {
    haptic('success'); celebrate('small');
    setMine(t);
    savePendingDaily(day, t);
    track('vote_daily', { member: false }, who.hood || undefined);
    try { localStorage.setItem('so_voto_v1', JSON.stringify({ day, opt: t })); } catch { /* ok */ }
    const r = await castDaily(day, t, who.hood);
    if (r) setRes(r); else { try { localStorage.removeItem('so_voto_v1'); } catch { /* ok */ } setMine(null); setFail(true); }
  };
  const [fail, setFail] = useState(false);
  useEffect(() => { if (mine && !res) void fetchDailyResults(day).then(setRes); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const few = !!res && res.total < 10; // com pouco voto, número inteiro: porcentagem de 2 pessoas engana

  const link = () => { saveGuest(who); return shareLink({ t: 'vote', n: who.name.trim().split(' ')[0], h: who.hood, q: day, a: mine ?? '' }); };
  const text = `"${q.q}"\nEu votei "${mine}". Duvido você votar igual:`;
  const send = async () => {
    haptic('pop');
    const r = await nativeShare({ text, url: link(), surface: 'guest-vote', hood: who.hood });
    if (r === 'copied') setNote('Copiado! Cole no WhatsApp.');
  };

  return (
    <div className="rounded-[24px] bg-blue-50 ring-1 ring-blue-100 p-4">
      {friend && (
        <p className="mb-3 rounded-xl bg-white ring-1 ring-orange-200 px-3 py-2 text-[14px] font-bold leading-snug animate-pop">
          {friend.n || 'Um vizinho'}{friend.h ? ` (${friend.h})` : ''} {friendPick ? <>votou <b className="text-orange-700">"{friendPick.a}"</b>. Tu concorda?</> : 'te mandou a pergunta de hoje. Vota aí:'}
        </p>
      )}
      <p className="text-[12px] font-extrabold uppercase tracking-wider text-blue-700 flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-blue-600 animate-pulse" /> Pergunta de hoje · sem cadastro</p>
      <p className="text-[19px] font-extrabold leading-tight mt-1.5">{q.q}</p>
      <div className="mt-3 space-y-2">
        {q.options.map((t) => {
          const picked = t === mine;
          const p = mine && res ? pct(res.byOption[t] ?? 0, res.total) : undefined;
          return (
            <button key={t} disabled={!!mine} onClick={() => vote(t)}
              className={`relative overflow-hidden w-full min-h-[48px] px-4 rounded-xl text-left text-[15px] font-bold flex items-center justify-between gap-2 ${picked ? 'bg-blue-600 text-white' : mine ? 'bg-zinc-100 text-zinc-600' : 'bg-white ring-1 ring-zinc-200 active:scale-[.98]'}`}>
              {p !== undefined && <span aria-hidden="true" className={`absolute inset-y-0 left-0 ${picked ? 'bg-white/20' : 'bg-amber-200/70'} transition-[width] duration-700`} style={{ width: `${p}%` }} />}
              <span className="relative">{picked ? '✓ ' : ''}{t}</span>
              {p !== undefined && <span className="relative font-extrabold tabular-nums">{few ? `${res!.byOption[t] ?? 0} ${(res!.byOption[t] ?? 0) === 1 ? 'voto' : 'votos'}` : `${p}%`}</span>}
            </button>
          );
        })}
      </div>
      {fail && !mine && <p role="alert" className="mt-3 text-[14px] font-bold text-red-700">Seu voto não chegou. Vê a internet e toca de novo.</p>}
      {mine && (
        <div className="mt-3 animate-pop">
          {friendPick && <p className="text-[16px] font-extrabold">{mine === friendPick.a ? `Você e ${friendPick.n || 'seu amigo'} pensam igual. 🤝` : `Você e ${friendPick.n || 'seu amigo'} discordam. 😬 Manda ele defender o lado dele.`}</p>}
          {res && <p className="text-[15px] font-extrabold mt-1">{verdict(mine, res)}</p>}

          <div className="mt-3 rounded-2xl bg-white ring-1 ring-orange-100 p-3">
            <p className="text-[14px] font-extrabold">Desafia um amigo agora</p>
            <div className="grid grid-cols-2 gap-2 mt-2">
              <input value={who.name} onChange={(e) => setWho({ ...who, name: e.target.value })} maxLength={24} placeholder="Seu nome" aria-label="Seu primeiro nome" className="h-11 px-3 rounded-xl bg-zinc-100 outline-none text-[15px] font-semibold focus:ring-2 focus:ring-blue-600" />
              <select value={who.hood} onChange={(e) => setWho({ ...who, hood: e.target.value })} aria-label="Seu bairro" className="h-11 px-2 rounded-xl bg-zinc-100 outline-none text-[15px] font-semibold focus:ring-2 focus:ring-blue-600">
                <option value="">Bairro</option>
                {HOODS.map((h) => <option key={h} value={h}>{h}</option>)}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2 mt-2">
              <button onClick={send} className="h-12 rounded-xl bg-gradient-to-r from-orange-500 to-amber-400 text-zinc-950 font-extrabold text-[15px] flex items-center justify-center gap-2 active:scale-[.98]"><Share2 className="w-4 h-4" /> Mandar</button>
              <button onClick={() => { haptic('pop'); openWhatsApp(text, link(), 'guest-vote', who.hood); }} className="h-12 rounded-xl bg-[#25D366] text-zinc-950 font-extrabold text-[15px] flex items-center justify-center gap-2 active:scale-[.98]"><MessageCircle className="w-4 h-4" /> WhatsApp</button>
            </div>
            {note && <p className="text-[13px] font-semibold text-emerald-700 mt-2" role="status">{note}</p>}
          </div>

<p className="mt-3 text-[14px] font-bold text-zinc-600 text-center">Amanhã tem pergunta nova.</p>
        </div>
      )}
    </div>
  );
};
