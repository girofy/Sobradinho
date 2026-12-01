import React, { useState } from 'react';
import { ArrowRight, Check, X } from 'lucide-react';
import { slugHandle, useStore } from './store';
import { useAuth } from './auth';
import { HANDLE_HINT, useHandleCheck } from './useHandle';
import { InstallCard } from './install';
import { celebrate } from './celebrate';
import { HOODS } from './data';
import { Photo, haptic } from './ui';
import { readGrowth } from '../lib/growth';

const CityArt: React.FC = () => (
  <svg viewBox="0 0 390 300" className="w-full" aria-hidden="true">
    <defs>
      <linearGradient id="ob-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#FFEDD5" /><stop offset="1" stopColor="#FDBA74" /></linearGradient>
      <linearGradient id="ob-lake" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#2563EB" /><stop offset="1" stopColor="#1E3A8A" /></linearGradient>
    </defs>
    <rect width="390" height="300" fill="url(#ob-sky)" />
    <circle cx="195" cy="178" r="64" fill="#FB923C" />
    <circle cx="195" cy="178" r="44" fill="#FDBA74" opacity=".7" />
    <path d="M0 176 L60 150 L110 162 L170 140 L230 158 L300 136 L390 166 V200 H0z" fill="#C2410C" opacity=".55" />
    <rect y="196" width="390" height="104" fill="url(#ob-lake)" />
    <path d="M30 196 H360 L344 214 H46z" fill="#E5E7EB" />
    {[0, 1, 2].map((i) => <rect key={i} x={140 + i * 6} y={226 + i * 18} width={110 - i * 12} height="4" rx="2" fill="#FDE68A" opacity={0.6 - i * 0.12} />)}
    {[[70, 92, '#2563EB', 0], [300, 70, '#F97316', 0.15], [215, 52, '#0F766E', 0.3], [130, 40, '#7C3AED', 0.45]].map(([x, y, c, d], i) => (
      <g key={i} className="animate-pop" style={{ animationDelay: `${d as number}s`, transformOrigin: `${x}px ${y}px` }}>
        <path d={`M${x} ${(y as number) - 22}c-9 0-16 7-16 15 0 11 16 25 16 25s16-14 16-25c0-8-7-15-16-15z`} fill={c as string} />
        <circle cx={x as number} cy={(y as number) - 8} r="6" fill="#fff" />
      </g>
    ))}
  </svg>
);

export const Onboarding: React.FC = () => {
  const { actions, state } = useStore();
  const [step, setStep] = useState(0);
  const [name, setName] = useState(state.me.name === 'Morador' ? '' : state.me.name);
  const [hood, setHood] = useState('');
  const { session } = useAuth();
  const [handleRaw, setHandleRaw] = useState('');
  const [handleTouched, setHandleTouched] = useState(false);
  // Sugere o @ a partir do nome que a pessoa digita, mas ela pode escolher o dela.
  const suggestion = slugHandle(name.trim().split(/\s+/).slice(0, 2).join('.'));
  const handle = slugHandle(handleTouched ? handleRaw : suggestion || state.me.handle);
  const hs = useHandleCheck(handle, state.me.handle, session?.user.id ?? '');
  const g = readGrowth();
  const next = () => { haptic(); setStep((s) => s + 1); };

  const finish = () => {
    haptic('success');
    celebrate('big');
    const n = name.trim();
    actions.updateMe({ name: n || state.me.name, hood: hood || 'Centro', handle });
    actions.finishOnboarding();
  };

  const dots = (
    <div className="flex justify-center gap-1.5 py-4">
      {[0, 1, 2, 3].map((i) => <span key={i} className={`h-1.5 rounded-full transition-all ${i === step ? 'w-6 bg-zinc-950' : 'w-1.5 bg-zinc-300'}`} />)}
    </div>
  );
  const cta = (label: string, onClick: () => void, disabled = false) => (
    <button onClick={onClick} disabled={disabled} className="w-full h-14 rounded-2xl bg-zinc-950 text-white text-[17px] font-extrabold flex items-center justify-center gap-2 disabled:bg-zinc-200 disabled:text-zinc-400 active:scale-[.98] transition-transform">
      {label} <ArrowRight className="w-5 h-5" />
    </button>
  );

  return (
    <div className="fixed inset-0 mx-auto max-w-md z-[100] bg-white flex flex-col" style={{ height: '100dvh', paddingTop: 'env(safe-area-inset-top, 0px)', paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 16px)' }}>
      {step === 0 && (
        <div key="s0" className="flex-1 flex flex-col animate-fade-in">
          <Photo slot="boas-vindas" alt="Sobradinho ao entardecer" className="w-full h-[300px]" fallback={<CityArt />} />
          <div className="flex-1 px-6 pt-6 flex flex-col">
            {g.referredBy && <p className="self-start mb-3 h-8 px-3 rounded-full bg-blue-50 text-blue-700 text-[13px] font-bold flex items-center">Um vizinho te chamou pra cá</p>}
            <h1 className="text-[38px] leading-[1.02] font-extrabold tracking-tight">Sobradinho,<br />num lugar só.</h1>
            <p className="text-[17px] text-zinc-600 mt-3 leading-snug">O que tá rolando, quem resolve, o que vender e o que a cidade quer. De graça.</p>
            <div className="mt-5 flex items-center gap-3 rounded-2xl bg-amber-50 ring-1 ring-amber-200 p-3">
              <span className="text-[34px] leading-none" aria-hidden="true">🏘️</span>
              <p className="text-[15px] leading-snug"><b>Seu bairro tem placar.</b> Cada voto seu conta pro seu bairro na Pergunta do dia.</p>
            </div>
            <div className="flex-1" />
            {dots}
            {cta('Entrar na cidade', next)}
          </div>
        </div>
      )}

      {step === 1 && (
        <div key="s1" className="flex-1 px-6 pt-10 flex flex-col animate-fade-in">
          <h2 className="text-[30px] font-extrabold tracking-tight leading-tight">Como te chamam?</h2>
          <p className="text-[16px] text-zinc-500 mt-1">É assim que os vizinhos vão te achar.</p>
          <input autoFocus value={name} onChange={(e) => setName(e.target.value)} maxLength={40} placeholder="Seu nome"
            className="mt-6 h-16 px-5 rounded-2xl bg-zinc-100 outline-none text-[20px] font-bold focus:ring-2 focus:ring-blue-600" />
          <p className="text-[13px] font-extrabold uppercase tracking-wider text-zinc-400 mt-6">Escolha seu @</p>
          <div className="mt-2 h-14 px-4 rounded-2xl bg-zinc-100 flex items-center gap-1 focus-within:ring-2 focus-within:ring-blue-600">
            <span className="text-zinc-400 font-bold text-[18px]">@</span>
            <input value={handle} maxLength={24} autoCapitalize="none" autoCorrect="off" spellCheck={false} aria-label="Seu @"
              onChange={(e) => { setHandleTouched(true); setHandleRaw(slugHandle(e.target.value)); }}
              className="flex-1 min-w-0 bg-transparent outline-none text-[18px] font-bold" />
            {hs === 'free' && <Check className="w-5 h-5 text-emerald-600" />}
            {(hs === 'taken' || hs === 'house') && <X className="w-5 h-5 text-red-500" />}
          </div>
          <p className={`text-[13px] mt-1.5 px-1 ${hs === 'taken' || hs === 'house' ? 'text-red-600' : 'text-zinc-500'}`}>{HANDLE_HINT[hs]}</p>
          <p className="text-[13px] font-extrabold uppercase tracking-wider text-zinc-400 mt-8">Seu bairro</p>
          <div className="flex flex-wrap gap-2 mt-2">
            {HOODS.map((h) => <button key={h} onClick={() => { haptic(); setHood(h); }} className={`h-11 px-4 rounded-full text-[15px] font-bold ${hood === h ? 'bg-orange-500 text-white' : 'bg-zinc-100 text-zinc-700'}`}>{h}</button>)}
          </div>
          <div className="flex-1" />
          {dots}
          {cta('Continuar', next, name.trim().length < 2 || !hood || hs !== 'free')}
        </div>
      )}

      {step === 2 && (
        <div key="s3" className="flex-1 px-6 pt-14 flex flex-col items-center text-center animate-fade-in">
          <div className="animate-pop text-[84px] leading-none" aria-hidden="true">📍</div>
          <h2 className="text-[30px] font-extrabold tracking-tight leading-tight mt-6">Bem-vindo, {name.trim().split(' ')[0]}!</h2>
          <p className="text-[16px] text-zinc-600 mt-2 leading-snug max-w-xs">Agora você representa o {hood || 'seu bairro'}. Cada voto seu entra no placar do bairro.</p>
          <div className="mt-6 w-full rounded-2xl bg-zinc-50 p-4 text-left space-y-2.5">
            {['Vote na Pergunta do dia e veja seu bairro', 'Poste uma foto do seu bairro', 'Desafie alguém da família a votar'].map((t, i) => (
              <p key={t} className="flex items-center gap-3 text-[15px] font-semibold"><span className="w-7 h-7 rounded-full bg-zinc-950 text-white text-[13px] font-extrabold flex items-center justify-center">{i + 1}</span>{t}</p>
            ))}
          </div>
          <InstallCard embedded />
          <div className="flex-1" />
          {dots}
          {cta('Ver a cidade', finish)}
        </div>
      )}
    </div>
  );
};
