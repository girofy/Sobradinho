// Motor "Laço na Barragem 2.0": corrida do dia de 5 bois (os mesmos pra todo mundo), da usina ao Pé do Morro.
// Você ARRASTA até o boi e SOLTA pra laçar; depois PUXA com UM toque na hora certa. Cada boi tem um trecho: se passar do marco, escapa.
import { leve } from './leve';
import * as THREE from 'three';
import { COATS } from './coats';
import { modelsReady } from './models';
import { buildWorld, MORRO, TRACK_END } from '../barragem/world';
import { createBull, createRider } from './actors';
import { audio } from '../barragem/audio';
import { dayRoster, nextKey, rngFor, todayKey, TIER_NAME, type BullDef } from './daily';

export type BannerKind = 'perfect' | 'catch' | 'miss' | 'info' | 'level';
export interface LacoHud { lacos: number; ropes: number; streak: number; level: number; perfects: number; guide: boolean; near: boolean; taught: boolean; bx: number; by: number; bvis: boolean; golden: boolean; bullIdx: number; bullTotal: number; bullName: string; bullTier: number; segLeft: number; score: number; assist: boolean }
export interface PullState { on: boolean; v: number; need: number; danger: boolean; timing?: { pos: number; a: number; b: number; tries: number } }
export interface Callbacks {
  onHud(h: LacoHud): void;
  onBanner(text: string, kind: BannerKind, sub?: string): void;
  onPhase(p: 'intro' | 'run' | 'end'): void;
  onPull(p: PullState): void;
  onMarker?(pos: number): void;
  onAim(on: boolean, x: number, y: number, hit: boolean): void;
  onEnd(r: LacoEnd): void;
}
export interface BullResult { id: string; name: string; tier: number; reached: boolean; caught: boolean; perfect: boolean; pts: number }
export interface LacoEnd {
  lacos: number; perfects: number; bestStreak: number; level: number; ropesLost: number; seconds: number; shot: string | null;
  score: number; caught: number; total: number; bulls: BullResult[]; day: string; tomorrowBoss: string; complete: boolean; assisted: boolean;
}
export interface LacoGame {
  dispose(): void; aim(nx: number, ny: number): void; release(): void; cancelAim(): void; tap(): void; skip(): void;
  debug: { setTime(x: number): void; freeze(f: boolean): void; cam(p: [number, number, number], l: [number, number, number], fov?: number): void; clearCam(): void; state(): unknown; info(): unknown; teleport(s: number): void };
}
export interface Options { quality?: 'high' | 'low'; bot?: boolean; taught?: boolean; skipIntro?: boolean; dayKey?: string; hatColor?: number; novice?: boolean }

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const smooth = (x: number) => { const t = clamp(x, 0, 1); return t * t * (3 - 2 * t); };
const FLY = 0.42;               // tempo de voo do laço (s)
const ROPES = 5;
const SEG = 18;

/** Bandeirinhas atravessando a pista: cor, festa e sensação de velocidade, com 2 chamadas de desenho. */
function bunting(scene: THREE.Scene, hi: boolean) {
  const step = hi ? 55 : 90, per = 15, rows: number[] = []; for (let s = 45; s < TRACK_END + 40; s += step) rows.push(s);
  const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([-0.42, 0, 0, 0.42, 0, 0, 0.42, -0.95, 0, -0.42, 0, 0, 0.42, -0.95, 0, 0, -0.62, 0, -0.42, 0, 0, 0, -0.62, 0, -0.42, -0.95, 0], 3));
  const flags = new THREE.InstancedMesh(tri, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), rows.length * per);
  const poles = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.07, 0.09, 8.4, 6), new THREE.MeshLambertMaterial({ color: 0xf4efe2 }), rows.length * 2);
  const pal = [0x0a3dff, 0xff7a1a, 0xffc83d, 0x17a56b, 0xe5336b].map((c) => new THREE.Color(c)); const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3();
  rows.forEach((s, r) => {
    [-6.6, 6.6].forEach((x, k) => poles.setMatrixAt(r * 2 + k, m.makeTranslation(x, 4.2, -s)));
    for (let i = 0; i < per; i++) { const u = (i + 0.5) / per; e.set(0, 0, (u - 0.5) * 0.35); flags.setMatrixAt(r * per + i, m.compose(p.set(-6.6 + u * 13.2, 8.2 - Math.sin(u * Math.PI) * 1.3, -s), q.setFromEuler(e), one)); flags.setColorAt(r * per + i, pal[(i + r) % pal.length]); }
  });
  flags.frustumCulled = poles.frustumCulled = false; scene.add(flags, poles);
}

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
  const world = buildWorld(scene, opts.quality ?? 'high', { faixas: false, renderer });
  scene.traverse((o: THREE.Object3D) => { const m = o as THREE.Mesh; if (m.isMesh) m.receiveShadow = true; });
  const rider = createRider(); if (!hi) leve(rider.group); scene.add(rider.group);
  if (opts.hatColor !== undefined) rider.group.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; (Array.isArray(m.material) ? m.material : [m.material]).forEach((mt) => { const s = mt as THREE.MeshStandardMaterial; if (s.color && (s.name === 'HatBrown' || s.name === 'HatLightBrown')) s.color.setHex(opts.hatColor!); }); });
  let bull = createBull(COATS[dayRoster(opts.dayKey ?? todayKey())[0].id]); if (!hi) leve(bull.group); scene.add(bull.group);
  bunting(scene, hi);

  // ---------- corda (18 pedacinhos) e laço ----------
  const ropeMat = new THREE.MeshLambertMaterial({ color: 0xf0d9a0, emissive: 0x4a3a18 });
  const ropeSeg = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.04, 0.04, 1, 5), ropeMat, SEG); ropeSeg.frustumCulled = false; ropeSeg.visible = false; scene.add(ropeSeg);
  const loop = new THREE.Mesh(new THREE.TorusGeometry(1, 0.055, 6, 28), ropeMat); loop.visible = false; loop.frustumCulled = false; scene.add(loop);
  const aimRing = new THREE.Mesh(new THREE.RingGeometry(0.86, 1.0, 40), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthTest: false, toneMapped: false }));
  aimRing.rotation.x = -Math.PI / 2; aimRing.visible = false; aimRing.renderOrder = 9; scene.add(aimRing);
  const guideRing = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.0, 40), new THREE.MeshBasicMaterial({ color: 0x22c55e, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthTest: false, toneMapped: false }));
  guideRing.rotation.x = -Math.PI / 2; guideRing.visible = false; guideRing.renderOrder = 9; scene.add(guideRing);
  const missRing = new THREE.Mesh(new THREE.RingGeometry(0.88, 1.0, 40), new THREE.MeshBasicMaterial({ color: 0xff3b5c, transparent: true, opacity: 0.95, side: THREE.DoubleSide, depthTest: false, toneMapped: false }));
  missRing.rotation.x = -Math.PI / 2; missRing.visible = false; missRing.renderOrder = 9; scene.add(missRing);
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
  const dayKey = opts.dayKey ?? todayKey();
  const roster: BullDef[] = dayRoster(dayKey);
  const SEG_LEN = TRACK_END / roster.length;     // cada boi tem o seu trecho da barragem
  let t = 0, pt = 0, runT = 0, timeScale = 1, frozen = false, ended = false, phase: 'intro' | 'run' | 'end' = opts.skipIntro ? 'run' : 'intro', hudT = 0, shake = 0, cine = 0, lastShot: string | null = null, hitstop = 0, shotDue = false;
  let lacos = 0, perfects = 0, ropes = ROPES, ropesLost = 0, streak = 0, bestStreak = 0, level = 1;
  let idx = 0, score = 0, missRow = 0, assistUsed = false, spawnS = 13, catchF = 0, missT = 0;
  let cur: BullDef = roster[0]; let golden = cur.tier === 5; let rng = rngFor(dayKey, 0);
  const results: BullResult[] = [];
  const R = { s: 0, x: 0, v: 14 };
  const B = { s: 13, x: 0, v: 14, state: 'run' as 'run' | 'tow' | 'fall' | 'gone', fallT: 0, mode: 'cruise' as 'cruise' | 'surge' | 'brake', modeT: 3, ph: 0, respawn: 0 };
  const throwSt = { on: false, t0: 0, from: new THREE.Vector3(), to: new THREE.Vector3(), tgt: new THREE.Vector3(), radius: 2, res: 'idle' as 'idle' | 'catch' | 'miss', done: false, retract: 0, perfect: false, assisted: false };
  const pull = { on: false, pos: 0, dir: 1, zc: 0.5, tries: 0, t: 0, last: -9, q: 0 };
  let aimState = { on: false, x: 0, y: 0, wx: 0, wz: 0, hit: false };
  let freeCam: { p: THREE.Vector3; l: THREE.Vector3; fov: number } | null = null;
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -1.3), hitPt = new THREE.Vector3();
  const neckW = new THREE.Vector3(), handW = new THREE.Vector3(), hornW = new THREE.Vector3(), projV = new THREE.Vector3();
  let taught = !!opts.taught; let throws = 0;
  cb.onPhase(phase);

  const segEnd = () => (idx + 1) * SEG_LEN;
  const assistOn = () => missRow >= 2;
  const rad = () => cur.rad * (assistOn() ? 1.15 : 1) * (opts.novice ? 1.25 : 1);   // primeira corrida da vida: laço mais generoso
  const gapTarget = () => 11 + cur.tier * 0.9;
  const guideOn = () => throws < 3 || idx <= 1;
  const latAt = (ph: number) => cur.flip > 0 ? (Math.floor(ph / cur.flip) % 2 ? 1 : -1) * cur.swerve : Math.sin(ph * cur.swerveW) * cur.swerve;
  const bullNeck = (out: THREE.Vector3) => { bull.neck.updateWorldMatrix(true, false); return out.setFromMatrixPosition(bull.neck.matrixWorld); };

  function say(text: string, kind: BannerKind, sub?: string) { cb.onBanner(text, kind, sub); }
  function tintBull(g: THREE.Object3D, d: BullDef) {
    if (!d.tint || modelsReady()) return; const c = new THREE.Color(d.tint.color); const tn = d.tint;
    g.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; (Array.isArray(m.material) ? m.material : [m.material]).forEach((mt) => { const s = mt as THREE.MeshStandardMaterial; if (s.color) s.color.lerp(c, tn.amt); if (s.emissive && tn.glow !== undefined) s.emissive.setHex(tn.glow); }); });
  }
  function announce() { say(cur.tier === 5 ? 'O DOURADO!' : cur.name.toUpperCase(), cur.tier === 5 ? 'perfect' : 'level', `${TIER_NAME[cur.tier]} · boi ${idx + 1} de ${roster.length}`); }
  function spawnBull(gap: number) {
    scene.remove(bull.group); cur = roster[idx]; bull = createBull(COATS[cur.id]); if (!hi) leve(bull.group); scene.add(bull.group);
    golden = cur.tier === 5; level = idx + 1; rng = rngFor(dayKey, idx);
    B.s = R.s + gap; spawnS = B.s; B.x = 0; B.state = 'run'; B.fallT = 0; B.mode = 'cruise'; B.modeT = 2.2; B.v = R.v; B.ph = 0;
    tintBull(bull.group, cur); audio.moo(); announce();
  }
  tintBull(bull.group, cur);
  function nextBull() { idx++; if (idx >= roster.length) { finish(); return; } spawnBull(gapTarget()); }
  function escapeBull() {
    results.push({ id: cur.id, name: cur.name, tier: cur.tier, reached: true, caught: false, perfect: false, pts: 0 });
    streak = 0; loseRope(`${cur.name.toUpperCase()} ESCAPOU!`, 'passou do marco e foi embora'); if (!ended) nextBull();
  }

  function loseRope(why: string, hint?: string) {
    ropes--; ropesLost++; streak = 0; audio.miss();
    say(why, 'miss', ropes <= 0 ? 'acabaram as cordas' : (hint ?? `${ropes} ${ropes === 1 ? 'corda' : 'cordas'}`));
    if (ropes <= 0) finish();
  }
  function finish() {
    if (ended) return; ended = true; phase = 'end'; cb.onPhase('end'); audio.stopMusic(); audio.muffle(false);
    // boi em andamento que ficou sem resolver conta como não laçado; os que nem apareceram ficam apagados
    for (let i = results.length; i < roster.length; i++) { const d = roster[i]; results.push({ id: d.id, name: d.name, tier: d.tier, reached: i === idx, caught: false, perfect: false, pts: 0 }); }
    const caught = results.filter((r) => r.caught).length;
    const tom = dayRoster(nextKey(dayKey));
    const res: LacoEnd = { lacos, perfects, bestStreak, level: Math.min(roster.length, idx + 1), ropesLost, seconds: runT, shot: lastShot ?? snap(), score, caught, total: roster.length, bulls: results.slice(), day: dayKey, tomorrowBoss: tom[tom.length - 1].name, complete: caught === roster.length, assisted: assistUsed };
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
      const latMid = latAt(B.ph + FLY * 0.5);
      const dxFly = (latMid - B.x) * (1 - Math.exp(-4 * FLY));
      const predicted = new THREE.Vector3(aimState.wx + dxFly, 0, aimState.wz - B.v * FLY);
      handW.setFromMatrixPosition(rider.hand.matrixWorld); rider.hand.updateWorldMatrix(true, false); handW.setFromMatrixPosition(rider.hand.matrixWorld);
      throwSt.on = true; throwSt.t0 = t; throwSt.from.copy(handW); throwSt.tgt.copy(predicted); throwSt.tgt.y = 0.4; throwSt.radius = rad(); throwSt.res = 'idle'; throwSt.done = false;
      throwSt.perfect = false; throwSt.assisted = assistOn(); if (throwSt.assisted) assistUsed = true;
      throws++; taught = true; audio.whip(); api.cancelAim();
    },
    tap() {
      if (phase === 'intro') { api.skip(); return; }
      if (!pull.on || ended || t - pull.last < 0.16) return; pull.last = t;
      const w = zoneHalf(); const dd = Math.abs(pull.pos - pull.zc); audio.tick();
      if (dd <= w) pullWin(1 - dd / w); else pullMiss(false);
    },
    skip() { if (phase === 'intro') { phase = 'run'; cb.onPhase('run'); audio.startMusic(); announce(); } },
  };

  // ---------- puxada: UM toque quando a barra passa na faixa verde ----------
  let pullSig = '';
  const zoneHalf = () => (cur.zone / 2) * (throwSt.assisted ? 1.2 : 1) * (opts.novice ? 1.25 : 1);
  function pullPick() { pull.zc = 0.3 + rng() * 0.4; pullSig = ''; }
  function pullStart() { pull.on = true; pull.t = 0; pull.tries = 0; pull.pos = 0.05; pull.dir = 1; pull.last = t; pullPick(); }
  function pullEnd() { pull.on = false; throwSt.on = false; pullSig = ''; cb.onPull({ on: false, v: 0, need: 1, danger: false }); audio.muffle(false); }
  function pullWin(q: number) {
    pullEnd();
    const lasso = throwSt.perfect, perfect = lasso && q >= 0.6 && !throwSt.assisted;
    const pts = Math.round(100 + (lasso ? 30 : 0) + 30 * q + 40 * catchF);
    score += pts; missRow = 0;
    const gain = (perfect ? 2 : 1) + (cur.tier === 5 ? 2 : 0);
    lacos += gain; if (perfect) perfects++; streak++; ropes = Math.min(ROPES + 1, ropes + 1); bestStreak = Math.max(bestStreak, streak);
    results.push({ id: cur.id, name: cur.name, tier: cur.tier, reached: true, caught: true, perfect, pts });
    B.state = 'fall'; B.fallT = 0; timeScale = 0.28; shake = 0.9; hitstop = 0.09; audio.whip(); audio.cheer(); if (perfect) audio.perfect();
    say(`+${pts}`, perfect || cur.tier === 5 ? 'perfect' : 'catch', perfect ? `LAÇO PERFEITO · ${cur.name}` : `${cur.name} laçado`);
    for (let k = 0; k < 60; k++) emit(B.x + (Math.random() - 0.5) * 1.5, 1 + Math.random(), -B.s, (Math.random() - 0.5) * 9, 3 + Math.random() * 6, (Math.random() - 0.5) * 9, CONF[k % 6], 1.6);
    shotDue = true;
  }
  function pullMiss(timeout: boolean) {
    pull.tries++; missRow++; shake = Math.max(shake, 0.5); audio.hit(false);
    if (pull.tries >= 2 || timeout) { pullEnd(); B.state = 'run'; B.mode = 'surge'; B.modeT = 1.2; loseRope('A CORDA ESTOUROU!', 'toque quando a barra passar na faixa verde'); }
    else { say('ESTICOU!', 'info', 'mais uma chance: toque na faixa verde'); pullPick(); }
  }

  // ---------- simulação ----------
  function step(dt: number) {
    t += dt; pt += dt;
    if (phase === 'intro') { if (pt > 4.6) api.skip(); return; }
    if (phase !== 'run') return;
    runT += dt;
    // a mira acompanha o boi a cada quadro: anel e "SOLTA!" verdes sempre refletem o que acontece AGORA, mesmo com o dedo parado
    if (aimState.on && !throwSt.on && !pull.on && B.state === 'run') api.aim(aimState.x, aimState.y);
    const end = segEnd();

    // boi do dia
    if (B.state === 'run' || B.state === 'tow') {
      B.modeT -= dt;
      if (B.modeT <= 0 && B.state === 'run') { const r = rng(); B.mode = r < cur.surge ? 'surge' : r < cur.surge + cur.brake ? 'brake' : 'cruise'; B.modeT = B.mode === 'cruise' ? 2 + rng() * 1.5 : 1.0; }
      const prog = clamp((B.s - spawnS) / Math.max(40, end - spawnS), 0, 1);
      const base = cur.base + cur.late * smooth((prog - 0.5) / 0.4);
      let vb = base + (B.mode === 'surge' ? 5 : B.mode === 'brake' ? -4 : Math.sin(t * 0.8) * 0.8);
      if (B.state === 'tow') vb = base * 0.6;
      B.v += (vb - B.v) * Math.min(1, dt * 3); B.s += B.v * dt; B.ph += dt;
      B.x += (latAt(B.ph) - B.x) * Math.min(1, dt * 4);
    } else if (B.state === 'fall') {
      B.fallT += dt; B.v += (6.5 - B.v) * Math.min(1, dt * 4); B.s += B.v * dt; B.x += (1.45 - B.x) * Math.min(1, dt * 5);
      if (B.fallT > 2.1) { nextBull(); if (ended) return; }
    }
    // passou do marco do trecho sem ser laçado: escapa
    if (B.state === 'run' && B.s > end && !pull.on && !(throwSt.on && throwSt.res === 'idle')) { escapeBull(); if (ended) return; }
    // vaqueiro persegue sozinho
    const gap = B.s - R.s;
    const vR = B.state === 'tow' ? B.v + 1.5 : B.state === 'fall' ? B.v + clamp((gap - 1.6) * 3, -6, 16) : B.v + clamp((gap - gapTarget()) * 0.7, -6, 9);
    R.v += (vR - R.v) * Math.min(1, dt * (B.state === 'fall' ? 7 : 2.2)); R.s += R.v * dt;
    R.x += ((B.state === 'run' ? B.x * 0.35 : B.state === 'fall' ? -1.9 : 0) - R.x) * Math.min(1, dt * (B.state === 'fall' ? 4 : 2));

    // laço em voo
    if (throwSt.on) {
      const k = (t - throwSt.t0) / FLY;
      if (!throwSt.done && k >= 1) {
        throwSt.done = true;
        bullNeck(neckW); const d = Math.hypot(neckW.x - throwSt.tgt.x, neckW.z - throwSt.tgt.z);
        if (B.state === 'run' && d <= throwSt.radius * 1.25) { // folga: a mira verde (0,95) acerta mesmo com erro de previsão do movimento do boi
          throwSt.res = 'catch'; B.state = 'tow'; rider.jump?.(); pullStart(); audio.hit(false); audio.muffle(true); hitstop = 0.08;
          throwSt.perfect = d <= throwSt.radius * 0.4; catchF = clamp((end - B.s) / Math.max(40, end - spawnS), 0, 1);
          cb.onBanner(throwSt.perfect ? 'LAÇO PERFEITO!' : 'LAÇOU!', throwSt.perfect ? 'perfect' : 'catch', 'agora PUXA: toque na faixa verde');
          for (let i = 0; i < 18; i++) emit(neckW.x, neckW.y, neckW.z, (Math.random() - 0.5) * 6, 1 + Math.random() * 4, (Math.random() - 0.5) * 6, CONF[i % 6], 0.9);
        } else {
          throwSt.res = 'miss'; throwSt.retract = t; missRow++;
          // quase-acerto honesto: diz onde o laço caiu em relação ao boi
          const dz = throwSt.tgt.z - neckW.z, dxx = throwSt.tgt.x - neckW.x;
          const hint = Math.abs(dz) >= Math.abs(dxx) ? (dz > 0 ? 'soltou cedo: o boi estava mais à frente' : 'soltou tarde: o boi já tinha passado') : (dxx > 0 ? 'foi pra direita do boi' : 'foi pra esquerda do boi');
          missRing.position.set(throwSt.tgt.x, 0.09, throwSt.tgt.z); missRing.scale.setScalar(throwSt.radius); missRing.visible = true; missT = 1.2;
          loseRope(d <= throwSt.radius * 1.9 ? 'QUASE!' : 'ERROU!', hint);
          for (let i = 0; i < 8; i++) emit(throwSt.tgt.x, 0.2, throwSt.tgt.z, (Math.random() - 0.5) * 3, 1, (Math.random() - 0.5) * 3, 0xe6cfa6, 0.6);
        }
      }
      if (throwSt.res === 'miss' && t - throwSt.retract > 0.5) throwSt.on = false;
    }
    if (missT > 0) { missT -= dt; if (missT <= 0) missRing.visible = false; }
    // puxada
    if (pull.on) {
      pull.t += dt;
      pull.pos += pull.dir * (2 / cur.period) * dt;
      if (pull.pos >= 1) { pull.pos = 1; pull.dir = -1; } else if (pull.pos <= 0) { pull.pos = 0; pull.dir = 1; }
      const w = zoneHalf(); const sig = `${pull.tries}:${pull.zc.toFixed(3)}`;
      if (sig !== pullSig) { pullSig = sig; cb.onPull({ on: true, v: 0, need: 1, danger: false, timing: { pos: pull.pos, a: pull.zc - w, b: pull.zc + w, tries: pull.tries } }); }
      cb.onMarker?.(pull.pos);
      if (pull.t > 6) pullMiss(true);
    }
    // poeira do galope
    if (Math.floor(t * 16) !== Math.floor((t - dt) * 16)) { emit(R.x + (Math.random() - 0.5) * 0.6, 0.1, -R.s + 1.0, (Math.random() - 0.5), 0.5, 1 + Math.random(), 0xd9c3a0, 0.45); if (B.state !== 'fall') emit(B.x + (Math.random() - 0.5) * 0.6, 0.1, -B.s + 1.2, (Math.random() - 0.5), 0.5, 1, 0xd9c3a0, 0.45); }

    if (opts.bot) bot();
  }

  function bot() {
    if (pull.on) { if (Math.abs(pull.pos - pull.zc) < zoneHalf() * 0.5) api.tap(); return; }
    if (throwSt.on || B.state !== 'run' || phase !== 'run' || runT < 1.5) return;
    if (Math.random() < 0.9) { bullNeck(neckW); projV.copy(neckW).project(camera); api.aim((projV.x * 0.5 + 0.5) + (Math.random() - 0.5) * 0.02, (-projV.y * 0.5 + 0.5)); if (aimState.hit || Math.random() < 0.15) api.release(); }
  }

  // ---------- quadro ----------
  let last = 0, raf = 0, frames = 0, jan = 0, nq = 0;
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
    if (!last) last = now; const bruto = now - last; const real = Math.min(0.05, (now - last) / 1000); last = now;
    frames++;
    jan += bruto; if (++nq >= 8 && jan > 1400) { const med = jan / nq; nq = 0; jan = 0; if (med > 31 && dpr > 0.6) { dpr = Math.max(0.6, med > 90 ? Math.min(dpr - 0.35, 0.7) : dpr - 0.2); renderer.setPixelRatio(dpr); renderer.setSize(w, h); if (med > 90) renderer.shadowMap.enabled = false; } }
    const target = B.state === 'fall' && B.fallT < 0.3 ? 0.35 : 1;
    timeScale += (target - timeScale) * Math.min(1, real * 7);
    const dt = hitstop > 0 ? 0 : real * timeScale; hitstop = Math.max(0, hitstop - real);
    if (!frozen) { if (!ended) step(dt); else { t += dt; R.v = Math.max(0, R.v - dt * 14); R.s += R.v * dt; B.s += Math.max(0, B.v) * dt * 0.5; } world.update(t, dt, -R.s); }

    // atores
    rider.group.position.set(R.x, 0, -R.s);
    const wind = throwSt.on && throwSt.res === 'idle' ? 0.13 + 0.36 * smooth((t - throwSt.t0) / FLY * 1.6) : aimState.on ? 0.85 : pull.on ? 0.1 : 0;
    rider.update(t, phase === 'run' || ended ? R.v : 0, wind, pull.on ? 0.55 + 0.1 * Math.sin(t * 9) : 0);
    bull.group.position.set(B.x, 0, -B.s); bull.group.visible = B.state !== 'gone';
    bull.group.rotation.y = pull.on ? Math.sin(t * 14) * 0.12 : 0;
    bull.update(t, phase === 'run' || ended ? B.v : 0, 0);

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
    } else if (pull.on || B.state === 'fall' || (throwSt.on && throwSt.res === 'catch')) {
      const tension = pull.on ? 0.72 + 0.2 * Math.sin(t * 11) : 1; const sag = (1 - tension) * 1.1;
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
      // corte seco pra frente: boi laçado e vaqueiro lado a lado, com o sol nas costas. É também a foto do cartão.
      cine = B.state === 'fall' && B.fallT > 0.42 ? 1 : 0;
      if (cine) { const k = smooth((B.fallT - 0.42) / 1.6); camPos.set(1.3 - k * 1.3, 2.0 + k * 0.5, -B.s - 12.4 + k * 0.8); camLook.set(-0.1, 1.7, -B.s + 2); }
    }
    camPos.x += (Math.random() - 0.5) * shake * 0.4; camPos.y += (Math.random() - 0.5) * shake * 0.3;
    camera.position.copy(camPos); camera.lookAt(camLook);
    camera.fov = phase === 'intro' ? 50 : 58 + clamp((R.v - 16) * 0.25, 0, 5) - (pull.on ? 2 : 0) - cine * 6; camera.updateProjectionMatrix();
    if (freeCam) { camera.position.copy(freeCam.p); camera.lookAt(freeCam.l); camera.fov = freeCam.fov; camera.updateProjectionMatrix(); }
    renderer.render(scene, camera);
    if (shotDue && cine && B.fallT > 1.25) { shotDue = false; lastShot = snap(); }

    hudT += real;
    if (hudT > 0.08) {
      hudT = 0; projV.set(B.x, 2.9, -B.s).project(camera);
      cb.onHud({ lacos, ropes, streak, level, perfects, guide: guideOn(), near: aimState.hit, taught, golden, bullIdx: idx, bullTotal: roster.length, bullName: cur.name, bullTier: cur.tier, segLeft: clamp((segEnd() - B.s) / Math.max(40, segEnd() - spawnS), 0, 1), score, assist: assistOn(), bx: (projV.x * 0.5 + 0.5) * 100, by: (-projV.y * 0.5 + 0.5) * 100, bvis: B.state === 'run' && projV.z < 1 && phase === 'run' });
    }
    if (phase === 'run' && !ended && frames % 12 === 0 && R.v > 8) audio.hoof();
  }
  const ro = new ResizeObserver(() => { const s = size(); w = s.w; h = s.h; renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); }); ro.observe(container);
  raf = requestAnimationFrame(frame);
  if (opts.skipIntro) { audio.startMusic(); announce(); }

  return {
    ...api,
    dispose() {
      cancelAnimationFrame(raf); ro.disconnect(); audio.stopMusic(); audio.muffle(false);
      scene.traverse((o: THREE.Object3D) => { const m = o as THREE.Mesh; if (m.geometry) m.geometry.dispose(); const mat = m.material as THREE.Material | THREE.Material[] | undefined; (Array.isArray(mat) ? mat : mat ? [mat] : []).forEach((x) => { (x as THREE.MeshBasicMaterial).map?.dispose(); x.dispose(); }); });
      renderer.dispose(); renderer.domElement.remove();
    },
    debug: {
      freeze(f) { frozen = f; }, cam(p, l, fov = 54) { freeCam = { p: new THREE.Vector3(...p), l: new THREE.Vector3(...l), fov }; }, clearCam() { freeCam = null; },
      state: () => ({ R: { ...R }, B: { ...B }, lacos, ropes, level, phase, pull: { ...pull }, idx, score, results, throws, cam: camera.position.toArray(), look: camLook.toArray(), thr: { on: throwSt.on, res: throwSt.res, tgt: throwSt.tgt.toArray(), from: throwSt.from.toArray() } }),
      info: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles }),
      teleport(s) { R.s = s; B.s = s + 14; }, setTime() { /* sem relógio: o trecho é o relógio */ },
    },
  };
  void MORRO;
}
