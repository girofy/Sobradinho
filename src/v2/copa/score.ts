// Copa Vaquejada dos Bairros: placar. Sem o SQL 07, o jogo funciona igual, só sem ranking.
import { apiGet, apiPost } from '../api';
import { deviceId } from '../track';

export const MAX_SCORE = 20000;
export interface Submitted { best: number; rank: number; players: number }
const K = 'so_copa_v1';
export interface CopaMe { best: number; plays: number }
export function readCopa(): CopaMe {
  try { const o = JSON.parse(localStorage.getItem(K) || '{}'); return { best: Number(o.best) || 0, plays: Number(o.plays) || 0 }; } catch { return { best: 0, plays: 0 }; }
}
export function saveCopa(score: number): CopaMe {
  const cur = readCopa();
  const next = { best: Math.max(cur.best, score), plays: cur.plays + 1 };
  try { localStorage.setItem(K, JSON.stringify(next)); } catch { /* ok */ }
  return next;
}

export interface LacoResult { total: number; added: number; rank: number; hoodTotal: number; hoodPlayers: number; hoodPos: number; hoods: number; gap: number; above: string | null }
export async function submitLaco(name: string, hood: string, count: number, perfect: number, score?: number): Promise<LacoResult | null> {
  const r = await apiPost('/api/laco', { device: deviceId(), name, hood, count, perfect, ...(score !== undefined ? { score } : {}) });
  if (!r || typeof r.total !== 'number') return null;
  return r as LacoResult;
}
export interface HoodPoints { hood: string; players: number; points: number }
export async function fetchHoodPoints(): Promise<HoodPoints[] | null> {
  const r = await apiGet('/api/tabela');
  return Array.isArray(r) ? r.map((x: any) => ({ hood: x.hood, players: Number(x.players) || 0, points: Number(x.points) || 0 })) : null;
}
export interface WeekBoardData { week: string; ends: string; hoods: HoodPoints[] }
export async function fetchWeek(): Promise<WeekBoardData | null> {
  const r = await apiGet('/api/semana');
  return r && Array.isArray(r.hoods) ? { week: String(r.week), ends: String(r.ends), hoods: r.hoods.map((x: any) => ({ hood: x.hood, players: Number(x.players) || 0, points: Number(x.points) || 0 })) } : null;
}
export interface TopRow { name: string; hood: string; best: number }
export async function fetchTop(limit = 10): Promise<TopRow[] | null> {
  const r = await apiGet(`/api/artilheiros?limit=${limit}`);
  return Array.isArray(r) ? r.map((x: any) => ({ name: x.name, hood: x.hood, best: Number(x.best) || 0 })) : null;
}
export async function sendFeedback(rating: number, text: string, ctx: string) { return apiPost('/api/feedback', { device: deviceId(), rating, text, ctx }); }

export function tier(score: number): { title: string; emoji: string } {
  if (score >= 6000) return { title: 'Vaqueiro de Ouro', emoji: '🏆' };
  if (score >= 3500) return { title: 'Mestre do Laço', emoji: '🤠' };
  if (score >= 1800) return { title: 'Peão Firme', emoji: '🐂' };
  if (score >= 700) return { title: 'Peão em Treino', emoji: '🐴' };
  return { title: 'Caiu do Cavalo', emoji: '😅' };
}

// compat: o jogo 2D antigo ainda chama isto; o novo placar é o submitLaco
export async function submitScore(_n: string, _h: string, _s: number): Promise<Submitted | null> { return null; }
