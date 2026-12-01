// Cenário da Barragem de Sobradinho, desenhado no código a partir de referências (nenhuma foto de terceiros é embutida).
// A corrida vai da USINA (largada) até o PÉ DO MORRO (chegada), como na vista real: lago à ESQUERDA, rio/jusante à DIREITA.
// Unidade = 1 metro. O jogador corre no sentido -Z (s = distância percorrida, z = -s).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const TRACK_END = 1000;
export const ROAD_HALF = 6;
export const LANES = [-3.3, 0, 3.3];
export const WATER_Y = -24;
export const GROUND_Y = -22;
export const U0 = 30, U1 = 250, V1 = 400;            // casa de força [U0,U1], vertedouro [U1,V1], depois a crista de terra
export const OBRAS: [number, number] = [425, 515];
export const FAIXAS: { s0: number; s1: number }[] = [{ s0: 150, s1: 195 }, { s0: 565, s1: 610 }, { s0: 865, s1: 910 }];
export const ZONES: { s: number; name: string }[] = [
  { s: -999, name: 'Usina Hidrelétrica de Sobradinho' }, { s: U1, name: 'Vertedouro' }, { s: OBRAS[0] - 15, name: 'Obras na pista' },
  { s: OBRAS[1] + 10, name: 'Crista da barragem' }, { s: 935, name: 'Pé do Morro' },
];
export const MORRO = { x: -50, s: TRACK_END + 420, r: 250, top: 62, h: 185 };

export interface World { group: THREE.Group; update(t: number, dt: number, camZ: number): void }
function mulberry(seed: number) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

function tex(w: number, h: number, draw: (c: CanvasRenderingContext2D, w: number, h: number) => void, rx = 1, ry = 1): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d')!, w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
function speckle(c: CanvasRenderingContext2D, w: number, h: number, n: number, cols: string[], size: number, rnd: () => number) {
  for (let i = 0; i < n; i++) { c.fillStyle = cols[(rnd() * cols.length) | 0]; c.globalAlpha = 0.25 + rnd() * 0.5; const s = 1 + rnd() * size; c.fillRect(rnd() * w, rnd() * h, s, s); }
  c.globalAlpha = 1;
}

/** Tira de malha ao longo da pista: perfil (x,y) extrudado de z0 a z1 (em metros de s). */
function ribbon(profile: [number, number][], s0: number, s1: number, mat: THREE.Material, uTile: number, vTile: number): THREE.Mesh {
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  let acc = 0;
  profile.forEach((p, i) => {
    if (i > 0) acc += Math.hypot(p[0] - profile[i - 1][0], p[1] - profile[i - 1][1]);
    pos.push(p[0], p[1], -s0, p[0], p[1], -s1);
    uv.push(acc / uTile, 0, acc / uTile, (s1 - s0) / vTile);
    if (i > 0) { const a = (i - 1) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  mat.side = THREE.DoubleSide;
  return new THREE.Mesh(g, mat);
}
const profY = (profile: [number, number][], x: number) => {
  const sgn = Math.sign(profile[profile.length - 1][0]);
  const ax = Math.abs(x);
  for (let i = 1; i < profile.length; i++) {
    const a = Math.abs(profile[i - 1][0]), b = Math.abs(profile[i][0]);
    if (ax >= a && ax <= b) { const t = (ax - a) / Math.max(0.001, b - a); return profile[i - 1][1] + (profile[i][1] - profile[i - 1][1]) * t; }
  }
  return profile[profile.length - 1][1] * (sgn ? 1 : 1);
};

const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
const m4 = (x: number, y: number, z: number, sx = 1, sy = sx, sz = sx, ry = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(sx, sy, sz));
function inst(geo: THREE.BufferGeometry, mat: THREE.Material, mats: THREE.Matrix4[], colors?: THREE.Color[]): THREE.InstancedMesh {
  const im = new THREE.InstancedMesh(geo, mat, mats.length);
  mats.forEach((m, i) => { im.setMatrixAt(i, m); if (colors) im.setColorAt(i, colors[i % colors.length]); });
  im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
  im.frustumCulled = false;
  return im;
}
/** Instâncias agrupadas em pedaços de 150 m ao longo da pista: o que está longe ou atrás da câmera nem é desenhado. */
function instC(group: THREE.Group, geo: THREE.BufferGeometry, mat: THREE.Material, mats: THREE.Matrix4[], colors?: THREE.Color[], len = 150) {
  const buckets = new Map<number, number[]>();
  mats.forEach((m, i) => { const k = Math.floor(-m.elements[14] / len); (buckets.get(k) ?? buckets.set(k, []).get(k)!).push(i); });
  buckets.forEach((ids) => {
    const im = new THREE.InstancedMesh(geo, mat, ids.length);
    ids.forEach((id, j) => { im.setMatrixAt(j, mats[id]); if (colors) im.setColorAt(j, colors[id % colors.length]); });
    im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
    im.computeBoundingSphere(); im.frustumCulled = true; group.add(im);
  });
}
const lam = (color: number | string, extra: THREE.MeshLambertMaterialParameters = {}) => new THREE.MeshLambertMaterial({ color, ...extra });

function labelTex(lines: { t: string; size: number; color: string; weight?: number }[], w: number, h: number, bg: string | null, border?: string) {
  return tex(w, h, (c) => {
    if (bg) { c.fillStyle = bg; c.fillRect(0, 0, w, h); }
    if (border) { c.strokeStyle = border; c.lineWidth = Math.max(4, h * 0.04); c.strokeRect(c.lineWidth / 2, c.lineWidth / 2, w - c.lineWidth, h - c.lineWidth); }
    c.textAlign = 'center'; c.textBaseline = 'middle';
    let y = h / (lines.length + 1);
    lines.forEach((l) => { c.fillStyle = l.color; c.font = `${l.weight ?? 800} ${l.size}px 'Plus Jakarta Sans', Arial Black, sans-serif`; c.fillText(l.t, w / 2, y); y += h / (lines.length + 1); });
  });
}

function gantry(): THREE.Group {
  const g = new THREE.Group();
  const yel = lam(0xe6a817), ora = lam(0xd9531e), dark = lam(0x3b3b3b);
  [-1, 1].forEach((sx) => [-2.4, 2.4].forEach((dz) => {
    const leg = new THREE.Mesh(box(0.9, 16, 0.9), yel); leg.position.set(sx * 10.6, 7, dz); g.add(leg);
    const wheel = new THREE.Mesh(box(1.4, 0.8, 1.4), dark); wheel.position.set(sx * 10.6, -0.9, dz); g.add(wheel);
  }));
  [-1, 1].forEach((sx) => { const br = new THREE.Mesh(box(0.5, 0.5, 5.4), yel); br.position.set(sx * 10.6, 6, 0); g.add(br); const br2 = new THREE.Mesh(box(0.5, 0.5, 5.4), yel); br2.position.set(sx * 10.6, 12, 0); g.add(br2); });
  const beam = new THREE.Mesh(box(23, 2, 6.2), yel); beam.position.set(0, 15.2, 0); g.add(beam);
  const beam2 = new THREE.Mesh(box(23, 0.6, 6.4), lam(0xc58f10)); beam2.position.set(0, 14.1, 0); g.add(beam2);
  const hoist = new THREE.Mesh(box(4.6, 3.2, 3.6), ora); hoist.position.set(-3, 17.8, 0); g.add(hoist);
  const hoist2 = new THREE.Mesh(box(3.4, 2.2, 3), ora); hoist2.position.set(5, 17.2, 0); g.add(hoist2);
  const rail = new THREE.Mesh(box(23, 0.14, 0.14), lam(0xdddddd)); rail.position.set(0, 16.5, 3.1); g.add(rail);
  const rail2 = rail.clone(); rail2.position.z = -3.1; g.add(rail2);
  return g;
}

function tower(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const H = 44;
  const leg = (sx: number, sz: number) => { const c = new THREE.CylinderGeometry(0.25, 0.45, H, 5); c.rotateZ(-sx * 0.12); c.rotateX(sz * 0.12); c.translate(sx * 3.2, H / 2, sz * 3.2); return c; };
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => parts.push(leg(a, b)));
  for (let i = 1; i <= 6; i++) { const y = (i / 7) * H, w = 7 - i * 0.7; const b1 = box(w * 2, 0.35, 0.35); b1.translate(0, y, w); parts.push(b1); const b2 = b1.clone(); b2.translate(0, 0, -2 * w); parts.push(b2); const b3 = box(0.35, 0.35, w * 2); b3.translate(w, y, 0); parts.push(b3); const b4 = b3.clone(); b4.translate(-2 * w, 0, 0); parts.push(b4); }
  [H * 0.62, H * 0.82].forEach((y, k) => { const arm = box(k ? 12 : 16, 0.5, 0.5); arm.translate(0, y, 0); parts.push(arm); });
  const top = box(0.5, 6, 0.5); top.translate(0, H + 2, 0); parts.push(top);
  return mergeGeometries(parts.map((p) => p.toNonIndexed()))!;
}
function cactus(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const t = new THREE.CylinderGeometry(0.28, 0.32, 3.6, 6); t.translate(0, 1.8, 0); parts.push(t);
  [[0.55, 1.6], [-0.5, 2.2]].forEach(([dx, y]) => { const h = new THREE.CylinderGeometry(0.16, 0.18, 0.9, 5); h.rotateZ(Math.PI / 2); h.translate(dx * 0.7, y, 0); parts.push(h); const v = new THREE.CylinderGeometry(0.2, 0.22, 1.5, 5); v.translate(dx * 1.1, y + 0.7, 0); parts.push(v); });
  return mergeGeometries(parts.map((p) => p.toNonIndexed()))!;
}
function palm(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const t = new THREE.CylinderGeometry(0.22, 0.34, 8, 6); t.translate(0, 4, 0); parts.push(t);
  for (let i = 0; i < 8; i++) { const l = box(0.5, 0.06, 4.2); l.translate(0, 0, -2.1); l.rotateX(0.5); l.rotateY((i / 8) * Math.PI * 2); l.translate(0, 8, 0); parts.push(l); }
  return mergeGeometries(parts.map((p) => p.toNonIndexed()))!;
}

function roofTex(rnd: () => number) {
  return tex(512, 512, (c, w, h) => {
    c.fillStyle = '#e8eae8'; c.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 64) for (let x = 0; x < w; x += 128) { c.fillStyle = `rgb(${226 + rnd() * 16},${228 + rnd() * 14},${226 + rnd() * 14})`; c.fillRect(x + 2, y + 2, 124, 60); }
    c.strokeStyle = '#b9bdb9'; c.lineWidth = 3; for (let y = 0; y <= h; y += 64) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); } for (let x = 0; x <= w; x += 128) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); }
  });
}
function intakeFrame(): THREE.BufferGeometry {
  const p = [box(0.35, 5, 0.35), box(0.35, 5, 0.35), box(2.8, 0.45, 0.45), box(1.1, 0.9, 0.9)];
  p[0].translate(-1.2, 2.5, 0); p[1].translate(1.2, 2.5, 0); p[2].translate(0, 5, 0); p[3].translate(0, 5.6, 0);
  return mergeGeometries(p.map((x) => x.toNonIndexed()))!;
}
function tree(): THREE.BufferGeometry {
  const t = new THREE.CylinderGeometry(0.25, 0.35, 3, 6); t.translate(0, 1.5, 0);
  const a = new THREE.IcosahedronGeometry(2.4, 0); a.scale(1.2, 0.9, 1.2); a.translate(0, 4.2, 0);
  const b = new THREE.IcosahedronGeometry(1.6, 0); b.translate(1.2, 4.9, 0.6);
  return mergeGeometries([t, a, b].map((x) => x.toNonIndexed()))!;
}

export function buildWorld(scene: THREE.Scene, quality: 'high' | 'low' = 'high', opts: { faixas?: boolean } = {}): World {
  const rnd = mulberry(20261113);
  const group = new THREE.Group(); scene.add(group);
  const hi = quality === 'high';
  const anim: ((t: number, dt: number, camZ: number) => void)[] = [];

  // ---------- Céu de tarde clara, luz, névoa leve ----------
  scene.background = new THREE.Color(0xf3cfa8);
  scene.fog = new THREE.Fog(0xeccbaa, 240, 4800);
  const sunDir = new THREE.Vector3(-0.62, 0.26, 0.74).normalize();
  const sun = new THREE.DirectionalLight(0xffc98a, 2.5); sun.position.copy(sunDir.clone().multiplyScalar(300)); scene.add(sun); scene.add(sun.target);
  if (quality === 'high') { sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); const sc = sun.shadow.camera; sc.left = -34; sc.right = 34; sc.top = 34; sc.bottom = -34; sc.near = 10; sc.far = 700; sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.05; }
  scene.add(new THREE.HemisphereLight(0xbcd4ff, 0x8a6a48, 1.15));
  const skyGeo = new THREE.SphereGeometry(5200, 24, 16); const cols: number[] = []; const pa = skyGeo.attributes.position;
  const cH = new THREE.Color(0xffb77e), cM = new THREE.Color(0x8fbcf2), cZ = new THREE.Color(0x2459cf), tmp = new THREE.Color();
  for (let i = 0; i < pa.count; i++) { const y = pa.getY(i) / 5200; if (y < 0.1) tmp.copy(cH); else if (y < 0.5) tmp.copy(cH).lerp(cM, (y - 0.1) / 0.4); else tmp.copy(cM).lerp(cZ, Math.min(1, (y - 0.5) / 0.5)); cols.push(tmp.r, tmp.g, tmp.b); }
  skyGeo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  const sky = new THREE.Mesh(skyGeo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false, toneMapped: false })); group.add(sky);
  const sunTex = tex(256, 256, (c) => { const g = c.createRadialGradient(128, 128, 4, 128, 128, 128); g.addColorStop(0, 'rgba(255,252,235,1)'); g.addColorStop(0.1, 'rgba(255,244,205,.9)'); g.addColorStop(0.35, 'rgba(255,225,170,.2)'); g.addColorStop(1, 'rgba(255,210,150,0)'); c.fillStyle = g; c.fillRect(0, 0, 256, 256); });
  const sunSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: sunTex, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, transparent: true, toneMapped: false })); sunSprite.scale.set(800, 800, 1); group.add(sunSprite);
  const cloudTex = tex(512, 256, (c, w, h) => {
    for (let i = 0; i < 26; i++) { const g = c.createRadialGradient(0, 0, 2, 0, 0, 60); g.addColorStop(0, 'rgba(255,255,255,.92)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.save(); c.translate(120 + rnd() * (w - 240), 80 + rnd() * (h - 160)); c.scale(1.3 + rnd() * 1.2, 0.5 + rnd() * 0.4); c.fillStyle = g; c.beginPath(); c.arc(0, 0, 60, 0, 7); c.fill(); c.restore(); }
    c.globalCompositeOperation = 'destination-in'; const m = c.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w / 2); m.addColorStop(0, 'rgba(0,0,0,1)'); m.addColorStop(0.7, 'rgba(0,0,0,.9)'); m.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = m; c.fillRect(0, 0, w, h);
  });
  const clouds: THREE.Sprite[] = [];
  for (let i = 0; i < (hi ? 18 : 9); i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloudTex, transparent: true, depthWrite: false, fog: false, opacity: 0.92, toneMapped: false })); sp.scale.set(900 + rnd() * 800, 300 + rnd() * 220, 1); sp.position.set(-3000 + rnd() * 6000, 650 + rnd() * 900, -1200 - rnd() * 3200); group.add(sp); clouds.push(sp); }
  anim.push(() => clouds.forEach((c, i) => { c.position.x += 0.15 * (1 + (i % 3) * 0.4); if (c.position.x > 3400) c.position.x = -3400; }));

  // ---------- Texturas ----------
  const road = (base: string, spots: string[], joints: boolean) => tex(256, 512, (c, w, h) => {
    c.fillStyle = base; c.fillRect(0, 0, w, h); speckle(c, w, h, 2600, spots, 3, rnd);
    if (joints) { c.strokeStyle = 'rgba(70,65,58,.45)'; c.lineWidth = 2; for (let y = 0; y < h; y += 128) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); } }
    c.fillStyle = '#f2f2f2'; c.fillRect(6, 0, 5, h); c.fillRect(w - 11, 0, 5, h);
    c.fillStyle = 'rgba(255,255,255,.75)'; for (let y = 0; y < h; y += 128) { c.fillRect(w / 3 - 2, y, 4, 60); c.fillRect((2 * w) / 3 - 2, y, 4, 60); }
  });
  const asphalt = road('#3e4044', ['#505357', '#2f3033', '#5d6063'], false);
  const concrete = road('#a9a49a', ['#bab5aa', '#96918a', '#c3beb3'], true);
  const rock = tex(512, 512, (c, w, h) => {
    c.fillStyle = '#a49d8e'; c.fillRect(0, 0, w, h);
    const cl = ['#c9c2b2', '#b6ae9e', '#8f8777', '#d6cfbf', '#9f9787'];
    for (let i = 0; i < 700; i++) { const x = rnd() * w, y = rnd() * h, r = 6 + rnd() * 16; c.fillStyle = cl[(rnd() * cl.length) | 0]; c.beginPath(); for (let k = 0; k < 7; k++) { const a = (k / 7) * 6.283 + rnd() * 0.5, rr = r * (0.7 + rnd() * 0.5); c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.8); } c.closePath(); c.fill(); c.strokeStyle = 'rgba(60,52,40,.35)'; c.lineWidth = 1; c.stroke(); }
  });
  const sand = tex(512, 512, (c, w, h) => {
    c.fillStyle = '#cfc29b'; c.fillRect(0, 0, w, h); speckle(c, w, h, 3200, ['#dacdaa', '#bcad82', '#a99b73'], 4, rnd);
    for (let i = 0; i < 280; i++) { const g = c.createRadialGradient(0, 0, 1, 0, 0, 34); const col = i % 3 ? '92,124,60' : '118,138,74'; g.addColorStop(0, `rgba(${col},.85)`); g.addColorStop(1, `rgba(${col},0)`); c.save(); c.translate(rnd() * w, rnd() * h); c.scale(1 + rnd() * 1.6, 0.6 + rnd() * 0.5); c.fillStyle = g; c.beginPath(); c.arc(0, 0, 34, 0, 7); c.fill(); c.restore(); }
  });
  const waterTex = tex(512, 512, (c, w, h) => {
    c.fillStyle = '#2b7180'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 560; i++) { c.fillStyle = `rgba(${150 + rnd() * 60},${200 + rnd() * 40},${210 + rnd() * 30},${0.05 + rnd() * 0.1})`; c.fillRect(rnd() * w, rnd() * h, 14 + rnd() * 70, 1 + rnd() * 2); }
  });
  const riverTex = tex(512, 512, (c, w, h) => {
    c.fillStyle = '#2aa39b'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 520; i++) { c.fillStyle = `rgba(220,255,250,${0.04 + rnd() * 0.1})`; c.fillRect(rnd() * w, rnd() * h, 20 + rnd() * 60, 1 + rnd() * 2); }
  });
  const foam = tex(256, 256, (c, w, h) => { c.fillStyle = '#25a894'; c.fillRect(0, 0, w, h); for (let i = 0; i < 420; i++) { c.fillStyle = `rgba(255,255,255,${0.2 + rnd() * 0.55})`; c.fillRect(rnd() * w, rnd() * h, 10 + rnd() * 50, 2 + rnd() * 5); } });
  const hazard = tex(128, 64, (c, w, h) => { c.fillStyle = '#f0c419'; c.fillRect(0, 0, w, h); c.fillStyle = '#1b1b1b'; for (let x = -h; x < w; x += 32) { c.beginPath(); c.moveTo(x, h); c.lineTo(x + 16, h); c.lineTo(x + 16 + h, 0); c.lineTo(x + h, 0); c.closePath(); c.fill(); } });
  const concTex = tex(256, 256, (c, w, h) => { c.fillStyle = '#b8b1a4'; c.fillRect(0, 0, w, h); speckle(c, w, h, 1600, ['#c8c1b4', '#a59e91', '#9a9386'], 3, rnd); c.fillStyle = 'rgba(90,80,70,.12)'; for (let i = 0; i < 18; i++) c.fillRect(rnd() * w, 0, 2 + rnd() * 3, h); });
  const M = {
    asphalt: lam(0xffffff, { map: asphalt }), concrete: lam(0xffffff, { map: concrete }), rock: lam(0xffffff, { map: rock }), sand: lam(0xe9e2c6, { map: sand }),
    water: new THREE.MeshBasicMaterial({ map: waterTex, toneMapped: false }), river: new THREE.MeshBasicMaterial({ map: riverTex, toneMapped: false }),
    hazard: lam(0xffffff, { map: hazard }), conc: lam(0xffffff, { map: concTex }), roof: new THREE.MeshLambertMaterial({ map: roofTex(rnd), emissive: 0x3a3a3a }),
    yellow: lam(0xe8ac1a), orange: lam(0xd9581e), white: lam(0xf6f6f6),
  };

  // ---------- Pista ----------
  group.add(ribbon([[-ROAD_HALF, 0.02], [ROAD_HALF, 0.02]], -260, V1, M.concrete, 12, 20));
  group.add(ribbon([[-ROAD_HALF, 0.02], [ROAD_HALF, 0.02]], V1, TRACK_END + 160, M.asphalt, 12, 20));

  // ---------- Lado do LAGO (esquerda) ----------
  // trecho de concreto: tomada d'água, paredão com pilares na água, pórticos amarelos pequenos
  group.add(ribbon([[-ROAD_HALF, 0], [-9.2, 0], [-9.2, -0.6], [-9.6, WATER_Y - 1]], -260, V1 + 6, M.conc, 8, 10));
  group.add(ribbon([[-ROAD_HALF - 0.9, 0.03], [-ROAD_HALF, 0.03]], -260, V1, M.hazard, 1.8, 3));
  const pierM: THREE.Matrix4[] = []; for (let s = -250; s < V1; s += 9) pierM.push(m4(-11.4, WATER_Y + 7, -s, 1, 1, 1));
  instC(group, box(3.6, 16, 2.4), M.conc, pierM);
  const frameM: THREE.Matrix4[] = []; for (let s = U0 + 6; s < U1; s += 13) frameM.push(m4(-8.1, 0, -s, 1, 1, 1, Math.PI / 2));
  instC(group, intakeFrame(), M.yellow, frameM);
  // crista de terra: enrocamento até a água
  const LEFT: [number, number][] = [[-ROAD_HALF, 0], [-8.2, -1.1], [-50, WATER_Y]];
  group.add(ribbon(LEFT, V1, TRACK_END + 200, M.rock, 24, 24));
  const rockMats: THREE.Matrix4[] = [], rockCols: THREE.Color[] = []; const rockPal = [0xbdb4a2, 0xa39a89, 0xd0c8b6, 0x918878].map((c) => new THREE.Color(c));
  for (let i = 0; i < (hi ? 1000 : 420); i++) { const s = V1 + rnd() * (TRACK_END + 180 - V1); const x = -8.4 - rnd() * 40; const k = 0.5 + rnd() * 1.5; rockMats.push(m4(x, profY(LEFT, x) + 0.15, -s, k, k * 0.7, k, rnd() * 3)); rockCols.push(rockPal[(rnd() * 4) | 0]); }
  instC(group, new THREE.IcosahedronGeometry(1, 0), lam(0xffffff), rockMats, rockCols);
  // lago
  const lake = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6400), M.water); lake.rotation.x = -Math.PI / 2; lake.position.set(-2980, WATER_Y, -1500); group.add(lake);
  waterTex.repeat.set(30, 32); anim.push((t) => { waterTex.offset.set(t * 0.002, t * 0.004); });
  // tanques-rede, barcos e boias perto da margem do lago
  const cageM: THREE.Matrix4[] = [], floatM: THREE.Matrix4[] = [];
  for (let row = 0; row < 3; row++) for (let i = 0; i < 22; i++) { const x = -90 - row * 22, s = 520 + i * 12 + row * 6; cageM.push(m4(x, WATER_Y + 0.05, -s, 7, 0.15, 7)); floatM.push(m4(x + 3.4, WATER_Y + 0.2, -s + 3.4, 0.5, 0.4, 0.5)); }
  instC(group, box(1, 1, 1), lam(0x1a3a52), cageM); instC(group, new THREE.CylinderGeometry(1, 1, 1, 6), lam(0xf0f0f0), floatM);
  const boat = (() => { const h = box(1.6, 0.8, 5.5), c = box(1.4, 1.1, 1.6); c.translate(0, 0.9, -0.6); return mergeGeometries([h.toNonIndexed(), c.toNonIndexed()])!; })();
  group.add(inst(boat, lam(0xf5f5f5), [[-70, 600], [-95, 690], [-130, 780], [-60, 840]].map(([x, s]) => m4(x, WATER_Y + 0.4, -s, 1, 1, 1, rnd() * 3))));
  group.add(inst(new THREE.ConeGeometry(0.6, 1.5, 8), lam(0xf2c812), Array.from({ length: 16 }, (_, i) => m4(-26 - rnd() * 18, WATER_Y + 0.4, -(-40 + i * 70), 1))));

  // ---------- Lado do RIO (direita) ----------
  // calçada e grade branca no concreto
  group.add(ribbon([[ROAD_HALF, 0], [9.4, 0]], -260, V1, M.conc, 6, 8));
  const whiteM: THREE.Matrix4[] = []; for (let s = -250; s < V1; s += 3) { whiteM.push(m4(9.2, 0.6, -s, 1, 1, 1), m4(-9.0, 0.6, -s, 1, 1, 1)); }
  instC(group, box(0.09, 1.2, 0.09), M.white, whiteM);
  const beam = (x: number, s0: number, s1: number, y: number, mat: THREE.Material, h = 0.1) => { const b = new THREE.Mesh(box(0.1, h, s1 - s0), mat); b.position.set(x, y, -(s0 + s1) / 2); group.add(b); };
  [9.2, -9.0].forEach((x) => { beam(x, -250, V1, 1.2, M.white); beam(x, -250, V1, 0.7, M.white); });
  // casa de força: telhado branco em placas, faixa vinho, paredão com letreiro no começo
  const roofW = 25, roofX = 9.6 + roofW / 2;
  const roof = new THREE.Mesh(box(roofW, 0.6, U1 - U0), M.roof); roof.position.set(roofX, -1.1, -(U0 + U1) / 2); group.add(roof);
  (M.roof.map as THREE.Texture).repeat.set(3, 14);
  const maroon = new THREE.Mesh(box(0.6, 4.2, U1 - U0), lam(0x8a3a34)); maroon.position.set(9.6 + roofW, -3.2, -(U0 + U1) / 2); group.add(maroon);
  const win = new THREE.Mesh(box(0.65, 1.2, U1 - U0 - 4), lam(0x2b2f36)); win.position.set(9.6 + roofW, -2.4, -(U0 + U1) / 2); group.add(win);
  const ph = new THREE.Mesh(box(roofW, 24, U1 - U0), M.conc); ph.position.set(roofX, -13.4, -(U0 + U1) / 2); group.add(ph);
  // paredão com o letreiro (de frente pra largada)
  const blockX = roofX + 12;
  const block = new THREE.Mesh(box(roofW + 1, 32, 12), M.conc); block.position.set(blockX, -6, -(U0 - 6)); group.add(block);
  const signT = labelTex([{ t: 'USINA HIDRELÉTRICA', size: 70, color: '#0f3f8a', weight: 900 }, { t: 'DE SOBRADINHO', size: 70, color: '#0f3f8a', weight: 900 }], 1024, 300, null);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(20, 5.9), new THREE.MeshBasicMaterial({ map: signT, transparent: true })); sign.position.set(blockX, 4.5, -(U0 - 12) + 0.02); group.add(sign);
  // pórticos amarelos grandes por cima da pista
  [[95, 1], [300, 1], [-120, 0.85]].forEach(([s, k]) => { const g = gantry(); g.scale.setScalar(k); g.position.set(0, 0, -s); group.add(g); });
  // vertedouro: pilares, comportas e a água jorrando
  const pierV: THREE.Matrix4[] = []; for (let i = 0; i < 10; i++) pierV.push(m4(19, -9, -(U1 + 10 + i * 15), 1, 1, 1));
  instC(group, box(20, 20, 3), M.conc, pierV);
  instC(group, box(0.6, 4.4, 11), lam(0x7d4b2a), Array.from({ length: 9 }, (_, i) => m4(9.6, -2.4, -(U1 + 17.5 + i * 15))));
  for (let i = 0; i < 9; i++) {
    const ft = foam.clone(); ft.needsUpdate = true; ft.repeat.set(4, 1); ft.wrapS = ft.wrapT = THREE.RepeatWrapping;
    const chute = new THREE.Mesh(new THREE.PlaneGeometry(38, 11.4), new THREE.MeshBasicMaterial({ map: ft, side: THREE.DoubleSide, toneMapped: false }));
    chute.rotation.x = -Math.PI / 2; const sl = new THREE.Group(); sl.add(chute); chute.position.set(18.5, 0, 0); sl.rotation.z = -0.38; sl.position.set(10, -7, -(U1 + 17.5 + i * 15)); group.add(sl);
    anim.push((t) => { ft.offset.x = -t * 1.2; });
  }
  const mistM: THREE.Matrix4[] = []; for (let i = 0; i < 70; i++) mistM.push(m4(44 + rnd() * 18, GROUND_Y + 1.5 + rnd() * 4, -(U1 + rnd() * 140), 2 + rnd() * 3.5));
  group.add(inst(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.42 }), mistM));
  // aterro de jusante na crista de terra, com caatinga
  const RIGHT: [number, number][] = [[ROAD_HALF, 0], [8.2, -1], [34, -19], [64, GROUND_Y]];
  group.add(ribbon(RIGHT, V1, TRACK_END + 200, M.sand, 28, 28));
  const postM: THREE.Matrix4[] = []; for (let s = V1; s < TRACK_END + 160; s += 4) postM.push(m4(-ROAD_HALF - 0.35, 0.45, -s), m4(ROAD_HALF + 0.35, 0.45, -s));
  instC(group, box(0.14, 0.95, 0.14), lam(0x9aa0a8), postM);
  [-ROAD_HALF - 0.35, ROAD_HALF + 0.35].forEach((x) => beam(x, V1, TRACK_END + 160, 0.72, lam(0xbcc1c8), 0.28));
  const lampM: THREE.Matrix4[] = []; for (let s = -200; s < TRACK_END + 100; s += 50) lampM.push(m4(ROAD_HALF + (s < V1 ? 3.0 : 0.9), 0, -s));
  const pole = (() => { const p = [box(0.22, 9, 0.22), box(2.4, 0.18, 0.22), box(0.7, 0.2, 0.45)]; p[0].translate(0, 4.5, 0); p[1].translate(-1.1, 9, 0); p[2].translate(-2.2, 8.9, 0); return mergeGeometries(p.map((x) => x.toNonIndexed()))!; })();
  instC(group, pole, lam(0x6d7178), lampM);
  const cactusM: THREE.Matrix4[] = [], scrubM: THREE.Matrix4[] = [], scrubC: THREE.Color[] = []; const greens = [0x5f8a3a, 0x7a9a45, 0x4e7a34, 0x8a8f4a].map((c) => new THREE.Color(c));
  for (let i = 0; i < (hi ? 160 : 60); i++) { const s = V1 + 10 + rnd() * 760; const x = 10 + rnd() * 70; cactusM.push(m4(x, Math.max(GROUND_Y, profY(RIGHT, x)), -s, 0.9 + rnd() * 1.2, 0.9 + rnd() * 1.5, 0.9 + rnd() * 1.2, rnd() * 6)); }
  for (let i = 0; i < (hi ? 560 : 220); i++) { const s = V1 + rnd() * 820; const x = 9 + rnd() * 120; const k = 0.8 + rnd() * 1.8; scrubM.push(m4(x, Math.max(GROUND_Y, profY(RIGHT, x)) + 0.3, -s, k, k * 0.6, k)); scrubC.push(greens[(rnd() * 4) | 0]); }
  instC(group, cactus(), lam(0x4f8a3b), cactusM); instC(group, new THREE.IcosahedronGeometry(1, 0), lam(0xffffff), scrubM, scrubC);
  // chão da jusante e o rio verde-água com ilhotas
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6400), M.sand); ground.rotation.x = -Math.PI / 2; ground.position.set(3020, GROUND_Y, -1500); group.add(ground); sand.repeat.set(160, 170);
  const river = new THREE.Mesh(new THREE.PlaneGeometry(2400, 1500), M.river); river.rotation.x = -Math.PI / 2; river.position.set(46 + 1200, GROUND_Y + 0.12, -(U0 + 700)); group.add(river);
  riverTex.repeat.set(20, 12); anim.push((t) => { riverTex.offset.set(t * 0.01, 0); });
  const isleM: THREE.Matrix4[] = []; for (let i = 0; i < 26; i++) isleM.push(m4(150 + rnd() * 900, GROUND_Y + 0.2, -(rnd() * 1300), 10 + rnd() * 40, 1.2, 6 + rnd() * 18, rnd() * 3));
  group.add(inst(new THREE.SphereGeometry(1, 10, 6), lam(0x5d8a3e), isleM));
  // torres de transmissão (uma dentro do rio, como na foto) e a subestação perto da largada
  const towerM: THREE.Matrix4[] = [[140, 175], [210, 330], [300, 470], [380, 620]].map(([x, s]) => m4(x, GROUND_Y, -s, 0.9));
  group.add(inst(tower(), lam(0x8a9097), towerM));
  const lineV: number[] = []; const tp = [[140, 175], [210, 330], [300, 470], [380, 620]];
  for (let i = 0; i < tp.length - 1; i++) for (let k = -1; k <= 1; k++) lineV.push(tp[i][0] + k * 7, GROUND_Y + 30, -tp[i][1], tp[i + 1][0] + k * 7, GROUND_Y + 30, -tp[i + 1][1]);
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(lineV, 3)); group.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0x3a3d42 })));
  const subM: THREE.Matrix4[] = []; for (let i = 0; i < (hi ? 26 : 12); i++) subM.push(m4(50 + rnd() * 90, GROUND_Y, -(-200 + rnd() * 230), 0.25 + rnd() * 0.12));
  instC(group, tower(), lam(0x9aa0a7), subM);
  // rotatória, gramado e árvores antes da usina (onde começa a corrida)
  const lawn = new THREE.Mesh(new THREE.PlaneGeometry(120, 260), lam(0x6aa84a)); lawn.rotation.x = -Math.PI / 2; lawn.position.set(70, -0.4, 120); group.add(lawn);
  const ring = new THREE.Mesh(new THREE.RingGeometry(16, 22, 40), lam(0x45484d)); ring.rotation.x = -Math.PI / 2; ring.position.set(34, -0.32, 150); group.add(ring);
  const treeM: THREE.Matrix4[] = []; for (let i = 0; i < 40; i++) treeM.push(m4(16 + rnd() * 90, -0.4, -(-40 - rnd() * 220), 0.9 + rnd() * 0.6, 0.9 + rnd() * 0.5, 0.9 + rnd() * 0.6, rnd() * 6));
  instC(group, tree(), lam(0x3f7d34), treeM);

  // ---------- Obras na pista (placa e semáforo) ----------
  const signPost = (lines: { t: string; size: number; color: string }[], w: number, h: number, bg: string, x: number, s: number, y: number, ry = 0) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: labelTex(lines, 512, Math.round(512 * (h / w)), bg, '#111'), side: THREE.DoubleSide })); m.position.set(x, y, -s); m.rotation.y = ry; group.add(m);
    const post = new THREE.Mesh(box(0.15, y, 0.15), lam(0x666b72)); post.position.set(x, y / 2 - 0.1, -s); group.add(post);
  };
  const obraTxt = [{ t: 'ATENÇÃO', size: 92, color: '#111' }, { t: 'OBRAS', size: 92, color: '#111' }, { t: 'A 100 m', size: 92, color: '#111' }];
  signPost(obraTxt, 2.6, 3.2, '#f4c20d', 7.3, OBRAS[0] - 30, 3.2, 0.12);
  signPost(obraTxt, 2.6, 3.2, '#f4c20d', -7.3, OBRAS[0] - 10, 3.2, -0.12);
  const semaf = new THREE.Group(); const sp = new THREE.Mesh(box(0.2, 5.5, 0.2), lam(0x555a60)); sp.position.y = 2.75; semaf.add(sp);
  const sb = new THREE.Mesh(box(0.7, 1.9, 0.5), lam(0x1b1b1b)); sb.position.set(0, 5.5, 0); semaf.add(sb);
  const lights = [0x2ecc40, 0xf1c40f, 0xff2d2d].map((c, i) => { const l = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), new THREE.MeshBasicMaterial({ color: 0x333333 })); l.position.set(0, 6.1 - i * 0.6, 0.26); semaf.add(l); return { l, c }; });
  semaf.position.set(7.2, 0, -(OBRAS[0] + 25)); group.add(semaf);
  anim.push((t) => { const on = Math.floor(t / 2) % 3; lights.forEach((x, i) => (x.l.material as THREE.MeshBasicMaterial).color.setHex(i === 2 - on ? x.c : 0x333333)); });
  const coneG = (() => { const c = new THREE.ConeGeometry(0.28, 0.75, 8); c.translate(0, 0.375, 0); const b = box(0.62, 0.06, 0.62); b.translate(0, 0.03, 0); return mergeGeometries([c.toNonIndexed(), b.toNonIndexed()])!; })();
  const sideCones: THREE.Matrix4[] = []; for (let s = OBRAS[0]; s <= OBRAS[1]; s += 3.2) sideCones.push(m4(-ROAD_HALF + 0.4, 0.02, -s), m4(ROAD_HALF - 0.4, 0.02, -s));
  group.add(inst(coneG, lam(0xff6a13), sideCones));

  // ---------- Faixas da vaquejada ----------
  const flagCols = [0xf97316, 0xfbbf24, 0x2563eb, 0xf43f5e, 0x16a34a, 0x7c3aed];
  const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([-0.4, 0, 0, 0.4, 0, 0, 0, -0.8, 0], 3)); tri.computeVertexNormals();
  (opts.faixas === false ? [] : FAIXAS).forEach((f, idx) => {
    const zone = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_HALF * 2, f.s1 - f.s0), new THREE.MeshBasicMaterial({ color: 0xffd36b, transparent: true, opacity: 0.28 })); zone.rotation.x = -Math.PI / 2; zone.position.set(0, 0.05, -(f.s0 + f.s1) / 2); group.add(zone);
    [f.s0, f.s1].forEach((s) => {
      const line = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_HALF * 2, 0.9), lam(0xffffff)); line.rotation.x = -Math.PI / 2; line.position.set(0, 0.06, -s); group.add(line);
      [-1, 1].forEach((sx) => { const p = new THREE.Mesh(box(0.22, 6.2, 0.22), lam(0x6b4a2b)); p.position.set(sx * 7.6, 3.1, -s); group.add(p); });
      const fm: THREE.Matrix4[] = [], fc: THREE.Color[] = []; for (let i = 0; i < 16; i++) { const t = (i + 0.5) / 16; fm.push(m4(-7.6 + 15.2 * t, 5.6 - Math.sin(t * Math.PI) * 0.7, -s)); fc.push(new THREE.Color(flagCols[i % 6])); }
      group.add(inst(tri, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), fm, fc));
    });
    const banner = new THREE.Mesh(new THREE.PlaneGeometry(8, 1.6), new THREE.MeshBasicMaterial({ map: labelTex([{ t: `FAIXA ${idx + 1}`, size: 120, color: '#fff' }], 512, 102, '#ea580c', '#fff'), side: THREE.DoubleSide })); (banner.material as THREE.MeshBasicMaterial).side = THREE.FrontSide; banner.position.set(0, 6.9, -f.s0); group.add(banner); const bb = banner.clone(); bb.rotation.y = Math.PI; bb.position.z -= 0.02; group.add(bb);
  });

  // ---------- O Morro: cone de topo achatado no fim da crista, com antena ----------
  const nz = (x: number, y: number, z: number, k: number) => { const v = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719 + k * 17.17) * 43758.5453; return v - Math.floor(v); };
  const hill = (rt: number, rb: number, h: number, seed: number, col: number, x: number, z: number, y0: number, veg = 0.55) => {
    const g = new THREE.CylinderGeometry(rt, rb, h, 40, 12, false); const p = g.attributes.position; const cs: number[] = [];
    const rockC = new THREE.Color(col), green = new THREE.Color(0x5d6f3e), topC = new THREE.Color(col).multiplyScalar(0.75);
    for (let i = 0; i < p.count; i++) {
      const px = p.getX(i), py = p.getY(i), pz = p.getZ(i); const yy = py / h + 0.5; const ang = Math.atan2(pz, px);
      const k = 1 + (nz(Math.cos(ang) * 3, yy * 7, Math.sin(ang) * 3, seed) - 0.5) * 0.18 + 0.04 * Math.sin(yy * 26 + seed);
      p.setX(i, px * k); p.setZ(i, pz * k); if (yy < 0.985) p.setY(i, py + (nz(Math.cos(ang) * 4, yy * 9, Math.sin(ang) * 4, seed + 1) - 0.5) * 5);
      const n = nz(px * 0.04, py * 0.04, pz * 0.04, seed);
      const c = yy > 0.92 ? topC.clone() : rockC.clone().lerp(green, yy < veg ? 0.75 - yy * 0.5 + n * 0.25 : n * 0.3);
      c.multiplyScalar(0.9 + n * 0.2); cs.push(c.r, c.g, c.b);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(cs, 3)); g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true })); m.position.set(x, y0 + h / 2, z); group.add(m); return m;
  };
  hill(MORRO.top, MORRO.r, MORRO.h, 7, 0x6b5a48, MORRO.x, -MORRO.s, WATER_Y);
  const antenna = new THREE.Group(); const mast = new THREE.Mesh(box(0.8, 30, 0.8), lam(0x9aa0a7)); mast.position.y = 15; antenna.add(mast);
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(1.2, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff2020, fog: false })); beacon.position.y = 31; antenna.add(beacon);
  antenna.position.set(MORRO.x + 6, WATER_Y + MORRO.h - 1, -MORRO.s); group.add(antenna);
  // cruz branca no alto do morro, como na foto da barragem
  const cruz = new THREE.Group(); const cm = lam(0xf4f1ea);
  const cv = new THREE.Mesh(box(2.2, 26, 2.2), cm); cv.position.y = 13; cruz.add(cv); const ch = new THREE.Mesh(box(13, 2.2, 2.2), cm); ch.position.y = 19; cruz.add(ch);
  cruz.position.set(MORRO.x - 10, WATER_Y + MORRO.h - 1, -MORRO.s); group.add(cruz);
  anim.push((t) => { (beacon.material as THREE.MeshBasicMaterial).color.setHex(Math.floor(t * 1.4) % 2 ? 0xff2020 : 0x501010); });
  // serras de topo chato no horizonte
  hill(200, 430, 120, 11, 0x6f6c7a, -1500, -2900, WATER_Y, 0.2); hill(150, 360, 95, 13, 0x6f6c7a, 1300, -3300, GROUND_Y, 0.2);
  hill(280, 560, 140, 17, 0x6b6878, 400, -4100, GROUND_Y, 0.2); hill(170, 400, 105, 19, 0x6b6878, -600, -3900, WATER_Y, 0.2);
  // casinhas na margem do lago, perto do morro
  const houseM: THREE.Matrix4[] = [], houseC: THREE.Color[] = []; const hc = [0xe9dfcf, 0xf3e7c9, 0xd9b99b, 0xc9d6c7].map((c) => new THREE.Color(c));
  for (let i = 0; i < 60; i++) { houseM.push(m4(-260 - rnd() * 80, WATER_Y + 2.5, -(820 + i * 8 + rnd() * 6), 6 + rnd() * 4, 3, 6 + rnd() * 4)); houseC.push(hc[(rnd() * 4) | 0]); }
  instC(group, box(1, 1, 1), lam(0xffffff), houseM, houseC, 300);
  instC(group, box(1, 0.25, 1), lam(0xb5532f), houseM.map((m) => { const c = m.clone(); c.elements[13] += 2.1; c.elements[0] *= 1.08; c.elements[10] *= 1.08; return c; }), undefined, 300);

  // ---------- Chegada: porteira de Sobradinho no pé do morro ----------
  const arch = new THREE.Group();
  [-1, 1].forEach((sx) => { const p = new THREE.Mesh(box(0.7, 9, 0.7), lam(0x6b4a2b)); p.position.set(sx * 8, 4.5, 0); arch.add(p); });
  const bannerF = new THREE.Mesh(new THREE.PlaneGeometry(17, 3.6), new THREE.MeshBasicMaterial({ map: labelTex([{ t: 'SOBRADINHO', size: 92, color: '#fff' }, { t: 'BAHIA', size: 56, color: '#ffe08a' }], 1024, 216, '#c2410c', '#fbbf24'), side: THREE.DoubleSide })); (bannerF.material as THREE.MeshBasicMaterial).side = THREE.FrontSide; bannerF.position.set(0, 8.3, 0); arch.add(bannerF); const bf2 = bannerF.clone(); bf2.rotation.y = Math.PI; bf2.position.z = -0.02; arch.add(bf2);
  const bf: THREE.Matrix4[] = [], bfc: THREE.Color[] = []; for (let i = 0; i < 20; i++) { const t = (i + 0.5) / 20; bf.push(m4(-8 + 16 * t, 6.6 - Math.sin(t * Math.PI) * 0.8, 0)); bfc.push(new THREE.Color(flagCols[i % 6])); }
  arch.add(inst(tri, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), bf, bfc));
  arch.position.set(0, 0, -TRACK_END); group.add(arch);

  return {
    group,
    update(t, dt, camZ) { anim.forEach((a) => a(t, dt, camZ)); sun.target.position.set(0, 0, camZ - 8); sun.position.set(sunDir.x * 300, sunDir.y * 300, camZ - 8 + sunDir.z * 300); sky.position.set(0, 0, camZ); sunSprite.position.set(sunDir.x * 4800, sunDir.y * 4800, camZ + sunDir.z * 4800); },
  };
}
