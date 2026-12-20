// Meu curral: o cavalo com nome e o chapéu do vaqueiro. Ganha jogando (patente), nunca comprado.
import { patenteOf, readRank } from './rank';

export interface Hat { id: string; name: string; color: number | null; need: 'aprendiz' | 'vaqueiro' | 'mestre' }
export const HATS: Hat[] = [
  { id: 'couro', name: 'Couro', color: null, need: 'aprendiz' },
  { id: 'palha', name: 'Palha', color: 0xd9b872, need: 'aprendiz' },
  { id: 'preto', name: 'Preto', color: 0x1c1c1f, need: 'vaqueiro' },
  { id: 'dourado', name: 'Dourado', color: 0xe0a82e, need: 'mestre' },
];
const ORDER = ['aprendiz', 'vaqueiro', 'mestre'];
const K = 'so_laco_curral_v1';
export interface Curral { horse: string; hat: string }
export function readCurral(): Curral { try { const o = JSON.parse(localStorage.getItem(K) || '{}'); return { horse: String(o.horse || '').slice(0, 14), hat: String(o.hat || 'couro') }; } catch { return { horse: '', hat: 'couro' }; } }
export function saveCurral(c: Curral) { try { localStorage.setItem(K, JSON.stringify({ horse: c.horse.trim().slice(0, 14), hat: c.hat })); } catch { /* ok */ } }
export const hatUnlocked = (h: Hat) => ORDER.indexOf(patenteOf(readRank()).id) >= ORDER.indexOf(h.need);
export function hatColor(c: Curral): number | undefined { const h = HATS.find((x) => x.id === c.hat); return h && h.color !== null && hatUnlocked(h) ? h.color : undefined; }
