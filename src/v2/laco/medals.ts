// Medalhas e missões (guardadas no aparelho). O que vale pra tabela do bairro vem do servidor; aqui é a graça de evoluir.
export interface Medal { id: string; emoji: string; title: string; hint: string }
export const MEDALS: Medal[] = [
  { id: 'primeiro', emoji: '🤠', title: 'Primeiro laço', hint: 'Lace 1 boi' },
  { id: 'trinca', emoji: '🎯', title: 'Trinca', hint: 'Lace 3 bois numa partida' },
  { id: 'perfeito', emoji: '⭐', title: 'Laço perfeito', hint: 'Acerte o laço no meio' },
  { id: 'peao', emoji: '🐴', title: 'Peão de Sobradinho', hint: '10 laços no total' },
  { id: 'sequencia', emoji: '🔥', title: 'Sequência de 5', hint: '5 laços seguidos sem perder corda' },
  { id: 'vaqueiro', emoji: '🏅', title: 'Vaqueiro', hint: '50 laços no total' },
  { id: 'mestre', emoji: '🏆', title: 'Mestre do Laço', hint: '200 laços no total' },
];
interface Stats { total: number; runs: number; bestRun: number; perfects: number; bestStreak: number; medals: string[] }
const K = 'so_laco_stats_v1';
export function readStats(): Stats { try { const o = JSON.parse(localStorage.getItem(K) || '{}'); return { total: o.total | 0, runs: o.runs | 0, bestRun: o.bestRun | 0, perfects: o.perfects | 0, bestStreak: o.bestStreak | 0, medals: Array.isArray(o.medals) ? o.medals : [] }; } catch { return { total: 0, runs: 0, bestRun: 0, perfects: 0, bestStreak: 0, medals: [] }; } }
export interface RunSummary { lacos: number; perfects: number; bestStreak: number }
export function applyRun(r: RunSummary): { stats: Stats; fresh: Medal[]; next: { medal: Medal; left: number } | null } {
  const s = readStats();
  s.total += r.lacos; s.runs += 1; s.bestRun = Math.max(s.bestRun, r.lacos); s.perfects += r.perfects; s.bestStreak = Math.max(s.bestStreak, r.bestStreak);
  const ok: Record<string, boolean> = { primeiro: s.total >= 1, trinca: s.bestRun >= 3, perfeito: s.perfects >= 1, peao: s.total >= 10, sequencia: s.bestStreak >= 5, vaqueiro: s.total >= 50, mestre: s.total >= 200 };
  const fresh = MEDALS.filter((m) => ok[m.id] && !s.medals.includes(m.id));
  s.medals = [...s.medals, ...fresh.map((m) => m.id)];
  try { localStorage.setItem(K, JSON.stringify(s)); } catch { /* ok */ }
  const left: Record<string, number> = { primeiro: 1 - s.total, trinca: 3 - s.bestRun, perfeito: 1 - s.perfects, peao: 10 - s.total, sequencia: 5 - s.bestStreak, vaqueiro: 50 - s.total, mestre: 200 - s.total };
  const nextM = MEDALS.find((m) => !s.medals.includes(m.id));
  return { stats: s, fresh, next: nextM ? { medal: nextM, left: Math.max(1, left[nextM.id]) } : null };
}
