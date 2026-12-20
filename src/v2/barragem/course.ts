// A pista do dia: obstáculos e ferraduras gerados por semente da data. Todo mundo corre a MESMA pista no mesmo dia (disputa justa).
import { FAIXAS, OBRAS, TRACK_END, U1, V1 } from './world';

export type ObKind = 'cone' | 'barril' | 'barricada' | 'lombada' | 'pedra';
export interface Ob { s: number; lane: number; kind: ObKind; hit?: boolean; done?: boolean }
export interface Shoe { s: number; lane: number; y: number; gold?: boolean; got?: boolean }
export interface Course { obs: Ob[]; shoes: Shoe[]; label: string }

export function todayBahia(d = new Date()) { return d.toLocaleDateString('en-CA', { timeZone: 'America/Bahia' }); }
export function seedOf(key: string) { let h = 2166136261; for (let i = 0; i < key.length; i++) { h ^= key.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
export function mulberry(seed: number) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const CLEAR: Record<ObKind, number> = { cone: 0.7, barril: 0.95, barricada: 0.95, lombada: 0.22, pedra: 0.6 };
export const HEAVY: Record<ObKind, boolean> = { cone: false, barril: true, barricada: true, lombada: false, pedra: true };

export function makeCourse(key = todayBahia()): Course {
  const r = mulberry(seedOf('barragem-' + key));
  const obs: Ob[] = [], shoes: Shoe[] = [];
  const L = () => Math.floor(r() * 3);
  const other = (a: number, b = -1) => [0, 1, 2].filter((x) => x !== a && x !== b)[Math.floor(r() * (b < 0 ? 2 : 1))];
  const row = (s: number, lane: number, n = 6, gap = 4) => { for (let i = 0; i < n; i++) shoes.push({ s: s + i * gap, lane, y: 1.0 }); };
  let s = 60, k = 0;
  while (s < TRACK_END - 45) {
    const inFaixa = FAIXAS.some((f) => s > f.s0 - 28 && s < f.s1 + 14);
    if (inFaixa) { s += 12; continue; }
    const prog = s / TRACK_END, obras = s > OBRAS[0] && s < OBRAS[1], concrete = s < V1;
    const pick = r(); const a = L();
    if (obras) {
      if (pick < 0.45) { const b = other(a); obs.push({ s, lane: a, kind: 'cone' }, { s, lane: b, kind: 'cone' }); row(s - 8, other(a, b), 5); }
      else if (pick < 0.75) { obs.push({ s, lane: a, kind: 'barricada' }); row(s - 6, other(a), 5); }
      else { obs.push({ s, lane: a, kind: 'barril' }); for (let i = 0; i < 5; i++) shoes.push({ s: s - 6 + i * 3, lane: a, y: 1.0 + Math.sin((i / 4) * Math.PI) * 1.4 }); }
    } else if (pick < 0.2) { row(s, a, 6 + Math.floor(prog * 3)); }
    else if (pick < 0.36) { let ln = a; for (let i = 0; i < 8; i++) { shoes.push({ s: s + i * 4, lane: ln, y: 1.0 }); if (i % 2 === 1) ln = Math.max(0, Math.min(2, ln + (r() < 0.5 ? -1 : 1))); } }
    else if (pick < 0.52) { obs.push({ s, lane: a, kind: 'cone' }); for (let i = 0; i < 5; i++) shoes.push({ s: s - 6 + i * 3, lane: a, y: 1.0 + Math.sin((i / 4) * Math.PI) * 1.3 }); }
    else if (pick < 0.66) { const b = other(a); obs.push({ s, lane: a, kind: concrete ? 'barril' : 'pedra' }, { s: s + (prog > 0.5 ? 0 : 6), lane: b, kind: 'cone' }); row(s - 4, other(a, b), 5); }
    else if (pick < 0.78) { obs.push({ s, lane: -1, kind: 'lombada' }); for (let i = 0; i < 5; i++) shoes.push({ s: s - 6 + i * 3, lane: 1, y: 1.0 + Math.sin((i / 4) * Math.PI) * 1.2 }); }
    else if (pick < 0.9 && prog > 0.25) { obs.push({ s, lane: a, kind: 'barricada' }); row(s + 3, other(a), 4); }
    else { row(s, a, 4); row(s + 18, other(a), 4); }
    k++; if (k % 7 === 0) shoes.push({ s: s + 12, lane: L(), y: 1.3, gold: true });
    s += 26 + Math.floor(r() * 10) - Math.floor(prog * 6);
  }
  void U1;
  return { obs, shoes, label: key.split('-').reverse().slice(0, 2).join('/') };
}
