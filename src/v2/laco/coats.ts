// Pelagem de cada boi. É o que faz o álbum valer: dá pra reconhecer o boi de longe na pista.
export interface Coat { body: number; light: number; spot?: number; freq?: number; cover?: number; horn?: number; size?: number; gold?: boolean }
export const COATS: Record<string, Coat> = {
  rapadura: { body: 0xa9652c, light: 0xe0b27a, size: 0.96 },
  sossego: { body: 0xe9e4d8, light: 0xb5aea3, size: 1.04 },
  'pao-de-lo': { body: 0xf0cf86, light: 0xfff1cf, size: 0.94 },
  corisco: { body: 0xf4f1ea, light: 0xf0c9bd, spot: 0x1d1a1a, freq: 5, cover: 0.5 },
  ventania: { body: 0x7d8da3, light: 0xd4dde6 },
  'tiro-e-queda': { body: 0x96301b, light: 0xf6efe4 },
  fuxico: { body: 0xf6eee0, light: 0xf0c9bd, spot: 0xc9571f, freq: 7.5, cover: 0.52, size: 0.95 },
  enguica: { body: 0x201d1f, light: 0xd9b7aa, spot: 0xf1ede5, freq: 6.5, cover: 0.4, size: 0.97 },
  rebolado: { body: 0xe2b49c, light: 0xf7dfd0, spot: 0x7b4126, freq: 6, cover: 0.42, size: 0.95 },
  'rompe-mato': { body: 0x4c2b18, light: 0x8a5a38, horn: 0xf5ecd2, size: 1.14 },
  trovao: { body: 0x262a38, light: 0x6c7590, horn: 0xd7dbe6, size: 1.14 },
  bravura: { body: 0x5b1712, light: 0x2a0d0b, horn: 0xf5ecd2, size: 1.16 },
  dourado: { body: 0xf0ac1c, light: 0xffdf80, horn: 0xfff3c4, size: 1.12, gold: true },
  pepita: { body: 0xfaf4e4, light: 0xffdf80, spot: 0xeda714, freq: 6, cover: 0.52, horn: 0xf0ac1c, size: 1.1, gold: true },
  reluzente: { body: 0xffd55e, light: 0xfffbe8, horn: 0xffffff, size: 1.14, gold: true },
};
