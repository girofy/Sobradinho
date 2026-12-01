// Motor "Laço na Barragem": o vaqueiro persegue o boi pela crista; você ARRASTA até o boi e SOLTA pra laçar; depois PUXA batendo na tela.
import * as THREE from 'three';
import { buildWorld, MORRO, TRACK_END } from '../barragem/world';
import { createBull, createRider } from './actors';
import { audio } from '../barragem/audio';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export type BannerKind = 'perfect' | 'catch' | 'miss' | 'info' | 'level';
export interface LacoHud { lacos: number; ropes: number; streak: number; level: number; perfects: number; guide: boolean; near: boolean; taught: boolean; bx: number; by: number; bvis: boolean; time: number; golden: boolean }
export interface PullState { on: boolean; v: number; need: number; danger: boolean }
export interface Callbacks {
  onHud(h: LacoHud): void;
  onBanner(text: string, kind: BannerKind, sub?: string): void;
  onPhase(p: 'intro' | 'run' | 'end'): void;
  onPull(p: PullState): void;
  onAim(on: boolean, x: number, y: number, hit: boolean): void;
  onEnd(r: LacoEnd): void;
}
export interface LacoEnd { lacos: number; perfects: number; bestStreak: number; level: number; ropesLost: number; seconds: number; shot: string | null }
export interface LacoGame {
  dispose(): void; aim(nx: number, ny: number): void; release(): void; cancelAim(): void; tap(): void; skip(): void;
  debug: { setTime(x: number): void; freeze(f: boolean): void; cam(p: [number, number, number], l: [number, number, number], fov?: number): void; clearCam(): void; state(): unknown; info(): unknown; teleport(s: number): void };
}
export interface Options { quality?: 'high' | 'low'; bot?: boolean; taught?: boolean; skipIntro?: boolean }

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const smooth = (x: number) => { const t = clamp(x, 0, 1); return t * t * (3 - 2 * t); };
const FLY = 0.42;               // tempo de voo do laço (s)
const ROPES = 5;
const RUN_TIME = 75;            // segundos por partida; cada laço devolve tempo
const SEG = 18;

export function createLaco(container: HTMLElement, cb: Callbacks, opts: Options = {}): LacoGame {
  const hi = (opts.quality ?? 'high') === 'high';
  const renderer = new THREE.WebGLRenderer({ antialias: hi, powerPreference: 'high-performance' });
  let dpr = Math.min(window.devicePixelRatio || 1, hi ? 1.75 : 1.2);
  renderer.setPixelRatio(dpr); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = hi; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const size = () => ({ w: Math.max(2, container.clientWidth), h: Math.max(2, container.clientHeight) });
  let { w, h } = size(); renderer.setSize(w, h);
  renderer.domElement.style.cssText = 'display:block;width:100%;height:100%;touch-action:none';
  container.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(54, w / h, 0.3, 7000);
  const world = buildWorld(scene, opts.quality ?? 'high', { faixas: false });
  { const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.5; pm.dispose(); }
  scene.traverse((o: THREE.Object3D) => { const m = o as THREE.Mesh; if (m.isMesh) m.receiveShadow = true; });
  const rider = createRider(); scene.add(rider.group);
  let bull = createBull(); scene.add(bull.group);

  // ---------- corda (18 pedacinhos) e laço ----------
  const ropeMat = new THREE.MeshLambertMaterial({ color: 0xf0d9a0, emissive: 0x4a3a18 });
  const ropeSeg = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.04, 0.04, 1, 5), ropeMat, SEG); ropeSeg.frustumCulled = false; ropeSeg.visible = false; scene.add(ropeSeg);
  const loop = new THREE.Mesh(new THREE.TorusGeometry(1, 0.055, 6, 28), ropeMat); loop.visible = false; loop.frustumCulled = false; scene.add(loop);
  const aimRing = new THREE.Mesh(new THREE.RingGeometry(0.86, 1.0, 40), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthTest: false, toneMapped: false }));
  aimRing.rotation.x = -Math.PI / 2; aimRing.visible = false; aimRing.renderOrder = 9; scene.add(aimRing);
  const guideRing = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.0, 40), new THREE.MeshBasicMaterial({ color: 0x22c55e, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthTest: false, toneMapped: false }));
  guideRing.rotation.x = -Math.PI / 2; guideRing.visible = false; guideRing.renderOrder = 9; scene.add(guideRing);
  const tmpQ = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), dir = new THREE.Vector3(), mid = new THREE.Vector3(), mtx = new THREE.Matrix4(), sc = new THREE.Vector3(1, 1, 1);
  function drawRope(pts: THREE.Vector3[]) {
    for (let i = 0; i < SEG; i++) {
      const a = pts[i], b = pts[i + 1]; dir.subVectors(b, a); const len = Math.max(0.001, dir.length()); dir.normalize();
      tmpQ.setFromUnitVectors(UP, dir); mid.addVectors(a, b).multiplyScalar(0.5); sc.set(1, len, 1); mtx.compose(mid, tmpQ, sc); ropeSeg.setMatrixAt(i, mtx);
    }
    ropeSeg.instanceMatrix.needsUpdate = true; ropeSeg.visible = true;
  }

  // poeira e confete
  const NP = 160; const pPos = new Float32Array(NP * 3), pVel = new Float32Array(NP * 3), pCol = new Float32Array(NP * 3), pAge = new Float32Array(NP).fill(9), pLife = new Float32Array(NP).fill(1);
  const pGeo = new THREE.BufferGeometry(); pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3)); pGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
  const dc = document.createElement('canvas'); dc.width = dc.height = 64; const dx = dc.getContext('2d')!; const gr = dx.createRadialGradient(32, 32, 2, 32, 32, 30); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); dx.fillStyle = gr; dx.fillRect(0, 0, 64, 64);
  const points = new THREE.Points(pGeo, new THREE.PointsMaterial({ map: new THREE.CanvasTexture(dc), size: 0.75, transparent: true, depthWrite: false, vertexColors: true, sizeAttenuation: true })); points.frustumCulled = false; scene.add(points);
  let pi = 0; const col = new THREE.Color(); const CONF = [0x2563eb, 0xf97316, 0xfbbf24, 0xffffff, 0x16a34a, 0xf43f5e];
  const emit = (x: number, y: number, z: number, vx: number, vy: number, vz: number, c: number, life = 1) => { const i = pi++ % NP; pPos.set([x, y, z], i * 3); pVel.set([vx, vy, vz], i * 3); col.setHex(c); pCol.set([col.r, col.g, col.b], i * 3); pAge[i] = 0; pLife[i] = life; };

  // ---------- estado ----------
  let t = 0, pt = 0, runT = 0, timeScale = 1, frozen = false, ended = false, phase: 'intro' | 'run' | 'end' = opts.skipIntro ? 'run' : 'intro', hudT = 0, shake = 0, cine = 0, lastShot: string | null = null;
  let lacos = 0, perfects = 0, ropes = ROPES, ropesLost = 0, streak = 0, bestStreak = 0, level = 1;
  let timeLeft = RUN_TIME, golden = false;
  const R = { s: 0, x: 0, v: 22 };
  const B = { s: 13, x: 0, v: 22, state: 'run' as 'run' | 'tow' | 'fall' | 'gone', fallT: 0, mode: 'cruise' as 'cruise' | 'surge' | 'brake', modeT: 3, ph: 0, respawn: 0 };
  const throwSt = { on: false, t0: 0, from: new THREE.Vector3(), to: new THREE.Vector3(), tgt: new THREE.Vector3(), radius: 2, res: 'idle' as 'idle' | 'catch' | 'miss', done: false, retract: 0 };
  const pull = { on: false, v: 0.2, t: 0, jerkT: 0.8, last: 0 };
  let aimState = { on: false, x: 0, y: 0, wx: 0, wz: 0, hit: false };
  let freeCam: { p: THREE.Vector3; l: THREE.Vector3; fov: number } | null = null;
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -1.3), hitPt = new THREE.Vector3();
  const neckW = new THREE.Vector3(), handW = new THREE.Vector3(), hornW = new THREE.Vector3(), projV = new THREE.Vector3();
  let taught = !!opts.taught; let throws = 0;
  cb.onPhase(phase);

  const rad = () => Math.max(1.15, 2.5 - 0.13 * (level - 1));
  const gapTarget = () => Math.min(19, 12 + level * 0.8);
  const guideOn = () => throws < 3 || level <= 2;
  const bullNeck = (out: THREE.Vector3) => { bull.neck.updateWorldMatrix(true, false); return out.setFromMatrixPosition(bull.neck.matrixWorld); };

  function say(text: string, kind: BannerKind, sub?: string) { cb.onBanner(text, kind, sub); }
  function tintGold() { bull.group.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; (Array.isArray(m.material) ? m.material : [m.material]).forEach((mt) => { const s = mt as THREE.MeshStandardMaterial; if (s.color) s.color.lerp(new THREE.Color(0xf2b632), 0.72); if (s.emissive) s.emissive.setHex(0x2e1d00); }); }); }
  function spawnBull(gap: number) { scene.remove(bull.group); bull = createBull(); scene.add(bull.group); B.s = R.s + gap; B.x = 0; B.state = 'run'; B.fallT = 0; B.mode = 'cruise'; B.modeT = 2.5; B.v = R.v; audio.moo();
    golden = level >= 2 && Math.random() < 0.18; if (golden) { tintGold(); say('BOI DOURADO!', 'perfect', 'vale +2 laços. Não deixa escapar!'); } }

  function loseRope(why: string) {
    ropes--; ropesLost++; streak = 0; audio.miss();
    say(why, 'miss', ropes > 0 ? `${ropes} ${ropes === 1 ? 'corda' : 'cordas'}` : 'acabaram as cordas');
    if (ropes <= 0) finish();
  }
  function finish() {
    if (ended) return; ended = true; phase = 'end'; cb.onPhase('end'); audio.stopMusic(); audio.muffle(false);
    const res: LacoEnd = { lacos, perfects, bestStreak, level, ropesLost, seconds: runT, shot: lastShot ?? snap() };
    setTimeout(() => cb.onEnd(res), 1600);
  }
  function snap(): string | null { try { renderer.render(scene, camera); return renderer.domElement.toDataURL('image/jpeg', 0.85); } catch { return null; } }

  // ---------- entradas do jogador ----------
  function worldFromScreen(nx: number, ny: number): THREE.Vector3 | null {
    ndc.set(nx * 2 - 1, -(ny * 2 - 1)); ray.setFromCamera(ndc, camera);
    return ray.ray.intersectPlane(plane, hitPt) ? hitPt.clone() : null;
  }
  const api = {
    aim(nx: number, ny: number) {
      if (phase !== 'run' || ended || throwSt.on || pull.on || B.state !== 'run') return;
      const p = worldFromScreen(nx, ny); if (!p) return;
      const d = clamp(-p.z - R.s, 3, 28); p.z = -(R.s + d); p.x = clamp(p.x, -5.5, 5.5);
      aimState = { on: true, x: nx, y: ny, wx: p.x, wz: p.z, hit: false };
      aimRing.visible = true; aimRing.position.set(p.x, 0.08, p.z); aimRing.scale.setScalar(rad());
      bullNeck(neckW); const dist = Math.hypot(neckW.x - p.x, neckW.z - p.z); const near = dist < rad() * 0.95; aimState.hit = near;
      (aimRing.material as THREE.MeshBasicMaterial).color.setHex(near ? 0x22c55e : 0xffffff);
      cb.onAim(true, nx, ny, near);
    },
    cancelAim() { aimState.on = false; aimRing.visible = false; cb.onAim(false, 0, 0, false); },
    release() {
      if (!aimState.on || phase !== 'run' || throwSt.on || pull.on || B.state !== 'run') { api.cancelAim(); return; }
      // recalcula a mira NO INSTANTE de soltar (o dedo parado não pode deixar a mira velha: o boi anda ~22 m/s)
      api.aim(aimState.x, aimState.y);
      if (!aimState.on) { api.cancelAim(); return; }
      // o laço já sai "puxando a frente" do boi: onde você aponta é onde o boi está agora; a mira embute a antecipação
      // CORREÇÃO: a mira verde mede a distância até o PESCOÇO do boi. O ponto de queda tem que ser a mira
      // deslocada só pelo que o boi anda durante o voo (frente e lado). Antes a conta partia da origem do boi
      // e deslocava a zona de acerto real em relação à zona verde: mira verde, mas "ERROU!".
      const aimAmp = Math.min(3.2, 0.8 + level * 0.35), aimW = 0.9 + level * 0.07;
      const latMid = Math.sin((B.ph + FLY * 0.5) * aimW) * aimAmp;
      const dxFly = (latMid - B.x) * (1 - Math.exp(-4 * FLY));
      const predicted = new THREE.Vector3(aimState.wx + dxFly, 0, aimState.wz - B.v * FLY);
      handW.setFromMatrixPosition(rider.hand.matrixWorld); rider.hand.updateWorldMatrix(true, false); handW.setFromMatrixPosition(rider.hand.matrixWorld);
      throwSt.on = true; throwSt.t0 = t; throwSt.from.copy(handW); throwSt.tgt.copy(predicted); throwSt.tgt.y = 0.4; throwSt.radius = rad(); throwSt.res = 'idle'; throwSt.done = false;
      throws++; taught = true; audio.whip(); api.cancelAim();
    },
    tap() {
      if (phase === 'intro') { api.skip(); return; }
      if (!pull.on || ended) return;
      pull.v = clamp(pull.v + 0.085, 0, 1.05); pull.last = t; audio.tick(); shake = Math.max(shake, 0.12);
    },
    skip() { if (phase === 'intro') { phase = 'run'; cb.onPhase('run'); audio.startMusic(); } },
  };

  // ---------- simulação ----------
  function step(dt: number) {
    t += dt; pt += dt;
    if (phase === 'intro') { if (pt > 4.6) api.skip(); return; }
    if (phase !== 'run') return;
    runT += dt;
    timeLeft -= dt;
    if (timeLeft <= 0 && !pull.on && !(throwSt.on && throwSt.res === 'idle')) { timeLeft = 0; say('ACABOU O TEMPO!', 'info', `${lacos} ${lacos === 1 ? 'laço' : 'laços'}`); finish(); return; }
    // a mira acompanha o boi a cada quadro: anel e "SOLTA!" verdes sempre refletem o que acontece AGORA, mesmo com o dedo parado
    if (aimState.on && !throwSt.on && !pull.on && B.state === 'run') api.aim(aimState.x, aimState.y);

    // boi
    if (B.state === 'run' || B.state === 'tow') {
      B.modeT -= dt;
      if (B.modeT <= 0 && B.state === 'run') { const r = Math.random(); B.mode = level >= 2 && r < 0.3 ? 'surge' : level >= 3 && r < 0.55 ? 'brake' : 'cruise'; B.modeT = B.mode === 'cruise' ? 2 + Math.random() * 1.5 : 1.0; }
      const base = 22 + Math.min(9, level * 0.8) + (golden ? 3 : 0);
      let vb = base + (B.mode === 'surge' ? 5 : B.mode === 'brake' ? -5 : Math.sin(t * 0.8) * 0.8);
      if (B.state === 'tow') vb = base * 0.6;
      B.v += (vb - B.v) * Math.min(1, dt * 3); B.s += B.v * dt; B.ph += dt;
      const lat = Math.sin(B.ph * (0.9 + level * 0.07)) * Math.min(3.2, 0.8 + level * 0.35);
      B.x += (lat - B.x) * Math.min(1, dt * 4);
    } else if (B.state === 'fall') {
      B.fallT += dt; B.v = Math.max(0, B.v - dt * 30); B.s += B.v * dt;
      if (B.fallT > 2.4) spawnBull(gapTarget());
    }
    // vaqueiro persegue sozinho
    const gap = B.s - R.s;
    const vR = B.state === 'tow' ? B.v + 1.5 : B.v + clamp((gap - gapTarget()) * 0.7, -6, 9);
    R.v += (vR - R.v) * Math.min(1, dt * 2.2); R.s += R.v * dt;
    R.x += ((B.state === 'run' ? B.x * 0.35 : 0) - R.x) * Math.min(1, dt * 2);

    // laço em voo
    if (throwSt.on) {
      const k = (t - throwSt.t0) / FLY;
      if (!throwSt.done && k >= 1) {
        throwSt.done = true;
        bullNeck(neckW); const d = Math.hypot(neckW.x - throwSt.tgt.x, neckW.z - throwSt.tgt.z);
        if (B.state === 'run' && d <= throwSt.radius * 1.25) { // folga: a mira verde (0,95) acerta mesmo com erro de previsão do movimento do boi
          throwSt.res = 'catch'; B.state = 'tow'; rider.jump?.(); pull.on = true; pull.v = 0.32; pull.jerkT = 0.9; pull.t = 0; audio.hit(false); audio.muffle(true);
          const perfect = d <= throwSt.radius * 0.4; (throwSt as unknown as { perfect: boolean }).perfect = perfect;
          cb.onBanner(perfect ? 'LAÇO PERFEITO!' : 'LAÇOU!', perfect ? 'perfect' : 'catch', 'agora PUXA! bata na tela');
          for (let i = 0; i < 18; i++) emit(neckW.x, neckW.y, neckW.z, (Math.random() - 0.5) * 6, 1 + Math.random() * 4, (Math.random() - 0.5) * 6, CONF[i % 6], 0.9);
        } else { throwSt.res = 'miss'; throwSt.retract = t; loseRope(d <= throwSt.radius * 1.9 ? 'QUASE!' : 'ERROU!'); for (let i = 0; i < 8; i++) emit(throwSt.tgt.x, 0.2, throwSt.tgt.z, (Math.random() - 0.5) * 3, 1, (Math.random() - 0.5) * 3, 0xe6cfa6, 0.6); }
      }
      if (throwSt.res === 'miss' && t - throwSt.retract > 0.5) throwSt.on = false;
    }
    // puxada
    if (pull.on) {
      pull.t += dt; pull.jerkT -= dt;
      pull.v = clamp(pull.v - (0.12 + level * 0.012) * dt, -0.2, 1.1);
      if (pull.jerkT <= 0) { pull.v -= 0.06 + level * 0.006; pull.jerkT = 0.7 + Math.random() * 0.6; shake = Math.max(shake, 0.4); audio.hit(false); }
      cb.onPull({ on: true, v: clamp(pull.v, 0, 1), need: 1, danger: pull.v < 0.18 });
      if (pull.v >= 1) {
        pull.on = false; throwSt.on = false; cb.onPull({ on: false, v: 1, need: 1, danger: false }); audio.muffle(false);
        const perfect = !!(throwSt as unknown as { perfect: boolean }).perfect; const comboBonus = (streak + 1) % 3 === 0 ? 1 : 0; const gain = (perfect ? 2 : 1) + (golden ? 2 : 0) + comboBonus; const bonusT = perfect ? 6 : 4; timeLeft = Math.min(RUN_TIME, timeLeft + bonusT);
        lacos += gain; if (perfect) perfects++; streak++; ropes = Math.min(ROPES + 1, ropes + 1); bestStreak = Math.max(bestStreak, streak); level++;
        B.state = 'fall'; B.fallT = 0; timeScale = 0.28; shake = 0.9; audio.whip(); audio.cheer(); if (perfect) audio.perfect();
        cb.onBanner(`+${gain} ${gain === 1 ? 'LAÇO' : 'LAÇOS'}`, golden || comboBonus ? 'perfect' : 'catch', golden ? 'BOI DOURADO!' : comboBonus ? `COMBO de ${streak}! +1 bônus` : streak >= 2 ? `${streak} seguidos · +${bonusT}s` : `+${bonusT}s no relógio`); golden = false;
        if (level % 3 === 0) setTimeout(() => say(`NÍVEL ${level}`, 'level', 'o boi tá mais rápido'), 1200);
        for (let k = 0; k < 60; k++) emit(B.x + (Math.random() - 0.5) * 1.5, 1 + Math.random(), -B.s, (Math.random() - 0.5) * 9, 3 + Math.random() * 6, (Math.random() - 0.5) * 9, CONF[k % 6], 1.6);
        setTimeout(() => { if (!ended) lastShot = snap(); }, 500);
      } else if (pull.v <= -0.15 || pull.t > 8) {
        pull.on = false; throwSt.on = false; B.state = 'run'; B.mode = 'surge'; B.modeT = 1.2; cb.onPull({ on: false, v: 0, need: 1, danger: false }); audio.muffle(false);
        loseRope('A CORDA ESTOUROU!');
      }
    }
    // poeira do galope
    if (Math.floor(t * 16) !== Math.floor((t - dt) * 16)) { emit(R.x + (Math.random() - 0.5) * 0.6, 0.1, -R.s + 1.0, (Math.random() - 0.5), 0.5, 1 + Math.random(), 0xd9c3a0, 0.45); if (B.state !== 'fall') emit(B.x + (Math.random() - 0.5) * 0.6, 0.1, -B.s + 1.2, (Math.random() - 0.5), 0.5, 1, 0xd9c3a0, 0.45); }
    // pista infinita: volta pro começo quando chega no morro
    if (R.s > TRACK_END - 80) { const back = R.s - 60; R.s -= back; B.s -= back; for (let i = 0; i < NP; i++) pAge[i] = 9; }

    if (opts.bot) bot();
  }

  function bot() {
    if (pull.on) { if (t - pull.last > 0.12) api.tap(); return; }
    if (throwSt.on || B.state !== 'run' || phase !== 'run' || runT < 1.5) return;
    if (Math.random() < 0.9) { bullNeck(neckW); projV.copy(neckW).project(camera); api.aim((projV.x * 0.5 + 0.5) + (Math.random() - 0.5) * 0.02, (-projV.y * 0.5 + 0.5)); if (aimState.hit || Math.random() < 0.15) api.release(); }
  }

  // ---------- quadro ----------
  let last = 0, raf = 0, frames = 0, slow = 0;
  const camPos = new THREE.Vector3(), camLook = new THREE.Vector3(), tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3();
  const KEYS = [
    { t: 0, p: [-90, 70, 130] as [number, number, number], l: [20, -4, -90] as [number, number, number] },
    { t: 2.2, p: [-26, 22, 62] as [number, number, number], l: [10, 0, -30] as [number, number, number] },
    { t: 3.6, p: [13, 6, 20] as [number, number, number], l: [-2, 1.4, -8] as [number, number, number] },
    { t: 4.6, p: [12.5, 5.6, 15.5] as [number, number, number], l: [-2.5, 1.4, -8] as [number, number, number] },
  ];
  function introCam(k: number) { let i = 0; while (i < KEYS.length - 2 && k > KEYS[i + 1].t) i++; const a = KEYS[i], b = KEYS[i + 1]; const u = smooth((k - a.t) / (b.t - a.t)); camPos.set(...a.p).lerp(tmp.set(...b.p), u); camLook.set(...a.l).lerp(tmp.set(...b.l), u); }

  function frame(now: number) {
    raf = requestAnimationFrame(frame);
    if (!last) last = now; const real = Math.min(0.05, (now - last) / 1000); last = now;
    frames++; slow = slow * 0.95 + real * 0.05;
    if (frames % 120 === 0 && slow > 0.036 && dpr > 1) { dpr = Math.max(1, dpr - 0.35); renderer.setPixelRatio(dpr); renderer.setSize(w, h); }
    const target = B.state === 'fall' && B.fallT < 1.1 ? 0.3 : pull.on ? 0.8 : 1;
    timeScale += (target - timeScale) * Math.min(1, real * 7);
    const dt = real * timeScale;
    if (!frozen) { if (!ended) step(dt); else { t += dt; R.v = Math.max(0, R.v - dt * 14); R.s += R.v * dt; B.s += Math.max(0, B.v) * dt * 0.5; } world.update(t, dt, -R.s); }

    // atores
    rider.group.position.set(R.x, 0, -R.s);
    const wind = throwSt.on && throwSt.res === 'idle' ? 0.13 + 0.36 * smooth((t - throwSt.t0) / FLY * 1.6) : aimState.on ? 0.85 : pull.on ? 0.1 : 0;
    rider.update(t, phase === 'run' || ended ? R.v : 0, wind, pull.on ? clamp(0.4 + (1 - pull.v) * 0.5, 0, 1) : 0);
    bull.group.position.set(B.x, 0, -B.s); bull.group.visible = B.state !== 'gone';
    bull.group.rotation.y = pull.on ? Math.sin(t * 14) * 0.12 : 0;
    bull.update(t, phase === 'run' || ended ? B.v : 0, B.state === 'fall' ? Math.min(1, B.fallT / 0.8) : 0);

    if (phase === 'run' && !ended && !frozen) { if (Math.random() < real * 22) emit(R.x + (Math.random() - 0.5) * 0.8, 0.15, -R.s + 1.5, (Math.random() - 0.5) * 1.2, 0.8 + Math.random(), 3 + Math.random() * 2, 0xd9c7a3, 0.6); if (B.state === 'run' && Math.random() < real * 24) emit(B.x + (Math.random() - 0.5) * 0.9, 0.15, -B.s + 1.6, (Math.random() - 0.5) * 1.4, 0.9 + Math.random(), 3.5 + Math.random() * 2, 0xe0cfaa, 0.7); }
    // corda e laço
    rider.hand.updateWorldMatrix(true, false); handW.setFromMatrixPosition(rider.hand.matrixWorld); rider.horn.updateWorldMatrix(true, false); hornW.setFromMatrixPosition(rider.horn.matrixWorld);
    bullNeck(neckW);
    const pts: THREE.Vector3[] = []; for (let i = 0; i <= SEG; i++) pts.push(new THREE.Vector3());
    if (throwSt.on && throwSt.res !== 'catch') {
      const k = clamp((t - throwSt.t0) / FLY, 0, 1); const retract = throwSt.res === 'miss' ? clamp((t - throwSt.retract) / 0.5, 0, 1) : 0;
      const start = handW; const endBase = throwSt.tgt; const kk = k * (1 - retract * 0.9);
      const end = tmp2.copy(start).lerp(endBase, kk); end.y = 0.6 + Math.sin(Math.min(1, kk) * Math.PI) * 3.4 * (1 - kk * 0.4) + (1 - kk) * start.y * 0.5;
      for (let i = 0; i <= SEG; i++) { const u = i / SEG; pts[i].copy(start).lerp(end, u); pts[i].y += Math.sin(u * Math.PI) * 0.7 * (1 - kk) - (0.5 * Math.sin(u * Math.PI)); }
      drawRope(pts);
      loop.visible = true; loop.position.copy(end); loop.rotation.set(Math.PI / 2 - 0.5 * (1 - kk), 0, 0); loop.scale.setScalar(Math.max(0.15, throwSt.radius * smooth(kk * 1.3) * (1 - retract * 0.9)));
    } else if (pull.on || (throwSt.on && throwSt.res === 'catch')) {
      const tension = pull.on ? clamp(pull.v, 0, 1) : 1; const sag = (1 - tension) * 1.1;
      for (let i = 0; i <= SEG; i++) { const u = i / SEG; pts[i].copy(hornW).lerp(neckW, u); pts[i].y -= Math.sin(u * Math.PI) * sag; pts[i].x += Math.sin(u * 9 + t * 40) * 0.025 * (1 - tension + 0.3); }
      drawRope(pts); loop.visible = true; loop.position.copy(neckW).add(tmp.set(0, 0, 0.1)); loop.rotation.set(0.2, Math.PI / 2, 0); loop.scale.setScalar(0.62);
    } else { ropeSeg.visible = false; loop.visible = false; }
    // guia: anel verde na previsão do boi
    if (aimState.on && guideOn() && B.state === 'run') { guideRing.visible = true; guideRing.position.set(neckW.x, 0.07, neckW.z); guideRing.scale.setScalar(rad() * 1.05); } else guideRing.visible = false;
    if (aimState.on && B.state !== 'run') api.cancelAim();

    for (let i = 0; i < NP; i++) { if (pAge[i] > pLife[i]) { pPos[i * 3 + 1] = -500; continue; } pAge[i] += real; pVel[i * 3 + 1] -= real * 9; for (let k = 0; k < 3; k++) pPos[i * 3 + k] += pVel[i * 3 + k] * real; }
    pGeo.attributes.position.needsUpdate = true; pGeo.attributes.color.needsUpdate = true;

    // câmera 3/4: acima e ao lado, vendo vaqueiro, boi e a barragem
    shake = Math.max(0, shake - real * 2.4);
    if (phase === 'intro') introCam(pt);
    else {
      const mx = (R.x + B.x) / 2, ms = (R.s + B.s) / 2;
      camPos.set(R.x * 0.5 + 1.6, 5.4 + (pull.on ? -0.6 : 0), -R.s + 9.4 - (pull.on ? 1.2 : 0));
      camLook.set(mx * 0.5 + 0.2, 1.3, -ms - 1.0);
      const cineT = B.state === 'fall' && B.fallT < 1.9 ? 1 : 0; cine += (cineT - cine) * Math.min(1, real * 3.5);
      if (cine > 0.01) { const ang = 0.5 + B.fallT * 0.6; tmp.set(B.x + Math.cos(ang) * 13, 4.6, -B.s + Math.sin(ang) * 13); camPos.lerp(tmp, cine * 0.9); tmp2.set(B.x, 0.9, -B.s); camLook.lerp(tmp2, cine); }
    }
    camPos.x += (Math.random() - 0.5) * shake * 0.4; camPos.y += (Math.random() - 0.5) * shake * 0.3;
    camera.position.copy(camPos); camera.lookAt(camLook);
    camera.fov = phase === 'intro' ? 50 : 58 + clamp((R.v - 16) * 0.25, 0, 5) - (pull.on ? 2 : 0) - cine * 6; camera.updateProjectionMatrix();
    if (freeCam) { camera.position.copy(freeCam.p); camera.lookAt(freeCam.l); camera.fov = freeCam.fov; camera.updateProjectionMatrix(); }
    renderer.render(scene, camera);

    hudT += real;
    if (hudT > 0.08) {
      hudT = 0; projV.set(B.x, 2.9, -B.s).project(camera);
      cb.onHud({ lacos, ropes, streak, level, perfects, guide: guideOn(), near: aimState.hit, taught, time: Math.ceil(timeLeft), golden, bx: (projV.x * 0.5 + 0.5) * 100, by: (-projV.y * 0.5 + 0.5) * 100, bvis: B.state === 'run' && projV.z < 1 && phase === 'run' });
    }
    if (phase === 'run' && !ended && frames % 12 === 0 && R.v > 8) audio.hoof();
  }
  const ro = new ResizeObserver(() => { const s = size(); w = s.w; h = s.h; renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); }); ro.observe(container);
  raf = requestAnimationFrame(frame);
  if (opts.skipIntro) audio.startMusic();

  return {
    ...api,
    dispose() {
      cancelAnimationFrame(raf); ro.disconnect(); audio.stopMusic(); audio.muffle(false);
      scene.traverse((o: THREE.Object3D) => { const m = o as THREE.Mesh; if (m.geometry) m.geometry.dispose(); const mat = m.material as THREE.Material | THREE.Material[] | undefined; (Array.isArray(mat) ? mat : mat ? [mat] : []).forEach((x) => { (x as THREE.MeshBasicMaterial).map?.dispose(); x.dispose(); }); });
      renderer.dispose(); renderer.domElement.remove();
    },
    debug: {
      freeze(f) { frozen = f; }, cam(p, l, fov = 54) { freeCam = { p: new THREE.Vector3(...p), l: new THREE.Vector3(...l), fov }; }, clearCam() { freeCam = null; },
      state: () => ({ R: { ...R }, B: { ...B }, lacos, ropes, level, phase, pull: { ...pull }, throws, cam: camera.position.toArray(), look: camLook.toArray(), thr: { on: throwSt.on, res: throwSt.res, tgt: throwSt.tgt.toArray(), from: throwSt.from.toArray() } }),
      info: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles }),
      teleport(s) { R.s = s; B.s = s + 14; }, setTime(x: number) { timeLeft = x; },
    },
  };
  void MORRO;
}
