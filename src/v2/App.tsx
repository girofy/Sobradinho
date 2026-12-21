import React, { useEffect } from 'react';
import { Home as HomeIcon, LayoutGrid, Plus, Users } from 'lucide-react';
import { StoreProvider, useStore } from './store';
import { NavProvider, useNav } from './nav';
import type { Route, Tab } from './types';
import { Avatar, haptic } from './ui';
import { Home } from './home/Home';
import { PostDetail } from './home/PostDetail';
import { Composer } from './compose/Composer';
import { Agenda, Antigamente, City, Consulta, EventScreen, Listings, Utility } from './city/City';
import { Notifications, People, SearchScreen, UserScreen } from './people/People';
import { Profile, EditProfile } from './profile/Profile';
import { Settings, SettingsSection } from './profile/Settings';
import { captureReferral } from '../lib/growth';
import { captureQuizFlag } from './quiz/quiz';
import { captureOpenPost, takeOpenPost } from './viral';
import { appHome, captureArrival, readArrival, trackJoinOnce, trackOpen } from './track';
import { Painel } from './Painel';
import { Telao } from './copa/Telao';
const Barragem3D = React.lazy(() => import('./barragem/Barragem3D'));
const Laco3D = React.lazy(() => import('./laco/Laco3D'));
const GameSheetL = React.lazy(() => import('./copa/GameSheet').then((m) => ({ default: m.GameSheet })));
import { Onboarding } from './Onboarding';
import { AuthProvider, useAuth } from './auth';
import { Login } from './Login';
import { Porta, readPorta } from './Porta';
const PracaL = React.lazy(() => import('./praca/Praca'));
import { Logo } from './ui';

const RouteView: React.FC<{ r: Route }> = ({ r }) => {
  switch (r.s) {
    case 'post': return <PostDetail id={r.id} focus={r.focus} />;
    case 'notifs': return <Notifications />;
    case 'search': return <SearchScreen />;
    case 'user': return r.id === 'me' ? <MeRedirect /> : <UserScreen id={r.id} />;
    case 'event': return <EventScreen />;
    case 'edit': return <EditProfile />;
    case 'settings': return <Settings />;
    case 'settings-section': return <SettingsSection id={r.id} />;
    case 'city':
      if (r.id === 'servicos') return <Listings kind="servico" />;
      if (r.id === 'classificados') return <Listings kind="classificado" />;
      if (r.id === 'agenda') return <Agenda />;
      if (r.id === 'utilidade') return <Utility />;
      if (r.id === 'antigamente') return <Antigamente />;
      return <Consulta />;
  }
};

// Tocar no próprio nome leva à aba Perfil.
const MeRedirect: React.FC = () => {
  const { back, setTab } = useNav();
  useEffect(() => { back(); setTab('perfil'); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
};

const BottomNav: React.FC = () => {
  const { tab, setTab, openComposer } = useNav();
  const { me } = useStore();
  const item = (t: Tab, label: string, icon: React.ReactNode) => {
    const on = tab === t;
    return (
      <button onClick={() => { haptic(); if (on) window.scrollTo({ top: 0, behavior: 'smooth' }); else setTab(t); }} aria-label={label} aria-current={on ? 'page' : undefined}
        className={`flex-1 h-full flex flex-col items-center justify-center gap-0.5 ${on ? 'text-zinc-950' : 'text-zinc-400'}`}>
        {icon}
        <span className={`text-[11px] ${on ? 'font-extrabold' : 'font-semibold'}`}>{label}</span>
      </button>
    );
  };
  return (
    <nav className="fixed z-30 left-1/2 -translate-x-1/2 w-[calc(100%-20px)] max-w-[430px] h-[68px] rounded-[26px] glass shadow-[0_10px_40px_-10px_rgba(0,0,0,.25)] ring-1 ring-black/5 flex items-center px-1"
      style={{ bottom: 'calc(env(safe-area-inset-bottom, 0px) + 10px)' }}>
      {item('inicio', 'Início', <HomeIcon className="w-[25px] h-[25px]" strokeWidth={tab === 'inicio' ? 2.6 : 2} />)}
      {item('cidade', 'Cidade', <LayoutGrid className="w-[25px] h-[25px]" strokeWidth={tab === 'cidade' ? 2.6 : 2} />)}
      <div className="flex-1 flex justify-center">
        <button onClick={() => { haptic('pop'); openComposer('texto'); }} aria-label="Publicar"
          className="w-[54px] h-[54px] -mt-1 rounded-[20px] bg-gradient-to-br from-orange-500 to-amber-400 text-white shadow-lg shadow-orange-500/40 flex items-center justify-center active:scale-90 transition-transform">
          <Plus className="w-7 h-7" strokeWidth={3} />
        </button>
      </div>
      {item('pessoas', 'Pessoas', <Users className="w-[25px] h-[25px]" strokeWidth={tab === 'pessoas' ? 2.6 : 2} />)}
      {item('perfil', 'Perfil', <span className={`rounded-full ${tab === 'perfil' ? 'ring-2 ring-zinc-950 ring-offset-1' : ''}`}><Avatar a={me} size={25} /></span>)}
    </nav>
  );
};

const Toast: React.FC = () => {
  const { toast } = useStore();
  if (!toast) return null;
  return (
    <div className="fixed z-[70] left-1/2 -translate-x-1/2 top-3 max-w-[92vw] px-5 py-3 rounded-2xl bg-zinc-950/90 text-white text-[15px] font-semibold shadow-xl animate-pop text-center"
      style={{ marginTop: 'env(safe-area-inset-top, 0px)' }} role="status">{toast}</div>
  );
};

const Shell: React.FC = () => {
  const { tab, stack, push } = useNav();
  const { say, state, me } = useStore();
  useEffect(() => { if (state.onboarded) trackJoinOnce(me.hood); }, [state.onboarded]); // eslint-disable-line react-hooks/exhaustive-deps
  // Link de post recebido no WhatsApp: abre o post assim que a pessoa está dentro (inclusive logo após o cadastro).
  useEffect(() => {
    if (!state.onboarded) return;
    const id = takeOpenPost();
    if (id) push({ s: 'post', id });
  }, [state.onboarded]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const code = captureReferral();
    if (code && state.onboarded) say('Bem-vindo! Um vizinho te chamou pra cá.');
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // No cadastro mostramos só ele: nada do app (nem a barra de baixo) aparece por trás.
  if (!state.onboarded) return <div className="min-h-screen bg-white max-w-md mx-auto relative"><Onboarding /><Toast /></div>;
  return (
    <div className="min-h-screen bg-white max-w-md mx-auto relative">
      <main style={{ paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 96px)' }}>
        {tab === 'inicio' && <Home />}
        {tab === 'cidade' && <City />}
        {tab === 'pessoas' && <People />}
        {tab === 'perfil' && <Profile />}
      </main>
      <BottomNav />
      {stack.map((r, i) => <RouteView key={i} r={r} />)}
      <Composer />
      <Toast />
    </div>
  );
};

captureArrival(); // guarda ?x= (cartão que chegou no link) e ?r= (quem mandou)
captureReferral(); // guarda ?c=CODIGO antes de qualquer tela
captureQuizFlag(); // ?q=1 abre o teste de personalidade
captureOpenPost(); // ?p=ID abre o post que a pessoa recebeu
const PAINEL = typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('painel');
const BARRAGEM = typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('barragem');
const TELAO = typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('copa');
if (!PAINEL && !TELAO && (!BARRAGEM || (new URLSearchParams(window.location.search).get('barragem') === 'laco' && !/[?&](bot|debug|skip)\b/.test(window.location.search)))) trackOpen(); // 1 abertura por visita (inclui quem chega direto no jogo)

const Splash: React.FC<{ error?: boolean; onRetry?: () => void }> = ({ error, onRetry }) => (
  <div className="min-h-screen max-w-md mx-auto flex flex-col items-center justify-center gap-5 bg-white px-8 text-center">
    <span className="w-20 h-20 rounded-[24px] overflow-hidden shadow-xl animate-pop"><Logo /></span>
    {error ? (
      <>
        <p className="text-[17px] font-extrabold">Sem conexão com a cidade</p>
        <p className="text-[15px] text-zinc-500 leading-snug">Confere sua internet e tenta de novo.</p>
        <button onClick={onRetry} className="h-12 px-6 rounded-full bg-zinc-950 text-white font-extrabold">Tentar de novo</button>
      </>
    ) : <p className="text-[15px] text-zinc-400 font-semibold">Carregando Sobradinho…</p>}
  </div>
);

const Loaded: React.FC = () => {
  const { ready, failed, refresh } = useStore();
  if (!ready) return <Splash />;
  if (failed) return <Splash error onRetry={() => refresh(false)} />;
  return <NavProvider><Shell /></NavProvider>;
};

const Gate: React.FC = () => {
  const { session, ready } = useAuth();
  if (!ready) return <Splash />;
  if (!session) return <Login />;
  return <StoreProvider key={session.user.id} userId={session.user.id}><Loaded /></StoreProvider>;
};

export default function AppV2() {
  if (PAINEL) return <Painel />;
  if (TELAO) return <Telao />;
  const porta = readPorta();
  if (porta === 'praca') return <React.Suspense fallback={<div className="fixed inset-0 grid place-items-center bg-[#15122a] text-white text-[18px] font-extrabold">Montando a praça…</div>}><PracaL /></React.Suspense>;
  if (porta === 'jogo') { const pl = readArrival()?.payload; return <React.Suspense fallback={<div className="p-8">Carregando…</div>}><GameSheetL surface="porta" friend={pl?.t === 'laco' ? pl : null} onClose={() => { window.location.href = appHome(); }} /></React.Suspense>; }
  if (porta) return <Porta id={porta} />;
  if (BARRAGEM && new URLSearchParams(window.location.search).get('barragem') === 'laco') { const q = new URLSearchParams(window.location.search); if (!q.has('bot') && !q.has('debug') && !q.has('skip')) return <React.Suspense fallback={<div className="p-8">Carregando…</div>}><GameSheetL surface="link" onClose={() => { window.location.href = appHome(); }} /></React.Suspense>; return <React.Suspense fallback={<div className="p-8">Carregando…</div>}><Laco3D onDone={(r) => { (window as unknown as { __end: unknown }).__end = r; }} onExit={() => { window.location.search = ''; }} bot={q.has('bot')} debug={q.has('debug')} skipIntro={q.has('skip')} dayKey={q.get('day') ?? undefined} /></React.Suspense>; }
  if (BARRAGEM) { const q = new URLSearchParams(window.location.search); return <React.Suspense fallback={<div className="p-8">Carregando…</div>}><Barragem3D onDone={(r) => { (window as unknown as { __end: unknown }).__end = r; }} onExit={() => { window.location.search = ''; }} bot={q.has('bot')} debug={q.has('debug')} quality={q.get('q') === 'low' ? 'low' : 'high'} /></React.Suspense>; }
  return (
    <AuthProvider>
      <Gate />
    </AuthProvider>
  );
}
