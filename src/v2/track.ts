// Medição e rastro dos links. Sem isso o crescimento vira achismo.
// Tudo é "joga e esquece": se o banco não tiver a tabela (supabase/06_viral.sql), o app segue normal.
import { apiGet, apiPost } from './api';

const K_DEV = 'so_dev_v1';
const K_ARRIVAL = 'so_arrival_v1';
const K_FIRST = 'so_first_touch_v1';
const K_JOINED = 'so_joined_tracked_v1';
let memDev = '';

export function deviceId(): string {
  try {
    let d = localStorage.getItem(K_DEV);
    if (!d) {
      d = (typeof crypto !== 'undefined' && crypto.randomUUID) ? crypto.randomUUID() : `${Date.now().toString(16)}-${Math.random().toString(16).slice(2)}-${Math.random().toString(16).slice(2)}`;
      localStorage.setItem(K_DEV, d);
    }
    return d;
  } catch {
    return memDev || (memDev = `m-${Date.now().toString(16)}-${Math.random().toString(16).slice(2)}`);
  }
}
/** Pedaço curto do aparelho que vai escondido nos links ("quem mandou"). Não identifica ninguém. */
export const shortRef = () => deviceId().replace(/-/g, '').slice(0, 10);

// ---------- Conteúdo dentro do link ----------
// O cartão que a pessoa recebe (ingresso, voto, tipo do teste) vai codificado no próprio link:
// abre pra qualquer um, sem login e sem servidor.
export type Payload =
  | { t: 'pass'; n: string; h: string; d: number; s?: number }
  | { t: 'vote'; n: string; h: string; q: string; a: string }
  | { t: 'quiz'; n: string; h: string; k: string }
  | { t: 'game'; n: string; h: string; p: number }
  | { t: 'laco'; n: string; h: string; l: number; pos?: number; s?: number; d?: number };

function b64e(s: string) { return btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
function b64d(s: string) { const p = s.replace(/-/g, '+').replace(/_/g, '/'); return decodeURIComponent(escape(atob(p + '==='.slice((p.length + 3) % 4)))); }

const clip = (v: unknown, n: number) => String(v ?? '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, n);

export function encodePayload(p: Payload): string { return b64e(JSON.stringify(p)); }
export function decodePayload(raw: string): Payload | null {
  try {
    const o = JSON.parse(b64d(raw.slice(0, 600)));
    if (o?.t === 'pass') return { t: 'pass', n: clip(o.n, 30), h: clip(o.h, 30), d: Math.max(0, Math.min(7, Number(o.d) || 0)), s: Number(o.s) > 0 ? Number(o.s) : undefined };
    if (o?.t === 'vote') return { t: 'vote', n: clip(o.n, 30), h: clip(o.h, 30), q: clip(o.q, 12), a: clip(o.a, 80) };
    if (o?.t === 'laco') return { t: 'laco', n: clip(o.n, 30), h: clip(o.h, 30), l: Math.max(0, Math.min(9999, Math.round(Number(o.l) || 0))), pos: Number(o.pos) > 0 ? Math.min(99, Math.round(Number(o.pos))) : undefined, s: Number(o.s) > 0 ? Math.min(1000, Math.round(Number(o.s))) : undefined, d: Number(o.d) > 0 ? Math.min(99999, Math.round(Number(o.d))) : undefined };
    if (o?.t === 'game') return { t: 'game', n: clip(o.n, 30), h: clip(o.h, 30), p: Math.max(0, Math.min(20000, Math.round(Number(o.p) || 0))) };
    if (o?.t === 'quiz') return { t: 'quiz', n: clip(o.n, 30), h: clip(o.h, 30), k: clip(o.k, 12) };
  } catch { /* link quebrado: ignora */ }
  return null;
}

/** Casa do app: em sobradinho.online o app mora em /app/ (a raiz é o site); em qualquer outro endereço vale o BASE_URL. */
export const appHome = () => `${window.location.origin}${window.location.hostname === 'sobradinho.online' ? '/app/' : import.meta.env.BASE_URL}`;

/** Link com o cartão dentro, o código de quem convidou (se tiver conta) e o rastro do aparelho. */
export function shareLink(payload?: Payload, code?: string): string {
  const u = new URL(`${window.location.origin}${import.meta.env.BASE_URL}`);
  if (code) u.searchParams.set('c', code);
  u.searchParams.set('r', shortRef());
  if (payload) u.searchParams.set('x', encodePayload(payload));
  return u.toString();
}

// ---------- Chegada por link ----------
export interface Arrival { ref: string | null; payload: Payload | null; at: number }

/** Lê ?x= (cartão) e ?r= (quem mandou) uma vez, guarda e limpa a URL. */
export function captureArrival() {
  try {
    const sh = (window as unknown as { __SHORT?: { payload: unknown; ref: string | null } }).__SHORT;
    if (sh) {
      const pl = decodePayload(encodePayload(sh.payload as Payload));
      const a: Arrival = { ref: sh.ref && sh.ref !== shortRef() ? clip(sh.ref, 12) : null, payload: pl, at: Date.now() };
      sessionStorage.setItem(K_ARRIVAL, JSON.stringify(a));
      if (!localStorage.getItem(K_FIRST) && a.ref) localStorage.setItem(K_FIRST, JSON.stringify(a));
      return;
    }
    const url = new URL(window.location.href);
    const x = url.searchParams.get('x');
    const r = url.searchParams.get('r');
    if (!x && !r) return;
    url.searchParams.delete('x'); url.searchParams.delete('r');
    window.history.replaceState({}, '', url.pathname + url.search + url.hash);
    const own = r && r === shortRef();
    const a: Arrival = { ref: own ? null : (r ? clip(r, 12) : null), payload: x ? decodePayload(x) : null, at: Date.now() };
    if (own && !a.payload) return;
    sessionStorage.setItem(K_ARRIVAL, JSON.stringify(a));
    if (!localStorage.getItem(K_FIRST) && a.ref) localStorage.setItem(K_FIRST, JSON.stringify(a));
  } catch { /* ok */ }
}
export function readArrival(): Arrival | null {
  try { return JSON.parse(sessionStorage.getItem(K_ARRIVAL) || 'null'); } catch { return null; }
}
export function clearArrival() { try { sessionStorage.removeItem(K_ARRIVAL); } catch { /* ok */ } }

// ---------- Eventos ----------
export type EventKind = 'open' | 'share' | 'vote_daily' | 'pass' | 'quiz_done' | 'join' | 'pass_open' | 'game_play' | 'game_done' | 'cta_conta' | 'game_view' | 'game_quit' | 'game_load';

export function track(kind: EventKind, meta?: Record<string, string | number | boolean>, hood?: string) {
  try {
    const arr = readArrival();
    void apiPost('/api/event', {
      device: deviceId(), kind, ref: kind === 'open' ? (arr?.ref ?? null) : null,
      src: meta?.surface ? String(meta.surface).slice(0, 30) : (kind === 'open' ? (arr?.ref ? 'link' : 'direto') : null),
      hood: hood ? hood.slice(0, 30) : null, meta: meta ?? null,
    }, true);
  } catch { /* medir nunca pode quebrar o app */ }
}

/** Uma vez por visita. */
export function trackOpen() {
  try {
    if (sessionStorage.getItem('so_open_tracked')) return;
    sessionStorage.setItem('so_open_tracked', '1');
  } catch { /* ok */ }
  track('open');
}

/** Primeira vez que este aparelho aparece logado. */
export function trackJoinOnce(hood?: string) {
  try {
    if (localStorage.getItem(K_JOINED)) return;
    localStorage.setItem(K_JOINED, '1');
  } catch { /* ok */ }
  track('join', undefined, hood);
}

// ---------- Visitante (sem conta): nome e bairro guardados no aparelho ----------
const K_GUEST = 'so_guest_v1';
export interface GuestInfo { name: string; hood: string }
export function readGuest(): GuestInfo {
  try { const g = JSON.parse(localStorage.getItem(K_GUEST) || '{}'); return { name: clip(g.name, 30), hood: clip(g.hood, 30) }; } catch { return { name: '', hood: '' }; }
}
export function saveGuest(g: GuestInfo) { try { localStorage.setItem(K_GUEST, JSON.stringify({ name: clip(g.name, 30), hood: clip(g.hood, 30) })); } catch { /* ok */ } }

// ---------- Painel dos 3 números ----------
export interface Stats {
  days: number;
  active: number;
  shares: number;
  sharers: number;
  arrivals: number;
  joins: number;
  passes: number;
  d1: { cohort: number; back: number } | null;
  series: { day: string; open: number; share: number; pass: number; join: number }[];
}
export async function fetchStats(days = 7): Promise<Stats | null> {
  return (await apiGet(`/api/stats?days=${days}`)) as Stats | null;
}

/** Link curto (/d/abc123) com o cartão guardado no servidor. Sem API, volta pro link longo. */
export async function shortLink(payload: Payload, code?: string): Promise<string> {
  const r = await apiPost('/api/short', { payload, ref: shortRef() });
  if (r?.code) return `${window.location.origin}/d/${r.code}`;
  return shareLink(payload, code);
}
