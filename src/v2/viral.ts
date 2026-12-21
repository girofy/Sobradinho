// Motores de espalhar: resultado na hora (com recorte por bairro), voto antes do cadastro
// e link que abre exatamente o post que a pessoa recebeu.
import { appHome, deviceId, shortRef } from './track';
import { apiGet, apiPost } from './api';

// ---------- Resultado da Pergunta do dia ----------
export interface DailyResults {
  total: number;
  byOption: Record<string, number>;
  byHood: Record<string, { total: number; byOption: Record<string, number> }>;
}

/** Registra o voto na urna da cidade (1 por aparelho por dia, com ou sem conta) e devolve o resultado. */
export async function castDaily(day: string, option: string, hood?: string): Promise<DailyResults | null> {
  return tally(await apiPost('/api/voto', { device: deviceId(), day, option, hood: hood || '' }));
}
export async function fetchDailyResults(day: string): Promise<DailyResults | null> { return tally(await apiGet(`/api/voto?day=${encodeURIComponent(day)}`)); }
function tally(res: { rows?: { option_text: string; hood: string; votes: number }[] } | null): DailyResults | null {
  if (!res || !Array.isArray(res.rows)) return null;
  const out: DailyResults = { total: 0, byOption: {}, byHood: {} };
  for (const row of res.rows) {
    const n = Number(row.votes) || 0;
    out.total += n;
    out.byOption[row.option_text] = (out.byOption[row.option_text] ?? 0) + n;
    const h = (out.byHood[row.hood] ??= { total: 0, byOption: {} });
    h.total += n;
    h.byOption[row.option_text] = (h.byOption[row.option_text] ?? 0) + n;
  }
  return out;
}

/** Soma o meu voto quando o banco ainda não devolveu ele (voto acabou de sair). */
export function withMyVote(r: DailyResults, mine: string, hood: string | undefined, alreadyCounted: boolean): DailyResults {
  if (alreadyCounted) return r;
  const copy: DailyResults = { total: r.total + 1, byOption: { ...r.byOption, [mine]: (r.byOption[mine] ?? 0) + 1 }, byHood: { ...r.byHood } };
  if (hood) {
    const h = copy.byHood[hood] ?? { total: 0, byOption: {} };
    copy.byHood[hood] = { total: h.total + 1, byOption: { ...h.byOption, [mine]: (h.byOption[mine] ?? 0) + 1 } };
  }
  return copy;
}

export const pct = (part: number, total: number) => (total > 0 ? Math.round((part / total) * 100) : 0);

/** A frase que dá vontade de mandar no grupo: minoria provoca, maioria dá pertencimento. */
export function verdict(mine: string, r: DailyResults): string {
  const p = pct(r.byOption[mine] ?? 0, r.total);
  if (r.total <= 1) return 'Você é o primeiro a votar hoje. Manda pra alguém e vê se concorda.';
  if (r.total < 5) return `Só ${r.total} pessoas votaram até agora. Você é uma delas.`;
  if (p >= 60) return `${p}% de Sobradinho tá com você.`;
  if (p <= 25) return `Só ${p}% pensa igual a você. Opinião de coragem.`;
  return `A cidade tá dividida: ${p}% votou igual a você.`;
}

// ---------- Voto antes do cadastro ----------
const K_PENDING = 'so_pending_daily_v1';
export function savePendingDaily(day: string, option: string) {
  try { localStorage.setItem(K_PENDING, JSON.stringify({ day, option })); } catch { /* ok */ }
}
export function readPendingDaily(): { day: string; option: string } | null {
  try { return JSON.parse(localStorage.getItem(K_PENDING) || 'null'); } catch { return null; }
}
export function clearPendingDaily() { try { localStorage.removeItem(K_PENDING); } catch { /* ok */ } }

// ---------- Link que abre o post ----------
const K_OPEN = 'so_open_post';

/** Lê ?p=ID do link recebido, guarda pra abrir depois do login e limpa a URL. */
export function captureOpenPost() {
  try {
    const url = new URL(window.location.href);
    const id = url.searchParams.get('p');
    if (!id) return;
    url.searchParams.delete('p');
    window.history.replaceState({}, '', url.pathname + url.search + url.hash);
    sessionStorage.setItem(K_OPEN, id.slice(0, 64));
  } catch { /* ok */ }
}
export function hasOpenPost(): boolean { try { return !!sessionStorage.getItem(K_OPEN); } catch { return false; } }
export function takeOpenPost(): string | null {
  try { const v = sessionStorage.getItem(K_OPEN); sessionStorage.removeItem(K_OPEN); return v; } catch { return null; }
}

/** Link do post com o código de quem mandou (o código vai escondido no link, não no texto). */
export function postLink(postId: string, code: string): string {
  const u = new URL(appHome());
  if (code) u.searchParams.set('c', code);
  u.searchParams.set('r', shortRef());
  u.searchParams.set('p', postId);
  return u.toString();
}
