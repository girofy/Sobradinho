import React, { useEffect, useState } from 'react';
import { Download, MoreVertical, Share, X } from 'lucide-react';
import { haptic } from './ui';
import { celebrate } from './celebrate';

type BIPEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> };

// O navegador avisa cedo que o app pode ser instalado. Guardamos o aviso para usar no botão.
let deferred: BIPEvent | null = null;
const listeners = new Set<() => void>();
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e as BIPEvent; listeners.forEach((l) => l()); });
  window.addEventListener('appinstalled', () => { deferred = null; listeners.forEach((l) => l()); });
}

const K_DISMISS = 'so_install_dismissed';
const isStandalone = () => window.matchMedia?.('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true;
const isIOS = () => /iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const inApp = () => /Instagram|FBAN|FBAV|FB_IAB|TikTok|Snapchat|Line\/|MicroMessenger|WhatsApp/i.test(navigator.userAgent);

const Step: React.FC<{ n: number; children: React.ReactNode }> = ({ n, children }) => (
  <p className="flex items-start gap-3 text-[16px] leading-snug"><span className="w-7 h-7 shrink-0 rounded-full bg-zinc-950 text-white text-[13px] font-extrabold flex items-center justify-center">{n}</span><span className="pt-0.5">{children}</span></p>
);

const HowSheet: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const ios = isIOS();
  return (
    <div className="fixed inset-0 z-[80] bg-black/50 flex items-end animate-fade-in" onClick={onClose}>
      <div className="w-full max-w-md mx-auto bg-white rounded-t-[28px] p-6 space-y-4" style={{ paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 24px)' }} onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Como instalar o app">
        <div className="flex items-center justify-between">
          <h3 className="text-[22px] font-extrabold tracking-tight">Instalar em 3 toques</h3>
          <button onClick={onClose} aria-label="Fechar" className="w-10 h-10 rounded-full bg-zinc-100 flex items-center justify-center"><X className="w-5 h-5" /></button>
        </div>
        {inApp() && (
          <p className="rounded-2xl bg-amber-50 ring-1 ring-amber-200 p-3 text-[15px] leading-snug"><b>Você está dentro de outro app.</b> Toque nos três pontinhos (ou no ícone de compartilhar) e escolha <b>Abrir no navegador</b>. Depois siga os passos abaixo.</p>
        )}
        {ios ? (
          <>
            <Step n={1}>Abra no <b>Safari</b> e toque em <b>Compartilhar</b> <Share className="inline w-5 h-5 -mt-1" /> (embaixo da tela).</Step>
            <Step n={2}>Role e toque em <b>Adicionar à Tela de Início</b>.</Step>
            <Step n={3}>Toque em <b>Adicionar</b>. Pronto, o Sobradinho vira um app.</Step>
          </>
        ) : (
          <>
            <Step n={1}>Toque nos três pontinhos <MoreVertical className="inline w-5 h-5 -mt-1" /> do navegador.</Step>
            <Step n={2}>Toque em <b>Instalar app</b> (ou <b>Adicionar à tela inicial</b>).</Step>
            <Step n={3}>Confirme. Pronto, o Sobradinho vira um app.</Step>
          </>
        )}
        <button onClick={onClose} className="w-full h-14 rounded-2xl bg-zinc-950 text-white text-[17px] font-extrabold">Entendi</button>
      </div>
    </div>
  );
};

/** Cartão grande "Instalar o app". Some sozinho quando o app já está instalado. */
export const InstallCard: React.FC<{ embedded?: boolean }> = ({ embedded = false }) => {
  const [, tick] = useState(0);
  const [how, setHow] = useState(false);
  const [hidden, setHidden] = useState(() => {
    try { return !embedded && Date.now() - Number(localStorage.getItem(K_DISMISS) || 0) < 2 * 24 * 3600 * 1000; } catch { return false; }
  });
  useEffect(() => {
    const l = () => tick((n) => n + 1);
    listeners.add(l);
    return () => { listeners.delete(l); };
  }, []);

  if (hidden || isStandalone()) return null;

  const install = async () => {
    haptic('pop');
    if (!deferred) { setHow(true); return; }
    try {
      await deferred.prompt();
      const choice = await deferred.userChoice;
      deferred = null;
      tick((n) => n + 1);
      if (choice.outcome === 'accepted') celebrate('big');
    } catch { setHow(true); }
  };
  const dismiss = () => { try { localStorage.setItem(K_DISMISS, String(Date.now())); } catch {} setHidden(true); };

  return (
    <>
      <div className={`relative rounded-[26px] bg-zinc-950 text-white p-4 ${embedded ? 'mt-5 w-full text-left' : 'mx-3 mt-3'}`}>
        {!embedded && <button onClick={dismiss} aria-label="Agora não" className="absolute top-2 right-2 w-9 h-9 rounded-full flex items-center justify-center text-white/60 active:bg-white/10"><X className="w-5 h-5" /></button>}
        <p className="text-[13px] font-extrabold uppercase tracking-wider text-amber-300">Melhor no app</p>
        <p className="text-[18px] font-extrabold leading-tight mt-1 pr-8">Instale o Sobradinho no seu celular</p>
        <p className="text-[14px] text-white/70 mt-1 leading-snug">Abre num toque, sem navegador, e você não perde as novidades da cidade.</p>
        <button onClick={install} className="mt-3 h-14 w-full rounded-2xl bg-gradient-to-r from-orange-500 to-amber-400 text-zinc-950 text-[17px] font-extrabold flex items-center justify-center gap-2 active:scale-[.98] transition-transform">
          <Download className="w-5 h-5" /> Instalar o app
        </button>
      </div>
      {how && <HowSheet onClose={() => setHow(false)} />}
    </>
  );
};
