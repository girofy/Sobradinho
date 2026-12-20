// Patente (sobe com desempenho, fica no aparelho) e a melhor pontuação do dia.
export interface Patente { id: string; name: string; emoji: string; xp: number }
export const PATENTES: Patente[] = [
  { id: 'aprendiz', name: 'Aprendiz', emoji: '🐣', xp: 0 },
  { id: 'vaqueiro', name: 'Vaqueiro', emoji: '🤠', xp: 1500 },
  { id: 'mestre', name: 'Mestre da Barragem', emoji: '👑', xp: 6000 },
];
const K = 'so_laco_rank_v1', KD = 'so_laco_day_v1';
export interface RankState { xp: number; runs: number; best: number; clean: number }
export function readRank(): RankState { try { const o = JSON.parse(localStorage.getItem(K) || '{}'); return { xp: o.xp | 0, runs: o.runs | 0, best: o.best | 0, clean: o.clean | 0 }; } catch { return { xp: 0, runs: 0, best: 0, clean: 0 }; } }
/** Mestre pede XP e também uma corrida forte (800+), pra não virar só tempo de jogo. */
export function patenteOf(r: RankState): Patente {
  if (r.xp >= PATENTES[2].xp && r.best >= 800) return PATENTES[2];
  if (r.xp >= PATENTES[1].xp) return PATENTES[1];
  return PATENTES[0];
}
export function nextPatente(r: RankState): { p: Patente; left: number; pct: number } | null {
  const cur = patenteOf(r); const i = PATENTES.findIndex((x) => x.id === cur.id); const nx = PATENTES[i + 1]; if (!nx) return null;
  const base = PATENTES[i].xp; return { p: nx, left: Math.max(0, nx.xp - r.xp), pct: Math.max(0, Math.min(1, (r.xp - base) / (nx.xp - base))) };
}
export function applyRank(score: number, complete: boolean): { before: Patente; after: Patente; up: boolean; state: RankState } {
  const s = readRank(); const before = patenteOf(s);
  s.xp += score; s.runs += 1; s.best = Math.max(s.best, score); if (complete) s.clean += 1;
  try { localStorage.setItem(K, JSON.stringify(s)); } catch { /* ok */ }
  const after = patenteOf(s); return { before, after, up: after.id !== before.id, state: s };
}
export const runsDone = () => readRank().runs;
export interface DayState { day: string; best: number; tries: number }
export function readDay(day: string): DayState { try { const o = JSON.parse(localStorage.getItem(KD) || '{}'); return o.day === day ? { day, best: o.best | 0, tries: o.tries | 0 } : { day, best: 0, tries: 0 }; } catch { return { day, best: 0, tries: 0 }; } }
export function recordDay(day: string, score: number): { state: DayState; isBest: boolean } {
  const d = readDay(day); const isBest = score > d.best; d.tries += 1; d.best = Math.max(d.best, score);
  try { localStorage.setItem(KD, JSON.stringify(d)); } catch { /* ok */ }
  return { state: d, isBest };
}
