// Planta da Praça Daniella Caetano (Praça Nova), traçada em cima da foto de satélite. Medidas em pontos da imagem; W() vira metro.
// Escala tirada da área divulgada (17.266 m²): 1 ponto = 0,1233 m. No jogo, -z é o leste (sentido da quadra) e +x é o sul.
export const ESC = 0.1233, OX = 760, OY = 665;
export type Pt = [number, number];
export const W = (px: number, py: number): Pt => [(py - OY) * ESC, -(px - OX) * ESC];
export const LOTE: Pt[] = [[62, 545], [1735, 118], [1845, 100], [1845, 968], [62, 972]];
export const PISTA: Pt[] = [[190, 740], [205, 660], [250, 605], [330, 575], [420, 585], [500, 612], [560, 610], [620, 570], [700, 520], [800, 490], [940, 462], [1080, 428], [1220, 392], [1330, 370], [1400, 378], [1455, 420], [1488, 480], [1496, 560], [1494, 660], [1488, 760], [1450, 815], [1380, 838], [1250, 850], [1100, 858], [1020, 848], [940, 830], [820, 828], [700, 830], [600, 838], [520, 865], [440, 898], [360, 908], [290, 882], [235, 830], [200, 785]];
export const PATIO: Pt[] = [[945, 468], [850, 487], [760, 510], [680, 545], [620, 585], [585, 635], [575, 685], [588, 735], [620, 778], [665, 808], [730, 824], [950, 824]];
export const GRAMAS: Pt[][] = [
  [[200, 522], [298, 492], [300, 535], [282, 562], [205, 566]], [[358, 503], [500, 455], [690, 402], [704, 412], [688, 452], [592, 550], [540, 565], [380, 527]], [[710, 487], [790, 390], [914, 438], [900, 453], [745, 492]], [[885, 372], [1014, 340], [998, 372], [950, 412], [910, 396]],
  [[1010, 412], [1105, 315], [1214, 358], [1200, 371], [1030, 420]], [[1180, 300], [1385, 250], [1390, 272], [1350, 344], [1250, 355], [1192, 317]], [[1392, 345], [1432, 222], [1718, 150], [1728, 262], [1690, 280], [1560, 278], [1560, 832], [1518, 790], [1518, 480], [1462, 385]],
  [[1455, 862], [1560, 842], [1690, 842], [1728, 832], [1728, 955], [1505, 938]], [[76, 662], [180, 662], [172, 724], [76, 726]], [[76, 768], [182, 768], [200, 868], [76, 868]], [[202, 905], [285, 928], [272, 968], [202, 960]], [[330, 930], [440, 918], [540, 882], [690, 852], [718, 866], [716, 936], [340, 936]],
  [[735, 865], [885, 862], [885, 932], [735, 934]], [[935, 856], [1040, 880], [1285, 870], [1285, 936], [935, 932]], [[1305, 870], [1400, 868], [1482, 932], [1302, 934]],
];
export const CIRCULOS: [number, number, number, 'cimento' | 'areia'][] = [[338, 653, 45, 'cimento'], [335, 833, 45, 'cimento'], [135, 692, 29, 'areia'], [135, 826, 29, 'areia'], [1750, 290, 30, 'areia'], [1748, 800, 28, 'areia']];
export const QUIOSQUES: Pt[] = [[137, 607], [137, 922], [1785, 192], [1785, 900]];
export const QUADRA = { x0: 1062, x1: 1445, y0: 530, y1: 810 }, GALPAO: Pt[] = [[1570, 275], [1690, 285], [1800, 350], [1803, 760], [1690, 838], [1570, 835]];
/** Letreiro SOBRADINHO com o coração, na base branca em forma de barco com água nas duas pontas. */
export const LETREIRO: Pt = [538, 497], LETREIRO_ANG = -0.247;
/** Pergolados: centro, giro e comprimento em metros (contados no satélite de zoom máximo). */
export const PERGOLAS: [number, number, number, number][] = [[561, 879, -0.24, 9], [802, 872, 0, 12.5], [652, 492, -0.75, 9], [795, 470, -0.2, 12.5], [1108, 395, -0.24, 10], [1207, 876, 0, 9], [450, 558, 0.36, 8], [222, 566, 0, 6.5], [227, 905, 0, 6.5], [985, 553, 1.5708, 12.5], [985, 726, 1.5708, 12.5]];
/** Outras peças que aparecem na foto: tenda branca dupla, abrigo com banco, barraca da ponta e os quiosques redondos do outro lado da avenida. */
export const TENDA: [number, number, number] = [920, 357, -0.24], ABRIGO: [number, number, number] = [1431, 256, -1.17], BARRACA: [number, number, number] = [1584, 203, -0.24], REDONDOS: Pt[] = [[258, 305], [354, 267]], VASO: Pt = [530, 583];
export const ARVORES: [number, number, number][] = [[228, 960, 1], [318, 938, 1], [370, 936, 1], [418, 938, 1], [473, 938, 1], [525, 932, 1], [575, 935, 1], [628, 930, 1], [688, 872, 1.3], [728, 932, 1.1], [780, 932, 1.1], [940, 866, 1], [1040, 926, 0.8], [1090, 930, 1.1], [1150, 926, 0.9], [1195, 924, 1], [1250, 876, 1], [1505, 926, 0.9], [1560, 926, 0.9], [1605, 930, 1], [1640, 908, 1.1], [1680, 938, 1.2], [1535, 850, 0.9], [845, 436, 0.9], [1035, 380, 0.7], [1240, 335, 0.8], [1330, 300, 1], [1130, 372, 0.6]];
/** Postes altos de LED branco. */
export const POSTES: Pt[] = [[175, 700], [230, 560], [230, 915], [396, 512], [410, 925], [470, 712], [470, 756], [608, 556], [628, 822], [780, 478], [790, 850], [962, 440], [968, 846], [1180, 372], [1190, 866], [1400, 350], [1405, 860], [1530, 420], [1530, 660], [1530, 880], [900, 380], [600, 415], [1720, 300]];

const L = LOTE.map(([a, b]) => W(a, b)); const LADOS = L.map((a, i) => { const b = L[(i + 1) % L.length]; const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz); let nx = -dz / l, nz = dx / l; const c = nx * (0 - a[0]) + nz * (0 - a[1]); if (c < 0) { nx = -nx; nz = -nz; } return { a, nx, nz }; });
/** Distância até a borda da praça (negativa = fora). */
export const borda = (x: number, z: number) => Math.min(...LADOS.map((l) => (x - l.a[0]) * l.nx + (z - l.a[1]) * l.nz));
export function prende(q: { x: number; z: number }, m: number): boolean { let b = false; for (const l of LADOS) { const d = (q.x - l.a[0]) * l.nx + (q.z - l.a[1]) * l.nz; if (d < m) { q.x += l.nx * (m - d); q.z += l.nz * (m - d); b = true; } } return b; }
const area = L.reduce((s, a, i) => { const b = L[(i + 1) % L.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0) / 2; export const AREA = Math.abs(area);
