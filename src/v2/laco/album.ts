// Álbum de bois: cada boi que apareceu na corrida fica guardado no aparelho (visto / laçado / melhor pontuação).
import { ROSTER, type BullDef } from './daily';

export interface AlbumEntry { seen: number; caught: number; best: number; first: string }
export type Album = Record<string, AlbumEntry>;
const K = 'so_laco_album_v1';

export function readAlbum(): Album { try { const o = JSON.parse(localStorage.getItem(K) || '{}'); return o && typeof o === 'object' ? o : {}; } catch { return {}; } }
/** Guarda a corrida e devolve os bois que entraram no álbum agora (primeira vez que foram laçados). */
export function recordAlbum(bulls: { id: string; reached: boolean; caught: boolean; pts: number }[], day: string): { fresh: BullDef[] } {
  const a = readAlbum(); const fresh: BullDef[] = [];
  for (const b of bulls) {
    if (!b.reached) continue;
    const e = a[b.id] ?? { seen: 0, caught: 0, best: 0, first: day };
    e.seen += 1;
    if (b.caught) { if (e.caught === 0) { const d = ROSTER.find((r) => r.id === b.id); if (d) fresh.push(d); } e.caught += 1; e.best = Math.max(e.best, b.pts); }
    a[b.id] = e;
  }
  try { localStorage.setItem(K, JSON.stringify(a)); } catch { /* ok */ }
  return { fresh };
}
export const albumCaught = (a: Album) => ROSTER.filter((b) => (a[b.id]?.caught ?? 0) > 0).length;
export const albumSeen = (a: Album) => ROSTER.filter((b) => (a[b.id]?.seen ?? 0) > 0).length;
export const RARITY_COLOR: Record<string, string> = { comum: '#64748b', incomum: '#0ea5e9', raro: '#a855f7', lendário: '#f59e0b' };
