// Motor "Vaquejada na Barragem": abertura de cinema, 3 pistas, pulo, ferraduras com combo, embalo, faixa com puxada no tempo.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { buildWorld, FAIXAS, LANES, MORRO, TRACK_END, ZONES } from './world';
import { createBull, createRider } from './actors';
import { CLEAR, HEAVY, makeCourse, type Course, type Ob } from './course';
import { audio } from './audio';

export interface Hud { score: number; lives: number; streak: number; mult: number; embalo: number; kmh: number; gap: number; progress: number; faixa: number; canPull: boolean; shoes: number; hint: string; bx: number; by: number; bvis: boolean }
export interface EndResult { score: number; perfects: number; pulls: number; maxCombo: number; hitsTaken: number; grade: 'S' | 'A' | 'B' | 'C'; timeSec: number; shot: string | null; lives: number; finished: boolean; shoes: number; course: string }
export type BannerKind = 'perfect' | 'good' | 'late' | 'miss' | 'hit' | 'info' | 'faixa' | 'gold';
export interface Callbacks {
  onHud(h: Hud): void;
  onBanner(text: string, kind: BannerKind, sub?: string): void;
  onZone(name: string): void;
  onPhase(p: 'intro' | 'count' | 'run' | 'end'): void;
  onCount(n: string): void;
  /** medidor da puxada: ponteiro 0..1 indo e voltando; o verde fica no meio */
  onPuxa(active: boolean, pointer: number): void;
  onEnd(r: EndResult): void;
}
export interface Game {
  dispose(): void; lane(d: -1 | 1): void; jump(): void; tap(): void; skipIntro(): void;
  debug: { teleport(s: number): void; freeze(f: boolean): void; cam(p: [number, number, number], l: [number, number, number], fov?: number): void; clearCam(): void; state(): unknown; info(): unknown };
}
export interface Options { quality?: 'high' | 'low'; bot?: boolean; skipIntro?: boolean }

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const smooth = (x: number) => { const t = clamp(x, 0, 1); return t * t * (3 - 2 * t); };
const METER_HALF = 0.55; // meio ciclo do ponteiro, em segundos
const meterAt = (el: number) => { const ph = (el / METER_HALF) % 2; return ph < 1 ? ph : 2 - ph; };

function shoeGeo(): THREE.BufferGeometry {
  const t = new THREE.TorusGeometry(0.42, 0.11, 4, 12, Math.PI * 1.45); t.rotateZ(Math.PI / 2 + 0.25 * Math.PI);
  const n1 = new THREE.BoxGeometry(0.16, 0.12, 0.2); n1.translate(0.36, -0.28, 0); const n2 = n1.clone(); n2.translate(-0.72, 0, 0);
  return mergeGeometries([t.toNonIndexed(), n1.toNonIndexed(), n2.toNonIndexed()])!;
}

export function createGame(container: HTMLElement, cb: Callbacks, opts: Options = {}): Game {
  const hi = (opts.quality ?? 'high') === 'high';
  const renderer = new THREE.WebGLRenderer({ antialias: hi, powerPreference: 'high-performance' });
  let dpr = Math.min(window.devicePixelRatio || 1, hi ? 1.75 : 1.2);
  renderer.setPixelRatio(dpr); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  const size = () => ({ w: Math.max(2, container.clientWidth), h: Math.max(2, container.clientHeight) });
  let { w, h } = size(); renderer.setSize(w, h);
  renderer.domElement.style.cssText = 'display:block;width:100%;height:100%;touch-action:none';
  container.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, w / h, 0.3, 7000);
  const world = buildWorld(scene, opts.quality ?? 'high', { renderer });
  const course: Course = makeCourse();
  const rider = createRider(); scene.add(rider.group);
  let bull = createBull(); scene.add(bull.group);

  // ---------- ferraduras e obstáculos da pista do dia ----------
  const shoeMesh = new THREE.InstancedMesh(shoeGeo(), new THREE.MeshLambertMaterial({ color: 0xf2b322, emissive: 0x6b4300 }), course.shoes.length);
  shoeMesh.frustumCulled = false; scene.add(shoeMesh);
  const goldMat = new THREE.Color(0xffe066), baseCol = new THREE.Color(0xf2b322);
  course.shoes.forEach((s, i) => shoeMesh.setColorAt(i, s.gold ? goldMat : baseCol));
  const dummy = new THREE.Object3D();
  const geoFor: Record<string, THREE.BufferGeometry> = {
    cone: (() => { const c = new THREE.ConeGeometry(0.3, 0.8, 10); c.translate(0, 0.4, 0); const b = new THREE.BoxGeometry(0.66, 0.06, 0.66); b.translate(0, 0.03, 0); const s1 = new THREE.CylinderGeometry(0.2, 0.24, 0.12, 10); s1.translate(0, 0.42, 0); return mergeGeometries([c.toNonIndexed(), b.toNonIndexed(), s1.toNonIndexed()])!; })(),
    barril: (() => { const c = new THREE.CylinderGeometry(0.42, 0.42, 1.0, 12); c.translate(0, 0.5, 0); return c; })(),
    barricada: (() => { const a = new THREE.BoxGeometry(2.4, 0.5, 0.16); a.translate(0, 0.85, 0); const l1 = new THREE.BoxGeometry(0.1, 1.1, 0.5); l1.translate(-1.0, 0.55, 0); const l2 = l1.clone(); l2.translate(2.0, 0, 0); return mergeGeometries([a, l1, l2].map((x) => x.toNonIndexed()))!; })(),
    lombada: (() => { const b = new THREE.BoxGeometry(12, 0.22, 1.4); b.translate(0, 0.11, 0); return b; })(),
    pedra: (() => { const d = new THREE.DodecahedronGeometry(0.62, 0); d.scale(1.3, 0.85, 1); d.translate(0, 0.42, 0); return d; })(),
  };
  const hazardC = document.createElement('canvas'); hazardC.width = 128; hazardC.height = 32; const hc = hazardC.getContext('2d')!; hc.fillStyle = '#f0c419'; hc.fillRect(0, 0, 128, 32); hc.fillStyle = '#1b1b1b'; for (let x = -32; x < 128; x += 24) { hc.beginPath(); hc.moveTo(x, 32); hc.lineTo(x + 12, 32); hc.lineTo(x + 44, 0); hc.lineTo(x + 32, 0); hc.closePath(); hc.fill(); }
  const hzTex = new THREE.CanvasTexture(hazardC); hzTex.colorSpace = THREE.SRGBColorSpace;
  const matFor: Record<string, THREE.Material> = { cone: new THREE.MeshLambertMaterial({ color: 0xff6a13 }), barril: new THREE.MeshLambertMaterial({ color: 0xe8541f }), barricada: new THREE.MeshLambertMaterial({ map: hzTex }), lombada: new THREE.MeshLambertMaterial({ map: hzTex }), pedra: new THREE.MeshLambertMaterial({ color: 0x8d8472 }) };
  const obMesh: Record<string, { mesh: THREE.InstancedMesh; ids: number[] }> = {};
  (['cone', 'barril', 'barricada', 'lombada', 'pedra'] as const).forEach((k) => {
    const list = course.obs.map((o, i) => (o.kind === k ? i : -1)).filter((i) => i >= 0);
    const m = new THREE.InstancedMesh(geoFor[k], matFor[k], Math.max(1, list.length)); m.frustumCulled = false;
    list.forEach((oi, j) => { const o = course.obs[oi]; dummy.position.set(o.lane < 0 ? 0 : LANES[o.lane], 0, -o.s); dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(1); dummy.updateMatrix(); m.setMatrixAt(j, dummy.matrix); });
    if (!list.length) { dummy.scale.setScalar(0); dummy.updateMatrix(); m.setMatrixAt(0, dummy.matrix); }
    m.instanceMatrix.needsUpdate = true; scene.add(m); obMesh[k] = { mesh: m, ids: list };
  });
  const flying: { kind: string; j: number; o: Ob; t: number; vx: number; vy: number; rz: number }[] = [];

  // ---------- partículas (poeira, brilho, confete) ----------
  const NP = 220; const pPos = new Float32Array(NP * 3), pVel = new Float32Array(NP * 3), pCol = new Float32Array(NP * 3), pAge = new Float32Array(NP).fill(9), pLife = new Float32Array(NP).fill(1);
  const pGeo = new THREE.BufferGeometry(); pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3)); pGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
  const dc = document.createElement('canvas'); dc.width = dc.height = 64; const dx = dc.getContext('2d')!; const gr = dx.createRadialGradient(32, 32, 2, 32, 32, 30); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); dx.fillStyle = gr; dx.fillRect(0, 0, 64, 64);
  const points = new THREE.Points(pGeo, new THREE.PointsMaterial({ map: new THREE.CanvasTexture(dc), size: 0.55, transparent: true, depthWrite: false, vertexColors: true, sizeAttenuation: true }));
  points.frustumCulled = false; scene.add(points);
  let pi = 0; const col = new THREE.Color();
  const emit = (x: number, y: number, z: number, vx: number, vy: number, vz: number, c: number, life = 1) => { const i = pi++ % NP; pPos.set([x, y, z], i * 3); pVel.set([vx, vy, vz], i * 3); col.setHex(c); pCol.set([col.r, col.g, col.b], i * 3); pAge[i] = 0; pLife[i] = life; };
  const CONF = [0xf97316, 0xfbbf24, 0x2563eb, 0xf43f5e, 0x16a34a, 0xffffff];

  // ---------- estado ----------
  const P = { s: -8, lane: 1, x: 0, y: 0, vy: 0, v: 0, embalo: 0.15, stumble: 0, invuln: 0 };
  const B = { s: 16, lane: 1, x: 0, v: 0, state: 'run' as 'run' | 'fall' | 'gone', fallT: 0, laneT: 2.5 };
  let phase: 'intro' | 'count' | 'run' | 'end' = opts.skipIntro ? 'count' : 'intro';
  let t = 0, pt = 0, runT = 0, timeScale = 1, score = 0, lives = 3, streak = 0, maxCombo = 0, pullCombo = 0, perfects = 0, pulls = 0, hitsTaken = 0, shoesGot = 0;
  let shake = 0, cine = 0, hudT = 0, frozen = false, shot: string | null = null, zoneI = -1, countI = 0, ended = false;
  const fx: ('pending' | 'done' | 'missed')[] = FAIXAS.map(() => 'pending');
  const hinted = FAIXAS.map(() => false);
  const projV = new THREE.Vector3(); let focus = 0;
  let ring = { active: false, t0: 0 }; let freeCam: { p: THREE.Vector3; l: THREE.Vector3; fov: number } | null = null;
  const mult = () => 1 + Math.min(2, Math.floor(streak / 10) * 0.5);
  cb.onPhase(phase);

  const bullLaneX = () => LANES[B.lane];
  const curFaixa = () => FAIXAS.findIndex((f, i) => fx[i] === 'pending' && P.s <= f.s1 + 8);
  const canPull = (i: number) => { if (i < 0) return false; const f = FAIXAS[i]; const gap = B.s - P.s; return B.state === 'run' && fx[i] === 'pending' && B.s >= f.s0 && B.s <= f.s1 + 2 && gap > 0.5 && gap < 10 && Math.abs(B.x - P.x) < 2.2; };
  const inFaixaZone = (i: number) => i >= 0 && P.s > FAIXAS[i].s0 - 25 && P.s < FAIXAS[i].s1 + 4 && B.state === 'run';
  const add = (n: number) => { score += Math.round(n); };

  function spawnBull(ahead: number) { scene.remove(bull.group); bull = createBull(); scene.add(bull.group); B.s = P.s + ahead; B.lane = Math.floor(Math.random() * 3); B.x = LANES[B.lane]; B.state = 'run'; B.fallT = 0; B.v = P.v; B.laneT = 2; audio.moo(); }

  function resolve(i: number, how: 'perfect' | 'good' | 'late' | 'miss') {
    ring.active = false; cb.onPuxa(false, 0); audio.muffle(false);
    if (how === 'miss') { fx[i] = 'missed'; pullCombo = 0; cb.onBanner('ESCAPOU!', 'miss', 'O boi passou da faixa'); audio.miss(); return; }
    fx[i] = 'done'; pulls++; if (how === 'perfect') perfects++;
    pullCombo = how === 'late' ? 0 : pullCombo + 1; maxCombo = Math.max(maxCombo, pullCombo);
    const base = how === 'perfect' ? 1500 : how === 'good' ? 900 : 450; const bonus = base * (1 + 0.3 * Math.max(0, pullCombo - 1));
    add(bonus);
    cb.onBanner(how === 'perfect' ? 'PERFEITO!' : how === 'good' ? 'DERRUBOU!' : 'NA RAÇA!', how, `+${Math.round(bonus)}`);
    B.state = 'fall'; B.fallT = 0; shake = 0.9; audio.whip(); audio.moo(); audio.cheer(); if (how === 'perfect') audio.perfect();
    P.embalo = Math.min(1, P.embalo + 0.25);
    for (let k = 0; k < 60; k++) emit(B.x + (Math.random() - 0.5) * 1.5, 1 + Math.random(), -B.s, (Math.random() - 0.5) * 9, 3 + Math.random() * 6, (Math.random() - 0.5) * 9, CONF[k % 6], 1.6);
    for (let k = 0; k < 30; k++) emit(B.x + (Math.random() - 0.5) * 2, 0.3, -B.s + (Math.random() - 0.5) * 2, (Math.random() - 0.5) * 6, 1 + Math.random() * 2, (Math.random() - 0.5) * 6, 0xe6cfa6, 1.2);
    setTimeout(() => { if (!ended) shot = snap(); }, 650);
  }

  function hitOb(o: Ob, idx: number) {
    o.hit = true; const heavy = HEAVY[o.kind]; hitsTaken++; streak = 0;
    P.stumble = heavy ? 1 : 0.55; P.invuln = 1.0; P.embalo *= heavy ? 0.35 : 0.6; shake = heavy ? 1.1 : 0.6; audio.hit(heavy);
    if (heavy) lives--;
    cb.onBanner(heavy ? 'BATEU!' : 'OPA!', 'hit', heavy ? `${lives} ${lives === 1 ? 'vida' : 'vidas'}` : 'perdeu embalo');
    if (o.kind !== 'lombada') { const om = obMesh[o.kind]; const j = om.ids.indexOf(idx); if (j >= 0) flying.push({ kind: o.kind, j, o, t: 0, vx: (Math.random() - 0.5) * 6, vy: 6, rz: (Math.random() - 0.5) * 8 }); }
    for (let k = 0; k < 18; k++) emit(P.x, 0.5, -P.s - 1, (Math.random() - 0.5) * 5, 2 + Math.random() * 3, -Math.random() * 4, 0xe6cfa6, 0.9);
    if (lives <= 0) finish(false);
  }

  function snap(): string | null { try { renderer.render(scene, camera); return renderer.domElement.toDataURL('image/jpeg', 0.84); } catch { return null; } }

  function finish(done: boolean) {
    if (ended) return; ended = true; phase = 'end'; cb.onPhase('end'); audio.muffle(false); audio.stopMusic();
    const faixasDone = fx.filter((f) => f === 'done').length;
    let bonus = 0; if (done) { bonus += clamp((44 - runT) * 40, 0, 1200); if (hitsTaken === 0) bonus += 1000; if (faixasDone === 3) bonus += 1500; }
    if (done) { add(bonus); audio.cheer(); cb.onBanner('CHEGOU!', 'gold', bonus ? `bônus +${Math.round(bonus)}` : 'no pé do morro'); } else { audio.miss(); cb.onBanner('CAIU DO CAVALO', 'miss', 'fim da corrida'); }
    const grade: EndResult['grade'] = score >= 9500 ? 'S' : score >= 7000 ? 'A' : score >= 4000 ? 'B' : 'C';
    const result: EndResult = { score, perfects, pulls, maxCombo, hitsTaken, grade, timeSec: runT, shot: shot ?? snap(), lives, finished: done, shoes: shoesGot, course: course.label };
    setTimeout(() => cb.onEnd(result), 2300);
  }

  // ---------- entrada ----------
  let laneLock = 0;
  const api = {
    lane(d: -1 | 1) { if (phase !== 'run' || ended) return; const n = clamp(P.lane + d, 0, 2); if (n !== P.lane) { P.lane = n; laneLock = 0.08; audio.tick(); } },
    jump() { if (phase !== 'run' || ended) return; if (P.y <= 0.02) { P.vy = 8.6; audio.jump(); } },
    tap() {
      if (phase === 'intro') { api.skipIntro(); return; }
      if (phase !== 'run' || ended) return;
      const i = curFaixa();
      if (!ring.active || !canPull(i)) return;
      const d = Math.abs(meterAt(t - ring.t0) - 0.5);
      resolve(i, d <= 0.07 ? 'perfect' : d <= 0.13 ? 'good' : d <= 0.21 ? 'late' : 'miss');
    },
    skipIntro() { if (phase === 'intro') { phase = 'count'; pt = 0; cb.onPhase('count'); } },
  };

  // ---------- passo da simulação ----------
  function step(dt: number) {
    t += dt; pt += dt;
    if (phase === 'intro') { if (pt > 5.2) api.skipIntro(); return; }
    if (phase === 'count') {
      const n = Math.floor(pt / 0.65);
      if (n !== countI) { countI = n; if (n < 3) { cb.onCount(String(3 - n)); audio.count(false); } else if (n === 3) { cb.onCount('VAI!'); audio.count(true); audio.moo(); audio.startMusic(); } }
      if (pt > 0.65 * 3 + 0.2) { phase = 'run'; cb.onPhase('run'); B.v = 30; }
      return;
    }
    if (phase !== 'run') return;
    runT += dt;
    // jogador
    P.embalo = clamp(P.embalo - dt * 0.025, 0, 1);
    let vT = 28 + 13 * P.embalo; vT *= 1 - 0.5 * P.stumble; P.stumble = Math.max(0, P.stumble - dt * 1.3); P.invuln = Math.max(0, P.invuln - dt);
    if (B.state === 'run') { const gap = B.s - P.s; if (gap < 14 && gap > -2) vT = Math.min(vT, B.v + Math.max(0, gap - 3.2) * 1.6); }
    P.v += (vT - P.v) * Math.min(1, dt * (vT > P.v ? 1.8 : 4)); P.s += P.v * dt;
    { const fz = curFaixa(); const side = inFaixaZone(fz) && B.s - P.s < 30; const tx = side ? B.x + (B.lane === 2 ? -1.7 : 1.7) : LANES[P.lane]; P.x += (tx - P.x) * Math.min(1, dt * (side ? 6 : 13)); }
    const wasAir = P.y > 0.02; P.vy -= 30 * dt; P.y = Math.max(0, P.y + P.vy * dt); if (P.y === 0) P.vy = 0; if (wasAir && P.y === 0) { audio.land(); for (let k = 0; k < 8; k++) emit(P.x, 0.2, -P.s + 0.8, (Math.random() - 0.5) * 3, 1, 1 + Math.random() * 2, 0xe6cfa6, 0.7); }
    if (laneLock > 0) laneLock -= dt;
    audio.setEnergy(P.embalo);
    { const fz = curFaixa(); if (inFaixaZone(fz) && B.s - P.s < 30) P.lane = B.lane; }

    // boi
    if (B.state === 'run') {
      const fi = FAIXAS.findIndex((f, i) => fx[i] === 'pending' && B.s > f.s0 - 8 && B.s < f.s1 + 4);
      const gap = B.s - P.s;
      // na faixa o boi segura o passo se você ficou pra trás: a faixa é pra testar o tempo, não pra ser impossível
      let vb = fi >= 0 ? (gap > 9 ? Math.max(16, P.v - 8) : 31) : 30.5 + Math.sin(t * 0.7) * 1.5;
      if (gap > 42) vb *= 0.82; else if (gap < 7 && fi < 0) vb += 6;
      B.v += (vb - B.v) * Math.min(1, dt * 2.2); B.s += B.v * dt;
      B.laneT -= dt; if (B.laneT <= 0 && !(fi >= 0 && gap < 16)) { B.lane = clamp(B.lane + (B.lane === 0 ? 1 : B.lane === 2 ? -1 : Math.random() < 0.5 ? -1 : 1), 0, 2); B.laneT = fi >= 0 ? 1.4 + Math.random() * 1.2 : 2 + Math.random() * 2.5; }
      B.x += (bullLaneX() - B.x) * Math.min(1, dt * 5);
    } else if (B.state === 'fall') {
      B.fallT += dt; B.v = Math.max(0, B.v - dt * 28); B.s += B.v * dt;
      if (B.fallT > 2.6) { if (fx.some((f) => f === 'pending')) spawnBull(50); else B.state = 'gone'; }
    }

    // faixas
    FAIXAS.forEach((f, i) => {
      if (fx[i] !== 'pending') return;
      if (!hinted[i] && P.s > f.s0 - 60) { hinted[i] = true; cb.onBanner(`FAIXA ${i + 1}`, 'faixa', 'chegue perto do boi e toque no VERDE'); }
      if (P.s > f.s1 + 6 || (B.state === 'run' && B.s > f.s1 + 12)) resolve(i, 'miss');
    });
    const ci = curFaixa(); const ok = canPull(ci);
    if (ok && !ring.active) { ring = { active: true, t0: t }; audio.muffle(true); }
    if (!ok && ring.active) { ring.active = false; cb.onPuxa(false, 0); audio.muffle(false); }
    if (ring.active) cb.onPuxa(true, meterAt(t - ring.t0));

    // ferraduras
    for (let i = 0; i < course.shoes.length; i++) {
      const s = course.shoes[i]; if (s.got || s.s < P.s - 3 || s.s > P.s + 3) continue;
      if (Math.abs(s.s - P.s) < 1.3 && Math.abs(LANES[s.lane] - P.x) < 1.2 && Math.abs((s.y - 1.0) - P.y) < 1.0) {
        s.got = true; shoesGot++; streak++; const m = mult(); add((s.gold ? 100 : 10) * m); P.embalo = Math.min(1, P.embalo + (s.gold ? 0.22 : 0.055));
        audio.shoe(streak, s.gold); if (s.gold) cb.onBanner('FERRADURA DE OURO', 'gold', `+${Math.round(100 * m)}`);
        if (streak % 10 === 0) cb.onBanner(`COMBO x${mult()}`, 'info', `${streak} ferraduras seguidas`);
        maxCombo = Math.max(maxCombo, pullCombo);
        for (let k = 0; k < (s.gold ? 22 : 9); k++) emit(LANES[s.lane], s.y + 0.2, -s.s, (Math.random() - 0.5) * 4, Math.random() * 3, (Math.random() - 0.5) * 4, s.gold ? 0xfff1a8 : 0xffd04a, 0.6);
      }
    }
    // obstáculos
    for (let i = 0; i < course.obs.length; i++) {
      const o = course.obs[i]; if (o.hit || o.done) continue;
      if (o.s < P.s - 1.2) { o.done = true; if (o.lane < 0 || Math.abs(LANES[o.lane] - P.x) < 1.5) { if (P.y > CLEAR[o.kind] * 0.9) { add(40 * mult()); cb.onBanner('PULOU!', 'info', `+${Math.round(40 * mult())}`); } } else if (Math.abs(LANES[o.lane] - P.x) < 3.6 && o.kind !== 'lombada') add(10 * mult()); continue; }
      if (Math.abs(o.s - P.s) < 0.8 && P.invuln <= 0 && (o.lane < 0 || Math.abs(LANES[o.lane] - P.x) < 1.25) && P.y < CLEAR[o.kind]) hitOb(o, i);
    }
    // zonas reais da barragem
    const z = ZONES.reduce((acc, zz, k) => (P.s >= zz.s ? k : acc), 0);
    if (z !== zoneI) { zoneI = z; cb.onZone(ZONES[z].name); }
    // fim
    if (P.s >= TRACK_END) finish(true);
    // poeira do galope e do boi
    if (Math.floor(t * 16) !== Math.floor((t - dt) * 16)) { if (P.y < 0.1) emit(P.x + (Math.random() - 0.5) * 0.6, 0.1, -P.s + 0.9, (Math.random() - 0.5), 0.5, 1 + Math.random(), 0xd9c3a0, 0.45); if (B.state === 'run') emit(B.x + (Math.random() - 0.5), 0.15, -B.s + 1.2, (Math.random() - 0.5), 0.7, 1.5, 0xe6cfa6, 0.9); }

    // robô de teste
    if (opts.bot) bot();
  }

  function bot() {
    const look = (lane: number) => {
      let danger = 99, gain = 0;
      for (const o of course.obs) if (!o.hit && !o.done && o.s > P.s && o.s - P.s < 22 && (o.lane === lane || o.lane < 0)) danger = Math.min(danger, o.s - P.s);
      for (const s of course.shoes) if (!s.got && s.s > P.s && s.s - P.s < 26 && s.lane === lane) gain++;
      return { danger, gain };
    };
    const fi = curFaixa(); const inF = fi >= 0 && P.s > FAIXAS[fi].s0 - 40 && B.state === 'run';
    if (inF) { if (B.lane !== P.lane) api.lane(B.lane > P.lane ? 1 : -1); }
    else if (laneLock <= 0) {
      const sc = [0, 1, 2].map((l) => { const r = look(l); return (r.danger < 9 ? -100 : 0) + r.gain - Math.abs(l - P.lane) * 0.3; });
      const best = sc.indexOf(Math.max(...sc)); if (best !== P.lane) api.lane(best > P.lane ? 1 : -1);
    }
    for (const o of course.obs) if (!o.hit && !o.done && o.s > P.s && o.s - P.s < 4.2 && (o.lane < 0 || o.lane === P.lane)) api.jump();
    if (ring.active && t - ring.t0 > 0.3 && Math.abs(meterAt(t - ring.t0) - 0.5) < 0.035) api.tap();
  }

  // ---------- quadro ----------
  let last = 0, raf = 0, frames = 0, slow = 0;
  const camPos = new THREE.Vector3(), camLook = new THREE.Vector3(), tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3();
  const KEYS: { t: number; p: [number, number, number]; l: [number, number, number] }[] = [
    { t: 0, p: [-150, 95, 190], l: [25, -8, -140] },
    { t: 2.4, p: [-48, 34, 60], l: [18, 0, -70] },
    { t: 4.2, p: [9, 5, 16], l: [0, 2, -12] },
    { t: 5.2, p: [0, 6.2, 1], l: [0, 0.4, -28] },
  ];
  function introCam(k: number) {
    let i = 0; while (i < KEYS.length - 2 && k > KEYS[i + 1].t) i++;
    const a = KEYS[i], b = KEYS[i + 1]; const u = smooth((k - a.t) / (b.t - a.t));
    camPos.set(...a.p).lerp(tmp.set(...b.p), u); camLook.set(...a.l).lerp(tmp.set(...b.l), u);
  }
  function frame(now: number) {
    raf = requestAnimationFrame(frame);
    if (!last) last = now; const real = Math.min(0.05, (now - last) / 1000); last = now;
    frames++; slow = slow * 0.95 + real * 0.05;
    if (frames % 120 === 0 && slow > 0.036 && dpr > 1) { dpr = Math.max(1, dpr - 0.35); renderer.setPixelRatio(dpr); renderer.setSize(w, h); }
    const target = B.state === 'fall' && B.fallT < 1.2 ? 0.25 : ring.active ? 0.6 : 1;
    timeScale += (target - timeScale) * Math.min(1, real * 7);
    const dt = real * timeScale;
    if (!frozen) { if (!ended) step(dt); else { t += dt; P.v = Math.max(0, P.v - dt * 16); P.s += P.v * dt; } world.update(t, dt, -P.s); }

    // atores
    rider.group.position.set(P.x, P.y, -P.s); rider.group.rotation.y = (LANES[P.lane] - P.x) * 0.05;
    rider.update(t, phase === 'run' || ended ? P.v : 0, (LANES[P.lane] - P.x) * 0.3, P.embalo > 0.6, P.stumble);
    bull.group.position.set(B.x, 0, -B.s); bull.group.visible = B.state !== 'gone'; bull.group.rotation.y = (bullLaneX() - B.x) * 0.08;
    bull.update(t, phase === 'run' || ended ? B.v : 0, B.state === 'fall' ? Math.min(1, B.fallT / 0.8) : 0, dt);
    // ferraduras girando (só as próximas)
    for (let i = 0; i < course.shoes.length; i++) {
      const s = course.shoes[i]; const near = !s.got && s.s > P.s - 4 && s.s < P.s + 140;
      dummy.position.set(LANES[s.lane], s.y + Math.sin(t * 3 + i) * 0.08, -s.s); dummy.rotation.set(0, t * 3 + i, 0); dummy.scale.setScalar(near ? (s.gold ? 1.5 : 1) : 0); dummy.updateMatrix(); shoeMesh.setMatrixAt(i, dummy.matrix);
    }
    shoeMesh.instanceMatrix.needsUpdate = true;
    // obstáculos voando
    for (const f of flying) { f.t += dt; const om = obMesh[f.kind]; dummy.position.set((f.o.lane < 0 ? 0 : LANES[f.o.lane]) + f.vx * f.t, Math.max(0, f.vy * f.t - 12 * f.t * f.t), -f.o.s - 6 * f.t); dummy.rotation.set(f.t * 5, 0, f.rz * f.t); dummy.scale.setScalar(f.t > 1.4 ? 0 : 1); dummy.updateMatrix(); om.mesh.setMatrixAt(f.j, dummy.matrix); om.mesh.instanceMatrix.needsUpdate = true; }
    // partículas
    for (let i = 0; i < NP; i++) { if (pAge[i] > pLife[i]) { pPos[i * 3 + 1] = -500; continue; } pAge[i] += real; pVel[i * 3 + 1] -= real * 9; for (let k = 0; k < 3; k++) pPos[i * 3 + k] += pVel[i * 3 + k] * real; }
    pGeo.attributes.position.needsUpdate = true; pGeo.attributes.color.needsUpdate = true;

    // câmera
    shake = Math.max(0, shake - real * 2.4);
    if (phase === 'intro') introCam(pt);
    else {
      const cineT = B.state === 'fall' && B.fallT < 2.0 ? 1 : 0; cine += (cineT - cine) * Math.min(1, real * 3.5);
      const sp = clamp((P.v - 28) / 13, 0, 1);
      camPos.set(P.x * 0.55, 6.2 + P.y * 0.35 + sp * 0.4, -P.s + 9.0 + sp * 0.8);
      camLook.set(P.x * 0.4, 0.4 + P.y * 0.2, -P.s - 20);
      const fi = curFaixa(); const fTarget = phase === 'run' && fi >= 0 && B.state === 'run' && P.s > FAIXAS[fi].s0 - 30 && B.s - P.s < 22 ? 1 : 0;
      focus += (fTarget - focus) * Math.min(1, real * 3);
      if (focus > 0.01) { tmp.set(P.x * 0.55, 7.0, -P.s + 8.0); camPos.lerp(tmp, focus); tmp2.set(B.x * 0.7, 0.4, -B.s - 7); camLook.lerp(tmp2, focus); }
      if (phase === 'count') { const u = smooth(pt / 1.6); introCam(5.2); tmp.set(P.x * 0.55, 6.2, -P.s + 9.0); camPos.lerp(tmp, u); }
      if (cine > 0.01) { const ang = 0.35 + (B.fallT || 0) * 0.7; tmp.set(B.x + Math.cos(ang) * 11, 4.2, -B.s + Math.sin(ang) * 11); camPos.lerp(tmp, cine * 0.92); tmp2.set(B.x, 0.9, -B.s); camLook.lerp(tmp2, cine); }
      if (ended && P.s > TRACK_END - 40) { const u = smooth((P.s - (TRACK_END - 40)) / 50); tmp.set(P.x - 7, 10, -P.s - 20); camPos.lerp(tmp, u); tmp2.set(4, -2, -P.s + 90); camLook.lerp(tmp2, u); }
    }
    camPos.x += (Math.random() - 0.5) * shake * 0.4; camPos.y += (Math.random() - 0.5) * shake * 0.3;
    camera.position.copy(camPos); camera.lookAt(camLook);
    if (phase === 'run') camera.rotation.z = (LANES[P.lane] - P.x) * -0.01;
    camera.fov = phase === 'intro' ? 50 : 58 + clamp((P.v - 28) * 0.7, 0, 9) - cine * 8; camera.updateProjectionMatrix();
    if (freeCam) { camera.position.copy(freeCam.p); camera.lookAt(freeCam.l); camera.fov = freeCam.fov; camera.updateProjectionMatrix(); }
    renderer.render(scene, camera);

    hudT += real;
    if (hudT > 0.08) {
      hudT = 0; const ci = curFaixa(); projV.set(B.x, 2.6, -B.s).project(camera); const gapNow = B.s - P.s;
      const hint = phase !== 'run' || ended ? '' : inFaixaZone(ci) && !canPull(ci) ? (gapNow > 10 ? 'Chega mais perto! Pegue ferraduras pra ganhar embalo' : '') : '';
      cb.onHud({ score, lives, streak, mult: mult(), embalo: P.embalo, kmh: Math.round(P.v * 3.6), gap: B.state === 'run' ? B.s - P.s : 99, progress: clamp(P.s / TRACK_END, 0, 1), faixa: Math.min(FAIXAS.length, fx.filter((f) => f !== 'pending').length + 1), canPull: canPull(ci), shoes: shoesGot, hint, bx: (projV.x * 0.5 + 0.5) * 100, by: (-projV.y * 0.5 + 0.5) * 100, bvis: B.state === 'run' && projV.z < 1 && phase === 'run' });
    }
    if (phase === 'run' && !ended && frames % Math.max(10, Math.round(26 - P.v * 0.4)) === 0) audio.hoof();
  }
  const ro = new ResizeObserver(() => { const s = size(); w = s.w; h = s.h; renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); }); ro.observe(container);
  raf = requestAnimationFrame(frame);

  return {
    ...api,
    dispose() {
      cancelAnimationFrame(raf); ro.disconnect(); audio.stopMusic(); audio.muffle(false);
      scene.traverse((o: THREE.Object3D) => { const m = o as THREE.Mesh; if (m.geometry) m.geometry.dispose(); const mat = m.material as THREE.Material | THREE.Material[] | undefined; (Array.isArray(mat) ? mat : mat ? [mat] : []).forEach((x) => { (x as THREE.MeshBasicMaterial).map?.dispose(); x.dispose(); }); });
      renderer.dispose(); renderer.domElement.remove();
    },
    debug: {
      teleport(s) { P.s = s; P.v = 30; B.s = s + 20; phase = 'run'; },
      freeze(f) { frozen = f; },
      cam(p, l, fov = 60) { freeCam = { p: new THREE.Vector3(...p), l: new THREE.Vector3(...l), fov }; },
      clearCam() { freeCam = null; },
      state: () => ({ P: { ...P }, B: { ...B }, score, lives, fx: [...fx], phase, runT, shoesGot, streak }),
      info: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles }),
    },
  };
}
