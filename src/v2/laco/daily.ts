// A corrida do dia do Laço na Barragem: 5 bois, sempre na mesma ordem de dificuldade, e os mesmos pra todo mundo no dia.
// A semente é a data de Bahia (a mesma da pista da Barragem), então o desafio de um amigo vale pro mesmo dia.
import { mulberry, seedOf, todayBahia } from '../barragem/course';

export type Rarity = 'comum' | 'incomum' | 'raro' | 'lendário';
export interface BullDef {
  id: string; name: string; tier: 1 | 2 | 3 | 4 | 5; rarity: Rarity; story: string;
  base: number;      // velocidade (m/s)
  swerve: number;    // amplitude lateral (m)
  swerveW: number;   // frequência do balanço
  flip: number;      // se > 0: troca de lado a cada "flip" segundos (esquivo)
  surge: number; brake: number;  // chance de arrancar/frear a cada troca de ritmo
  late: number;      // aceleração extra no fim do trecho (m/s)
  rad: number;       // raio de acerto do laço (m)
  zone: number;      // largura da faixa certa da puxada (0 a 1)
  period: number;    // tempo da barra de puxar ir e voltar (s)
  tint?: { color: number; amt: number; glow?: number };
}
export const TIER_NAME = ['', 'Manso', 'Corredor', 'Esquivo', 'Brabo', 'Dourado'];
export const TIER_LABEL = ['', 'o manso', 'o corredor', 'o esquivo', 'o brabo', 'o chefe dourado'];

const T = (tier: BullDef['tier'], rarity: Rarity, p: Omit<BullDef, 'tier' | 'rarity'>): BullDef => ({ tier, rarity, ...p });
// Os nomes e as historinhas são ficção do jogo (nada aqui é fato da cidade).
export const ROSTER: BullDef[] = [
  T(1, 'comum', { id: 'rapadura', name: 'Rapadura', story: 'Doce de índole. Anda reto e nunca fez mal a ninguém. Começa por ele pra pegar o jeito.', base: 14.5, swerve: 0.5, swerveW: 0.7, flip: 0, surge: 0, brake: 0, late: 0, rad: 2.6, zone: 0.4, period: 1.4 }),
  T(1, 'comum', { id: 'sossego', name: 'Sossego', story: 'Tem a calma de quem não deve nada. Só olha o laço chegando.', base: 14, swerve: 0.7, swerveW: 0.6, flip: 0, surge: 0, brake: 0.1, late: 0, rad: 2.6, zone: 0.4, period: 1.4 }),
  T(1, 'comum', { id: 'pao-de-lo', name: 'Pão de Ló', story: 'Fofo por fora, teimoso por dentro. Mas ainda é de boa.', base: 15, swerve: 0.8, swerveW: 0.8, flip: 0, surge: 0, brake: 0, late: 0, rad: 2.55, zone: 0.38, period: 1.35 }),
  T(2, 'comum', { id: 'corisco', name: 'Corisco', story: 'Passou, já foi. Piscou e ele tá na outra ponta da barragem.', base: 18.5, swerve: 1.0, swerveW: 0.9, flip: 0, surge: 0.3, brake: 0, late: 1.5, rad: 2.3, zone: 0.34, period: 1.2 }),
  T(2, 'comum', { id: 'ventania', name: 'Ventania', story: 'Só se ouve o barulho. Quando você vê, já levantou poeira.', base: 19, swerve: 0.9, swerveW: 1.0, flip: 0, surge: 0.35, brake: 0, late: 1, rad: 2.3, zone: 0.34, period: 1.2 }),
  T(2, 'comum', { id: 'tiro-e-queda', name: 'Tiro-e-Queda', story: 'Sai disparado. Quem acerta o tempo do laço, não esquece.', base: 18, swerve: 1.1, swerveW: 0.85, flip: 0, surge: 0.3, brake: 0.1, late: 2, rad: 2.3, zone: 0.33, period: 1.15 }),
  T(3, 'incomum', { id: 'fuxico', name: 'Fuxico', story: 'Nunca tá onde você pensa. Vive trocando de lado.', base: 17, swerve: 2.4, swerveW: 1.0, flip: 2.1, surge: 0.15, brake: 0.15, late: 1, rad: 2.15, zone: 0.3, period: 1.1 }),
  T(3, 'incomum', { id: 'enguica', name: 'Enguiça', story: 'Dá a impressão que vai pra um lado e vai pro outro.', base: 17.5, swerve: 2.6, swerveW: 1.1, flip: 1.8, surge: 0.15, brake: 0.2, late: 1, rad: 2.1, zone: 0.3, period: 1.1 }),
  T(3, 'incomum', { id: 'rebolado', name: 'Rebolado', story: 'Corre requebrando. Difícil de mirar, fácil de rir.', base: 16.5, swerve: 2.8, swerveW: 1.2, flip: 2.4, surge: 0.1, brake: 0.2, late: 0.5, rad: 2.1, zone: 0.31, period: 1.15 }),
  T(4, 'raro', { id: 'rompe-mato', name: 'Rompe-Mato', story: 'Ninguém segura. Na reta final ele acelera e não pede licença.', base: 19, swerve: 1.8, swerveW: 1.2, flip: 0, surge: 0.35, brake: 0.1, late: 6, rad: 1.9, zone: 0.24, period: 1.0, tint: { color: 0x3a2a22, amt: 0.55 } }),
  T(4, 'raro', { id: 'trovao', name: 'Trovão', story: 'Faz o chão tremer. Vem em arrancadas, uma atrás da outra.', base: 19.5, swerve: 1.6, swerveW: 1.3, flip: 0, surge: 0.45, brake: 0, late: 5, rad: 1.9, zone: 0.24, period: 1.0, tint: { color: 0x2d2a34, amt: 0.5 } }),
  T(4, 'raro', { id: 'bravura', name: 'Bravura', story: 'Olha nos olhos e some. Só pega quem acredita.', base: 20, swerve: 2.0, swerveW: 1.1, flip: 0, surge: 0.4, brake: 0.15, late: 5, rad: 1.85, zone: 0.23, period: 0.95, tint: { color: 0x4a2a1e, amt: 0.5 } }),
  T(5, 'lendário', { id: 'dourado', name: 'Dourado', story: 'Ouro puro. Brilha na barragem e quase ninguém bota o laço.', base: 20.5, swerve: 2.2, swerveW: 1.2, flip: 1.7, surge: 0.35, brake: 0.1, late: 4, rad: 1.5, zone: 0.17, period: 0.8, tint: { color: 0xf2b632, amt: 0.72, glow: 0x2e1d00 } }),
  T(5, 'lendário', { id: 'pepita', name: 'Pepita', story: 'Pequenininho de brilho e enorme de fama. Não deixa rastro.', base: 21, swerve: 2.0, swerveW: 1.3, flip: 1.5, surge: 0.4, brake: 0.1, late: 4, rad: 1.45, zone: 0.16, period: 0.78, tint: { color: 0xf2b632, amt: 0.72, glow: 0x2e1d00 } }),
  T(5, 'lendário', { id: 'reluzente', name: 'Reluzente', story: 'Quando aparece, a barragem inteira para pra olhar.', base: 20, swerve: 2.4, swerveW: 1.1, flip: 1.9, surge: 0.3, brake: 0.15, late: 5, rad: 1.5, zone: 0.17, period: 0.82, tint: { color: 0xf2b632, amt: 0.72, glow: 0x2e1d00 } }),
];
export const BY_ID: Record<string, BullDef> = Object.fromEntries(ROSTER.map((b) => [b.id, b]));

export const todayKey = () => todayBahia();
/** Soma dias a uma data AAAA-MM-DD (sem fuso: é só calendário). */
export function addDays(key: string, n: number): string {
  const [y, m, d] = key.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + n));
  return dt.toISOString().slice(0, 10);
}
export const nextKey = (key: string) => addDays(key, 1);
export const dayNumber = (key: string) => { const [y, m, d] = key.split('-').map(Number); return Math.floor(Date.UTC(y, m - 1, d) / 86400000); };
export const dayLabel = (key: string) => key.split('-').reverse().slice(0, 2).join('/');

/** Os 5 bois do dia: 1 de cada tipo, escolhido pela semente da data. */
export function dayRoster(key = todayKey()): BullDef[] {
  const r = mulberry(seedOf('laco-dia-' + key));
  return [1, 2, 3, 4, 5].map((tier) => {
    const pool = ROSTER.filter((b) => b.tier === tier);
    return pool[Math.floor(r() * pool.length)];
  });
}
/** Aleatório repetível por boi do dia (todo mundo vê as mesmas arrancadas). */
export function rngFor(key: string, idx: number) { return mulberry(seedOf(`laco-boi-${key}-${idx}`)); }
export function squares(bulls: { caught: boolean; perfect: boolean; reached: boolean }[]): string {
  return bulls.map((b) => (!b.reached ? '⬛' : b.perfect ? '🟩' : b.caught ? '🟨' : '🟥')).join('');
}
