// Ingresso do Forró: cada pessoa monta o seu em 10 segundos, sem conta, e o cartão vira o convite.
import { apiGet, apiPost } from '../api';
import { FEATURED_EVENT, daysUntilEvent } from '../../data/event';
import { deviceId, readArrival } from '../track';

export interface Pass { name: string; hood: string; days: number; seq: number | null; total: number | null; at: number }

/** Noites do evento. Bitmask: 1 = 1º dia, 2 = 2º, 4 = 3º. */
export function nights(): { bit: number; short: string; long: string; day: number }[] {
  const e = FEATURED_EVENT;
  const start = e.date ? new Date(e.date) : new Date();
  return [0, 1, 2].map((i) => {
    const d = new Date(start.getTime() + i * 86_400_000);
    const wd = d.toLocaleDateString('pt-BR', { weekday: 'long', timeZone: 'America/Bahia' }).split('-')[0];
    const short = wd.slice(0, 3).toUpperCase().replace('Á', 'Á');
    return { bit: 1 << i, short, long: wd.charAt(0).toUpperCase() + wd.slice(1), day: Number(d.toLocaleDateString('en-CA', { timeZone: 'America/Bahia' }).slice(8, 10)) };
  });
}

export function daysText(mask: number): string {
  const n = nights().filter((x) => mask & x.bit);
  if (n.length === 3) return 'nas 3 noites';
  if (n.length === 0) return 'ainda não decidiu';
  if (n.length === 1) return `na ${n[0].long.toLowerCase()}`;
  return `na ${n[0].long.toLowerCase()} e na ${n[1].long.toLowerCase()}`;
}

/** O evento ainda não acabou? Depois dele, o ingresso some e vira lembrança. */
export const forroOpen = () => daysUntilEvent() !== null;

const K = 'so_forro_pass_v1';
export function readPass(): Pass | null {
  try {
    const p = JSON.parse(localStorage.getItem(K) || 'null');
    if (!p || typeof p.hood !== 'string') return null;
    return { name: String(p.name || ''), hood: p.hood, days: Number(p.days) || 0, seq: p.seq ?? null, total: p.total ?? null, at: Number(p.at) || 0 };
  } catch { return null; }
}
export function savePass(p: Pass) { try { localStorage.setItem(K, JSON.stringify(p)); } catch { /* ok */ } }

/** Registra (ou atualiza) o ingresso deste aparelho. Sem API, o ingresso funciona igual, só sem número. */
export async function claimPass(name: string, hood: string, days: number): Promise<{ seq: number | null; total: number | null }> {
  const r = await apiPost('/api/pass', { device: deviceId(), name, hood, days, ref: readArrival()?.ref ?? null });
  return { seq: Number(r?.seq) || null, total: Number(r?.total) || null };
}

export interface BoardRow { hood: string; passes: number }
export async function fetchBoard(): Promise<BoardRow[] | null> {
  const r = await apiGet('/api/board');
  return Array.isArray(r) ? r.map((x: any) => ({ hood: x.hood, passes: Number(x.passes) || 0 })) : null;
}

/** A frase do placar: quanto falta pra passar o bairro de cima. */
export function boardLine(rows: BoardRow[], hood: string): string | null {
  const i = rows.findIndex((r) => r.hood === hood);
  if (i < 0) return null;
  if (i === 0) return rows.length > 1 ? `${hood} lidera! ${rows[0].passes - rows[1].passes} na frente de ${rows[1].hood}. Segura a torcida.` : `${hood} lidera. Chama a rua inteira.`;
  const gap = rows[i - 1].passes - rows[i].passes;
  return `${hood} é o ${i + 1}º. Faltam ${gap + 1} ${gap + 1 === 1 ? 'ingresso' : 'ingressos'} pra passar ${rows[i - 1].hood}.`;
}
