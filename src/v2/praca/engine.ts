// Boi na Praça: mundo aberto. Acha o boi solto, laça, leva pro curral do meio. A festa é montada pelo total da cidade.
import * as THREE from 'three';
import { audio } from '../barragem/audio';
import { createBull, createRider, type Bull, type Rider } from '../laco/actors';
import { COATS } from '../laco/coats';
import { loadModels, modelBull, modelRider, modelsReady } from '../laco/models';
import { leve } from '../laco/leve';
import { CURRAL, INICIO, montaPraca } from './lugar';
import { borda, prende } from './planta';
import type { Outro } from './net';

export const ACENOS = ['👋', '🤠', '👏', '😂', '🔥', '🐂'];
export const OURO_CADA = 600, OURO_DURA = 180;
/** Segundos até o dourado chegar (0 = está solto agora) e quanto falta pra ele ir embora. Vale igual pra todo mundo. */
export const ouro = (ms = Date.now()) => { const s = (ms / 1000) % OURO_CADA; return s < OURO_DURA ? { solto: true, falta: Math.ceil(OURO_DURA - s) } : { solto: false, falta: Math.ceil(OURO_CADA - s) }; };
export interface Hud { trava: boolean; perto: boolean; puxa: number; seta: number | null; alvo: 'boi' | 'curral' | 'ouro'; dist: number; combo: number }
export interface Cb { hud(h: Hud): void; diz(t: string, tipo: 'bom' | 'ruim' | 'info'): void; entrega(o: { ouro: boolean; pts: number; combo: number; x: number; z: number; r: number }): void; anda(x: number, z: number, r: number, v: number, w: number): void }
export interface PracaGame { stick(x: number, y: number): void; lacar(): void; vitrine(on: boolean): void; festa(n: number): void; entra(o: Outro): void; sai(id: string): void; mexe(l: [string, number, number, number, number, number][]): void; aceno(id: string | null, k: number): void; dispose(): void; debug: any }
interface Boi { b: Bull; x: number; z: number; r: number; v: number; alvo: number; muda: number; st: 'solto' | 'preso' | 'curral' | 'fora'; ouro: boolean; t: number; medo: number; sz: number }

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)); const clamp = THREE.MathUtils.clamp;
export async function criaPraca(el: HTMLElement, cb: Cb, o: { quality: 'high' | 'low' }): Promise<PracaGame> {
  const hi = o.quality === 'high'; await loadModels().catch(() => false);
  const R = new THREE.WebGLRenderer({ antialias: hi, powerPreference: 'high-performance' }); let dpr = Math.min(window.devicePixelRatio || 1, hi ? 1.75 : 1.25);
  R.setPixelRatio(dpr); R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.25; R.shadowMap.enabled = hi; R.shadowMap.type = THREE.PCFSoftShadowMap; el.appendChild(R.domElement); R.domElement.style.cssText = 'display:block;width:100%;height:100%';
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(58, 1, 0.5, hi ? 900 : 1000); const L = montaPraca(scene, R, hi);
  if (!hi) leve(scene); const novoRider = (): Rider => { const r = modelsReady() ? modelRider() : createRider(); if (!hi) leve(r.group); return r; }, novoBoi = (c: string): Bull => { const b = modelsReady() ? modelBull(COATS[c]) : createBull(COATS[c]); if (!hi) leve(b.group); return b; };
  const eu = novoRider(); scene.add(eu.group); const P = { x: INICIO.x, z: INICIO.z, r: 0.06, v: 0 }; let sx = 0, sy = 0, camR = 0, t = 0, desvio = 0, desvT = -9, vit = false; let gira = 0, desvQ = 0, arma = 0, ladoB = 1, emp = 0; let rumo: { q: number; t: number; a: number } | null = null;
  const somT = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d')!, g = x.createRadialGradient(32, 32, 2, 32, 32, 32); g.addColorStop(0, 'rgba(0,0,0,.75)'); g.addColorStop(0.5, 'rgba(0,0,0,.34)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  const somG = new THREE.PlaneGeometry(1.7, 3.3).rotateX(-Math.PI / 2), somM = new THREE.MeshBasicMaterial({ map: somT, transparent: true, opacity: hi ? 0.55 : 0.8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  const sombra = (g: THREE.Object3D) => { const s = new THREE.Mesh(somG, somM); s.position.y = 0.04; g.add(s); }; sombra(eu.group);

  // ---------- física simples: círculos e caixas ----------
  const curralO = { x: CURRAL.x, z: CURRAL.z, r: CURRAL.r + 0.2 };
  let ultV = { k: null as unknown, f: 0, i: 0, t: -99 }; let quem = curralO as { x: number; z: number; pt?: [number, number][]; hx?: number; hz?: number }, volta: { x: number; z: number; t: number; q: number; cx: number; cz: number; fim: boolean } | null = null; // último obstáculo tocado
  const solta = (q: { x: number; z: number }, pr: number) => { let bateu = false; for (const c of [curralO, ...L.obst] as typeof L.obst) { if (c.r) { const dx = q.x - c.x, dz = q.z - c.z, d = Math.hypot(dx, dz), m = c.r + pr; if (d < m) { const k = d < 0.01 ? 0 : m / d; q.x = c.x + (k ? dx * k : m); q.z = c.z + dz * k; bateu = true; quem = c; } } else { const hx = c.hx! + pr, hz = c.hz! + pr, dx = q.x - c.x, dz = q.z - c.z; if (Math.abs(dx) < hx && Math.abs(dz) < hz) { if (hx - Math.abs(dx) < hz - Math.abs(dz)) q.x = c.x + Math.sign(dx || 1) * hx; else q.z = c.z + Math.sign(dz || 1) * hz; bateu = true; quem = c; } } }
    const bx = q.x, bz = q.z; if (prende(q, 1)) { bateu = true; quem = { x: bx + (bx - q.x) * 50, z: bz + (bz - q.z) * 50 }; } return bateu; };

  // ---------- bois ----------
  const cores = ['rapadura', 'corisco', 'tiro-e-queda', 'sossego', 'ventania'].slice(0, hi ? 5 : 3); const bois: Boi[] = []; let rs = (Date.now() & 0xffff) + 1; const rnd = () => { rs = (rs * 16807) % 2147483647; return rs / 2147483647; };
  const nasce = (q: Boi, longe = 26) => { for (let i = 0; i < 80; i++) { const a = rnd() * 6.283, d = longe + rnd() * 38; q.x = P.x + Math.cos(a) * d; q.z = P.z + Math.sin(a) * d; if (borda(q.x, q.z) > 5 && !solta({ x: q.x, z: q.z }, 1.8)) break; if (i === 79) { q.x = 11; q.z = 40; } } q.r = q.alvo = rnd() * 6.28; q.v = 1.5; q.st = 'solto'; q.medo = 0; q.b.group.visible = true; };
  const cria = (c: string, ou: boolean) => { const q: Boi = { b: novoBoi(c), x: 0, z: 0, r: 0, v: 0, alvo: 0, muda: 0, st: 'fora', ouro: ou, t: 0, medo: 0, sz: 0 }; q.b.group.visible = false; sombra(q.b.group); scene.add(q.b.group); bois.push(q); return q; };
  cores.forEach((c) => nasce(cria(c, false), 16)); { const q = bois[0]; q.x = INICIO.x - 3; q.z = INICIO.z - 22; q.r = q.alvo = 0.5; } // o primeiro já aparece na frente
  const dour = cria('dourado', true); const halo = new THREE.PointLight(0xffc13a, 0, 16, 1.4); if (hi) scene.add(halo);

  // ---------- laço ----------
  const corda = new THREE.MeshLambertMaterial({ color: 0xf0d9a0, emissive: 0x7a6230 }); const NS = 12; const seg = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.04, 0.04, 1, 5), corda, NS); seg.frustumCulled = false; seg.visible = false; scene.add(seg);
  const aro = new THREE.Mesh(new THREE.TorusGeometry(1, 0.05, 6, 28), corda); aro.visible = false; scene.add(aro);
  const mira = new THREE.Mesh(new THREE.RingGeometry(1.7, 2, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x3ddc84, transparent: true, opacity: 0.9, depthWrite: false, fog: false })); mira.position.y = 0.1; mira.visible = false; scene.add(mira);
  const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), D = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), Q = new THREE.Quaternion(), M = new THREE.Matrix4(), SC = new THREE.Vector3();
  const desenha = (a: THREE.Vector3, b: THREE.Vector3, cai: number) => { let ax = a.x, ay = a.y, az = a.z; for (let i = 0; i < NS; i++) { const k = (i + 1) / NS; const x = a.x + (b.x - a.x) * k, y = a.y + (b.y - a.y) * k - Math.sin(k * Math.PI) * cai, z = a.z + (b.z - a.z) * k; D.set(x - ax, y - ay, z - az); const l = D.length() || 0.001; Q.setFromUnitVectors(UP, D.divideScalar(l)); C.set((x + ax) / 2, (y + ay) / 2, (z + az) / 2); SC.set(1, l, 1); seg.setMatrixAt(i, M.compose(C, Q, SC)); ax = x; ay = y; az = z; } seg.instanceMatrix.needsUpdate = true; seg.visible = true; };
  let trava: Boi | null = null, preso: Boi | null = null, jogo: { q: Boi; k: number; ok: boolean } | null = null, forca = 1, recarga = 0, combo = 0, ultEnt = -99, feitos = 0;
  const alcance = (q: Boi) => (q.ouro ? 8.5 : 10);
  const acha = () => { trava = null; let m = 99; for (const q of bois) { if (q.st !== 'solto') continue; const dx = q.x - P.x, dz = q.z - P.z, d = Math.hypot(dx, dz); if (d > 15) continue; const a = Math.abs(wrap(Math.atan2(-dx, -dz) - P.r)); if (a > (d < 10 ? 2 : 1.0)) continue; const s = d + a * 3; if (s < m) { m = s; trava = q; } } };
  const larga = (msg?: string) => { if (preso) { preso.st = 'solto'; preso.medo = 4; preso.v = 10; preso = null; } if (msg) { cb.diz(msg, 'ruim'); audio.miss(); combo = 0; } };

  // ---------- os outros vaqueiros ----------
  interface Gente { o: Outro; tx: number; tz: number; tr: number; r: Rider | null; nome: THREE.Sprite; ac: THREE.Sprite | null; act: number }
  const gente = new Map<string, Gente>(), MAXG = hi ? 9 : 4;
  const texto = (s: string, emoji = false) => { const c = document.createElement('canvas'); c.width = emoji ? 128 : 512; c.height = 128; const x = c.getContext('2d')!; x.font = emoji ? '92px sans-serif' : "800 58px 'Plus Jakarta Sans', Arial, sans-serif"; x.textAlign = 'center'; x.textBaseline = 'middle'; if (!emoji) { x.lineWidth = 12; x.strokeStyle = 'rgba(5,10,40,.85)'; x.strokeText(s, 256, 64); } x.fillStyle = '#fff'; x.fillText(s, c.width / 2, 68); const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, transparent: true, depthWrite: false, fog: false })); sp.scale.set(emoji ? 1.5 : 4.4, emoji ? 1.5 : 1.1, 1); return sp; };
  const some = (s: THREE.Sprite) => { s.parent?.remove(s); s.material.map?.dispose(); s.material.dispose(); };
  let meuAc: THREE.Sprite | null = null, meuAcT = 0;
  const aceno = (id: string | null, k: number) => { const e = ACENOS[k]; if (!e) return; const s = texto(e, true); s.position.y = 4.1; if (!id) { if (meuAc) some(meuAc); meuAc = s; meuAcT = t + 2.6; eu.group.add(s); return; } const g = gente.get(id); if (!g?.r) { some(s); return; } if (g.ac) some(g.ac); g.ac = s; g.act = t + 2.6; g.r.group.add(s); };

  // ---------- passo ----------
  const passaBoi = (q: Boi, dt: number) => {
    q.t += dt;
    if (q.st === 'curral') { const k = Math.min(1, q.t / 0.9), a = q.sz * 2.4; const tx = CURRAL.x + Math.cos(a) * 3.6, tz = CURRAL.z + Math.sin(a) * 3.6; q.x += (tx - q.x) * Math.min(1, dt * 5); q.z += (tz - q.z) * Math.min(1, dt * 5); q.v = k < 1 ? 7 : 0; if (q.t > 9 && !q.ouro) nasce(q); else if (q.t > 9) { q.st = 'fora'; q.b.group.visible = false; } }
    else if (q.st === 'preso') { const lx = P.x + Math.cos(P.r) * 2.7 * ladoB + Math.sin(P.r) * 0.6, lz = P.z - Math.sin(P.r) * 2.7 * ladoB + Math.cos(P.r) * 0.6, longe = Math.hypot(P.x - q.x, P.z - q.z) > 7; const dx = (longe ? P.x : lx) - q.x, dz = (longe ? P.z : lz) - q.z, d = Math.hypot(dx, dz); const quer = d > 0.5 ? Math.min(14, d * 3.2 + P.v * 0.75) : P.v * 0.9; q.v += (quer - q.v) * Math.min(1, dt * 6); q.r += wrap((d > 1.6 ? Math.atan2(-dx, -dz) : P.r) + Math.sin(t * 5) * 0.12 - q.r) * Math.min(1, dt * 7); }
    else if (q.st === 'solto') {
      const dx = q.x - P.x, dz = q.z - P.z, d = Math.hypot(dx, dz); if (d < 13 && P.v > 3.5) q.medo = 1.6; q.medo -= dt; q.muda -= dt; const max = q.ouro ? 10.4 : 7.6 + q.sz * 0.5;
      if (q.medo > 0) { q.alvo = Math.atan2(-dx, -dz) + Math.sin(t * 1.3 + q.sz * 2) * 0.55; if (borda(q.x, q.z) < 9) q.alvo += wrap(Math.atan2(q.x, q.z) - q.alvo) * 0.75; q.v += (max - q.v) * Math.min(1, dt * 2.5); }
      else { if (q.muda < 0) { q.muda = 2 + rnd() * 5; q.alvo += (rnd() - 0.5) * 2.4; q.sz = rnd() * 2; } q.v += ((q.sz > 1.3 ? 0 : 1.9) - q.v) * Math.min(1, dt * 2); }
      q.r += clamp(wrap(q.alvo - q.r), -dt * 3, dt * 3);
    }
    if (q.st === 'solto' || q.st === 'preso') { q.x -= Math.sin(q.r) * q.v * dt; q.z -= Math.cos(q.r) * q.v * dt; if (solta(q, 1.1) && q.st === 'solto') q.alvo += dt * 5 * (q.sz > 1 ? 1 : -1); }
    if (q.st !== 'fora') { q.b.group.position.set(q.x, q.st === 'curral' && q.t < 0.6 ? Math.sin((q.t / 0.6) * Math.PI) * 2.2 : 0, q.z); q.b.group.rotation.y = q.r; if (hi || Math.hypot(q.x - P.x, q.z - P.z) < 45 || nq % 4 === 0) q.b.update(t, q.v, 0); }
  };
  const passo = (dt: number) => {
    t += dt; recarga -= dt; const mag = Math.min(1, Math.hypot(sx, sy)); let max = preso ? 9 : 12.2; const tv = trava as Boi | null; if (tv && !preso) { const d = Math.hypot(tv.x - P.x, tv.z - P.z); if (d < 8) max = Math.min(max, Math.max(5, tv.v + (d - 3.5) * 0.9)); } // emparelha com o boi em vez de passar direto
    if (mag > 0.12) {
      // direção de cavalo: pra frente galopa, pros lados vira. Nada depende da câmera, então segurar o dedo nunca faz rodar à toa
      const ang = Math.atan2(-sx, sy), pede = camR + ang, tinha = desvT > 0; desvT -= dt; if (tinha && desvT > 0 && desvio !== 0 && Math.abs(wrap(pede - desvQ)) > 1.9) desvT = 0; else if (tinha && desvT <= 0) rumo = { q: desvQ, t: 0.7, a: ang };
      if (volta) { volta.t -= dt; if (Math.hypot(volta.x - P.x, volta.z - P.z) < 1.5) { if (volta.fim) { rumo = { q: volta.q, t: 0.9, a: ang }; volta = null; } else volta = { ...volta, x: volta.x + volta.cx * 4.5, z: volta.z + volta.cz * 4.5, t: 1.6, fim: true }; } if (volta && (volta.t < 0 || Math.abs(wrap(pede - volta.q)) > 1.9)) volta = null; }
      if (rumo && ((rumo.t -= dt) < 0 || Math.abs(wrap(ang - rumo.a)) > 0.45)) rumo = null;
      const quer = volta ? Math.atan2(-(volta.x - P.x), -(volta.z - P.z)) : desvT > 0 ? desvQ + desvio : rumo ? rumo.q : null; let freio = 0;
      if (quer !== null) { const dif = wrap(quer - P.r); P.r += clamp(dif, -dt * 3.4, dt * 3.4); freio = Math.min(0.55, Math.abs(dif) * 0.35); gira = 0; }
      else { const f = clamp((Math.abs(ang) - 0.12) / 1.3, 0, 1); let vira = Math.sign(ang) * Math.pow(f, 1.3) * 2.9; freio = f * 0.58 + (Math.abs(ang) > 2.2 ? 0.25 : 0);
        const q = preso ? CURRAL : trava; if (q && Math.abs(ang) < 0.6) { const d = wrap(Math.atan2(-(q.x - P.x), -(q.z - P.z)) - P.r); if (Math.abs(d) < 0.7) vira += d * 1.5 * (1 - Math.abs(ang) / 0.6); } // indo quase reto, o cavalo ajuda a mirar
        gira += (vira - gira) * Math.min(1, dt * 10); P.r += gira * dt; }
      P.v += (max * Math.min(1, mag * 1.6) * (1 - freio) - P.v) * Math.min(1, dt * 3.2); } else { gira = 0; rumo = null; P.v += (0 - P.v) * Math.min(1, dt * 3.8); }
    if (P.v < 0.08) P.v = 0; const ax = P.x, az = P.z; P.x -= Math.sin(P.r) * P.v * dt; P.z -= Math.cos(P.r) * P.v * dt; if (solta(P, 0.9)) { const an = Math.hypot(P.x - ax, P.z - az) / Math.max(dt, 0.001); emp = an < P.v * 0.3 && mag > 0.4 ? emp + dt : Math.max(0, emp - dt); if (emp > 0.5) { emp = 0; volta = null; rumo = null; desvQ = P.r + Math.PI; desvio = 0; desvT = 1; } else if (an < P.v * 0.55 && mag > 0.4 && (quem.pt || quem.hx) && !volta) { const q = camR + Math.atan2(-sx, sy), nota = (e: [number, number]) => Math.hypot(e[0] - P.x, e[1] - P.z) + Math.abs(wrap(Math.atan2(-(e[0] - P.x), -(e[1] - P.z)) - q)) * 3; const eu0 = quem; let face = 0, nx = 0, nz = 0; let pts = eu0.pt!; if (!pts) { const hx = eu0.hx!, hz = eu0.hz!, dx = P.x - eu0.x, dz = P.z - eu0.z; if (hx - Math.abs(dx) < hz - Math.abs(dz)) { nx = Math.sign(dx) || 1; face = nx; const x = eu0.x + nx * (hx + 1.6); pts = [[x, eu0.z - hz - 2.2], [x, eu0.z + hz + 2.2]]; } else { nz = Math.sign(dz) || 1; face = nz * 2; const z = eu0.z + nz * (hz + 1.6); pts = [[eu0.x - hx - 2.2, z], [eu0.x + hx + 2.2, z]]; } } const tapa = pts.map((e) => (solta({ x: e[0], z: e[1] }, 0.9) ? 40 : 0)); quem = eu0; if (ultV.k === eu0 && ultV.f === face && t - ultV.t < 9) tapa[ultV.i] += 60; const ie = nota(pts[0]) + tapa[0] < nota(pts[1]) + tapa[1] ? 0 : 1, e = pts[ie]; ultV = { k: eu0, f: face, i: ie, t }; const ux = pts[1][0] - pts[0][0], uz = pts[1][1] - pts[0][1], ul = Math.hypot(ux, uz), lado = Math.sign(-Math.sin(q) * -uz + -Math.cos(q) * ux) || 1; volta = { x: e[0], z: e[1], t: 1.6 + Math.hypot(e[0] - P.x, e[1] - P.z) / 6, q, cx: face ? -nx : (-uz / ul) * lado, cz: face ? -nz : (ux / ul) * lado, fim: false }; } else if (an < P.v * 0.55 && mag > 0.4 && desvT <= 0 && !quem.pt && !quem.hx) { volta = null; if (desvT < -2.5) desvQ = camR + Math.atan2(-sx, sy); if (desvT < -2.5) desvio = wrap(Math.atan2(-(quem.x - ax), -(quem.z - az)) - P.r) > 0 ? -1.45 : 1.45; else if (Math.abs(desvio) < 0.1) desvio = rnd() < 0.5 ? -1.45 : 1.45; else if (Math.abs(desvio) > 1.9) { desvQ = Math.atan2(P.x, P.z); desvio = 0; } else desvio *= 1.35; desvT = 1.2; } P.v = Math.max(Math.min(P.v, an + 1.5), desvT > 0 || volta ? 4 : 0); } // de cara na parede: o cavalo contorna sozinho
    const au = ouro(); if (au.solto && dour.st === 'fora' && au.falta > 25 && dour.t !== -1) { nasce(dour, 18); dour.t = 0; cb.diz('O boi dourado entrou na praça!', 'info'); audio.moo(); } if (!au.solto) { if (dour.st === 'solto') { dour.st = 'fora'; dour.b.group.visible = false; cb.diz('O dourado foi embora', 'info'); } if (dour.st === 'fora') dour.t = 0; }
    const dv = dour.st; bois.forEach((q) => passaBoi(q, dt)); if (dv === 'curral' && dour.st === 'fora') dour.t = -1; // só uma vez por rodada
    halo.intensity = dour.st === 'fora' ? 0 : 45; halo.position.set(dour.x, 2.6, dour.z);
    if (!preso && !jogo) acha(); else trava = null; if (arma > 0) { arma -= dt; const q = trava as Boi | null; if (!q || preso) arma = 0; else if (Math.hypot(q.x - P.x, q.z - P.z) < alcance(q)) lacar(); else if (arma <= 0) cb.diz('Chega mais perto', 'info'); }
    if (jogo) { jogo.k += dt / 0.34; if (jogo.k >= 1) { const q = jogo.q; if (jogo.ok && q.st === 'solto') { preso = q; q.st = 'preso'; forca = 1; ladoB = (q.x - P.x) * Math.cos(P.r) - (q.z - P.z) * Math.sin(P.r) < 0 ? -1 : 1; cb.diz('Laçou! Leva pro curral', 'bom'); audio.whip(); audio.moo(); navigator.vibrate?.(40); } else { cb.diz('Chega mais perto', 'ruim'); audio.miss(); } jogo = null; } }
    if (preso) { forca -= dt / (preso.ouro ? 24 : 38); const d = Math.hypot(P.x - CURRAL.x, P.z - CURRAL.z); if (d < CURRAL.r + 4.2) { const q = preso; preso = null; q.st = 'curral'; q.t = 0; q.sz = rnd() * 3; combo = t - ultEnt < 45 ? Math.min(9, combo + 1) : 1; ultEnt = t; feitos++; audio.perfect(); audio.cheer(); navigator.vibrate?.([30, 40, 60]); cb.entrega({ ouro: q.ouro, pts: (q.ouro ? 100 : 10) * combo, combo, x: P.x, z: P.z, r: P.r }); } else if (forca <= 0 || Math.hypot(P.x - preso.x, P.z - preso.z) > 16) larga('A corda soltou!'); }
    if (Math.hypot(sx, sy) > 0.12 || P.v > 0.5) camR += wrap(P.r - camR) * Math.min(1, dt * 6);
    cb.anda(P.x, P.z, P.r, P.v, preso ? 2 : trava ? 1 : 0);
  };
  const quadro = (dt: number) => {
    eu.group.position.set(P.x, 0, P.z); eu.group.rotation.y = P.r; const girando = !!trava && !preso; eu.update(t, P.v, jogo ? 0.3 : girando ? 1 : 0, preso ? 0.5 + 0.08 * Math.sin(t * 9) : 0);
    // corda
    const alvo = preso ?? jogo?.q ?? null; aro.visible = false; seg.visible = false; mira.visible = false;
    if (alvo) { eu.hand.getWorldPosition(A); alvo.b.neck.getWorldPosition(B); if (jogo) { B.lerpVectors(A, B, Math.min(1, jogo.k)); B.y += Math.sin(Math.min(1, jogo.k) * Math.PI) * 1.4; } desenha(A, B, preso ? 0.25 : 0.05); aro.visible = true; aro.position.copy(B); aro.rotation.set(Math.PI / 2 - (preso ? 0.5 : 0.1), 0, 0); aro.scale.setScalar(preso ? 0.5 : 0.95); }
    else if (girando) { eu.hand.getWorldPosition(A); aro.visible = true; aro.position.set(A.x, A.y + 0.25, A.z); aro.rotation.set(Math.PI / 2 + Math.sin(t * 15) * 0.14, Math.cos(t * 15) * 0.14, 0); aro.scale.setScalar(0.95); const q = trava as Boi; const pt = Math.hypot(q.x - P.x, q.z - P.z) < alcance(q); mira.visible = true; mira.position.set(q.x, 0.1, q.z); mira.scale.setScalar(1 + Math.sin(t * 8) * 0.06); (mira.material as THREE.MeshBasicMaterial).color.setHex(pt ? 0x3ddc84 : 0xffffff); }
    let i = 0; gente.forEach((g) => { const o2 = g.o, k = Math.min(1, dt * 5); o2.x += (g.tx - o2.x) * k; o2.z += (g.tz - o2.z) * k; o2.r += wrap(g.tr - o2.r) * k; if (!g.r && i < MAXG) { g.r = novoRider(); sombra(g.r.group); scene.add(g.r.group); g.r.group.add(g.nome); } i++; if (!g.r) return; g.r.group.position.set(o2.x, 0, o2.z); g.r.group.rotation.y = o2.r; g.r.update(t, Math.hypot(g.tx - o2.x, g.tz - o2.z) < 0.15 ? 0 : o2.v, o2.w === 1 ? 1 : 0, o2.w === 2 ? 0.5 : 0); if (g.ac && t > g.act) { some(g.ac); g.ac = null; } });
    if (meuAc && t > meuAcT) { some(meuAc); meuAc = null; }
    if (!livre) { let dist = (cam.aspect < 0.8 ? 9.6 : 8.2) + (preso ? 1.2 : 0); const tapa = (d: number) => { const x = P.x + Math.sin(camR) * d, z = P.z + Math.cos(camR) * d; return L.obst.some((c) => (c.hx ? Math.abs(x - c.x) < c.hx + 0.6 && Math.abs(z - c.z) < c.hz! + 0.6 : c.r! > 2.35 && Math.hypot(x - c.x, z - c.z) < c.r! + 0.4)); }; while (dist > 3.4 && (tapa(dist) || tapa(dist * 0.7))) dist -= 0.6; // a câmera não entra em parede
      C.set(P.x + Math.sin(camR) * dist, 4.7, P.z + Math.cos(camR) * dist); cam.position.lerp(C, Math.min(1, dt * 9)); cam.position.y = Math.max(1.5, cam.position.y); cam.lookAt(P.x - Math.sin(camR) * 5, 1.7, P.z - Math.cos(camR) * 5); const f = 56 + P.v * 0.7; if (Math.abs(cam.fov - f) > 0.1) { cam.fov += (f - cam.fov) * Math.min(1, dt * 3); cam.updateProjectionMatrix(); } bois.forEach((q) => { if (q.st !== 'fora') q.b.group.visible = Math.hypot(q.x - cam.position.x, q.z - cam.position.z) > 3.2; }); }
    L.update(t, vit ? -21 : P.x, vit ? 27 : P.z);
  };
  const hud = () => { let seta: number | null = null, dist = 0; let alvo: Hud['alvo'] = 'boi'; let q: { x: number; z: number } | null = null; if (preso) { alvo = 'curral'; q = CURRAL; } else if (dour.st === 'solto' && (feitos > 0 || Math.hypot(dour.x - P.x, dour.z - P.z) < 25)) { alvo = 'ouro'; q = dour; } else { let m = 1e9; bois.forEach((b) => { if (b.st === 'solto') { const d = Math.hypot(b.x - P.x, b.z - P.z); if (d < m) { m = d; q = b; } } }); } if (q) { dist = Math.round(Math.hypot(q.x - P.x, q.z - P.z)); if (preso || dist > 12) seta = -wrap(Math.atan2(-(q.x - P.x), -(q.z - P.z)) - camR); }
    const tr = trava as Boi | null; cb.hud({ trava: !!tr, perto: !!tr && Math.hypot(tr.x - P.x, tr.z - P.z) < alcance(tr), puxa: preso ? Math.max(0, forca) : -1, seta, alvo, dist, combo: t - ultEnt < 45 ? combo : 0 }); };
  const lacar = () => { if (jogo || preso || recarga > 0) return; if (!trava) { recarga = 0.4; cb.diz('Chega perto de um boi', 'info'); return; } const d = Math.hypot(trava.x - P.x, trava.z - P.z); if (d >= alcance(trava)) { arma = 1.6; return; } arma = 0; jogo = { q: trava, k: 0, ok: true }; recarga = 0.9; audio.whip(); };

  let vt = 0, livre = false, parado = false, morto = false, raf = 0, ant = performance.now(), th = 0, casco = 0, lento = 16, nq = 0, jan = 0, nivelP = 0, fixo = false; cam.position.set(INICIO.x, 5, INICIO.z + 9);
  const mede = () => { const w = Math.max(1, el.clientWidth), h = Math.max(1, el.clientHeight); R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }; mede(); const ro = new ResizeObserver(mede); ro.observe(el);
  const laco = (n: number) => { if (morto) return; raf = requestAnimationFrame(laco); const ms = n - ant; ant = n; const dt = Math.min(0.05, ms / 1000); if (document.hidden) return; lento += (Math.min(ms, 400) - lento) * 0.08; jan += ms; if (++nq >= 8 && jan > 1400 && !fixo) { const med = jan / nq; nq = 0; jan = 0; if (med > 30 && nivelP < 4) { nivelP++; dpr = Math.min(dpr, [1, 0.85, 0.7, 0.55][nivelP - 1]); if (med > 90) { nivelP = Math.max(nivelP, 3); dpr = Math.min(dpr, 0.6); } R.setPixelRatio(dpr); mede(); if (nivelP >= 2) { scene.traverse((x) => { const l = x as THREE.DirectionalLight; if (l.isDirectionalLight) l.castShadow = false; }); L.alivia(nivelP - 1); } } }
    if (!parado) { passo(dt); if (P.v > 4 && (casco -= dt) < 0) { casco = 4.6 / P.v; audio.hoof(); } } quadro(dt); if (vit && !livre) { vt += dt; const a = 0.25 + Math.sin(vt * 0.22) * 0.42, d = Math.max(12.5, 8.9 / cam.aspect); cam.position.set(-20.7 - Math.cos(a) * d, 2.9, 27.2 + Math.sin(a) * d); cam.lookAt(-20.7, cam.aspect < 0.8 ? -0.11 * d : 0.4, 27.2); if (cam.fov !== 50) { cam.fov = 50; cam.updateProjectionMatrix(); } } if ((th += dt) > 0.09) { th = 0; hud(); } R.render(scene, cam); };
  raf = requestAnimationFrame(laco);
  return {
    stick(x, y) { sx = x; sy = y; }, lacar, festa: L.festa, aceno, vitrine(on) { vit = on; if (!on) cam.position.set(P.x + Math.sin(camR) * 9.6, 4.7, P.z + Math.cos(camR) * 9.6); },
    entra(g) { if (gente.has(g.id) || gente.size > 60) return; const nome = texto(g.n.slice(0, 16)); nome.position.y = 3.35; gente.set(g.id, { o: { ...g }, tx: g.x, tz: g.z, tr: g.r, r: null, nome, ac: null, act: 0 }); },
    sai(id) { const g = gente.get(id); if (!g) return; if (g.ac) some(g.ac); some(g.nome); if (g.r) scene.remove(g.r.group); gente.delete(id); },
    mexe(l) { l.forEach(([id, x, z, r, v, w]) => { const g = gente.get(id); if (!g) return; g.tx = x; g.tz = z; g.tr = r; g.o.v = v; g.o.w = w; if (Math.hypot(x - g.o.x, z - g.o.z) > 25) { g.o.x = x; g.o.z = z; } }); },
    dispose() { morto = true; cancelAnimationFrame(raf); ro.disconnect(); scene.traverse((x) => { const m = x as THREE.Mesh; if (m.isMesh || (x as THREE.Points).isPoints) { m.geometry?.dispose(); } }); R.dispose(); R.domElement.remove(); },
    debug: { fixa(d: number) { fixo = true; dpr = d; R.setPixelRatio(d); mede(); }, P, bois, dour, gente, info: () => ({ ...R.info.render, ms: Math.round(lento), dpr, nivelP, n: gente.size }), cam(p: number[], a: number[], f = 55) { livre = true; cam.position.set(p[0], p[1], p[2]); cam.lookAt(a[0], a[1], a[2]); cam.fov = f; cam.updateProjectionMatrix(); }, solta() { livre = false; }, para(b: boolean) { parado = b; }, passo(n: number) { for (let i = 0; i < n; i++) passo(1 / 30); }, get preso() { return !!preso; }, camR: () => camR },
  };
}
