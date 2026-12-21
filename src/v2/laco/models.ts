// Boi, cavalo e vaqueiro de verdade: modelos animados CC0 do Quaternius (Ultimate Animated Animals + Ultimate Animated Character).
// Carregam uma vez (≈1 MB, comprimidos com meshopt). Se falhar, o jogo usa os bonecos simples de actors.ts.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { clone as skClone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { Bull, Rider } from './actors';
import type { Coat } from './coats';

type GL = { scene: THREE.Group; animations: THREE.AnimationClip[] };
let cache: { bull: GL; horse: GL; cowboy: GL } | null = null;
let loading: Promise<boolean> | null = null;
export const modelsReady = () => !!cache;

export function loadModels(): Promise<boolean> {
  if (cache) return Promise.resolve(true);
  if (loading) return loading;
  const base = `${import.meta.env.BASE_URL}assets/`;
  const l = new GLTFLoader(); l.setMeshoptDecoder(MeshoptDecoder);
  // Os modelos já vão comprimidos (meshopt); o gzip por cima derruba ~1,2 MB pra ~0,4 MB, o que importa em 3G.
  // Se o aparelho não souber descomprimir, ou o .gz não existir, cai no .glb normal.
  const getGlb = async (f: string): Promise<GL> => {
    try {
      const r = await fetch(base + f + '.gz');
      if (r.ok) {
        const raw = new Uint8Array(await r.arrayBuffer());
        if (raw[0] === 0x1f && raw[1] === 0x8b && typeof DecompressionStream !== 'undefined') {
          const buf = await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
          return await l.parseAsync(buf, base);
        }
        if (raw[0] === 0x67 && raw[1] === 0x6c && raw[2] === 0x54 && raw[3] === 0x46) return await l.parseAsync(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer, base); // o servidor já descomprimiu
      }
    } catch { /* cai no arquivo normal */ }
    return l.loadAsync(base + f);
  };
  loading = Promise.all(['m-bull-v1.glb', 'm-horse-v1.glb', 'm-cowboy-v1.glb'].map(getGlb))
    .then(([bull, horse, cowboy]) => { cache = { bull, horse, cowboy }; return true; })
    .catch(() => { loading = null; return false; });
  return loading;
}

const COLORS: Record<string, Record<string, number>> = {
  // boi nelore: branco-gelo, cabeça/pescoço mais cinza, chifre marfim
  bull: { Main: 0xe9e4d8, Main_Light: 0xb5aea3, Hooves: 0x2b2622, Muzzle: 0x3b3430, Horns: 0xe6dbc0, Eye_Black: 0x111111, Eye_White: 0xf5f5f5 },
  // cavalo alazão com crina escura
  horse: { Main: 0xa4582c, Main_Dark: 0x6e3a1c, Main_Light: 0xf1e4d2, Hair: 0x2a1a10, Hooves: 0x2b2622, Muzzle: 0x4a2d1c },
  // vaqueiro: colete escuro, camisa cinza, lenço vermelho, calça jeans, chapéu de couro
  cowboy: { Skin: 0xe2a878, Jacket: 0x2d3340, Top: 0xc5c8cc, Scarf: 0xd0362e, Pants: 0x2f4d7c, HatBrown: 0x7a4f2a, HatLightBrown: 0xa77a48, Hair: 0x2a1a10 },
};

function prep(src: GL, kind: keyof typeof COLORS) {
  const root = skClone(src.scene) as THREE.Group;
  const pal = COLORS[kind];
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    m.frustumCulled = false; m.castShadow = true; m.receiveShadow = true;
    const mats = (Array.isArray(m.material) ? m.material : [m.material]).map((mt) => {
      const s = mt as THREE.MeshStandardMaterial; const c = s.clone();
      const hex = pal[s.name]; if (hex !== undefined) c.color.setHex(hex);
      c.metalness = 0; c.roughness = 0.78; c.side = THREE.FrontSide; return c;
    });
    m.material = Array.isArray(m.material) ? mats : mats[0];
  });
  const bones: Record<string, THREE.Bone> = {};
  root.traverse((o) => { if ((o as THREE.Bone).isBone) bones[o.name.replace(/[.\s]/g, '')] = o as THREE.Bone; });
  return { root, bones, clips: src.animations };
}

/** Escala pelo comprimento, pé no chão, cabeça apontando para -Z (pra onde a corrida vai). */
function fit(inner: THREE.Group, model: THREE.Object3D, head: THREE.Object3D, length: number, axis: 'z' | 'y') {
  inner.add(model); inner.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model, true); const sz = box.getSize(new THREE.Vector3());
  const k = length / (axis === 'z' ? sz.z : sz.y); model.scale.multiplyScalar(k);
  inner.updateMatrixWorld(true);
  const hp = head.getWorldPosition(new THREE.Vector3()); const c = new THREE.Box3().setFromObject(model, true).getCenter(new THREE.Vector3());
  if (axis === 'z' && hp.z > c.z) model.rotation.y += Math.PI;
  if (axis === 'y') { /* gente: olhar para -Z */ const f = new THREE.Vector3(0, 0, 1).applyQuaternion(model.quaternion); if (f.z > 0) model.rotation.y += Math.PI; }
  inner.updateMatrixWorld(true);
  const b2 = new THREE.Box3().setFromObject(model, true); const ctr = b2.getCenter(new THREE.Vector3());
  model.position.x -= ctr.x; model.position.z -= ctr.z; model.position.y -= b2.min.y;
  inner.updateMatrixWorld(true);
}

function clip(clips: THREE.AnimationClip[], name: string) { return clips.find((c) => c.name === name) ?? null; }

// ---------- boi ----------
/** Pinta a pelagem (corpo, focinho claro, chifre) e, se for malhado, desenha as manchas direto no shader: sem textura pra baixar. */
function paint(root: THREE.Object3D, c: Coat) {
  root.traverse((o) => {
    const m = o as THREE.Mesh; if (!m.isMesh) return;
    m.geometry.computeBoundingBox(); const bb = m.geometry.boundingBox!; const lo = bb.min.clone(), sz = bb.getSize(new THREE.Vector3()); const big = Math.max(sz.x, sz.y, sz.z);
    (Array.isArray(m.material) ? m.material : [m.material]).forEach((mt) => {
      const s = mt as THREE.MeshStandardMaterial;
      if (s.name === 'Main') s.color.setHex(c.body); else if (s.name === 'Main_Light') s.color.setHex(c.light); else if (s.name === 'Horns' && c.horn) s.color.setHex(c.horn);
      if (c.gold && (s.name === 'Main' || s.name === 'Horns')) { s.metalness = 0.55; s.roughness = 0.32; s.emissive.setHex(0x3a2200); }
      if (s.name !== 'Main' || c.spot === undefined) return;
      const spot = new THREE.Color(c.spot);
      s.onBeforeCompile = (sh) => {
        sh.uniforms.uLo = { value: lo }; sh.uniforms.uBig = { value: big }; sh.uniforms.uSpot = { value: spot }; sh.uniforms.uF = { value: c.freq ?? 6 }; sh.uniforms.uC = { value: c.cover ?? 0.5 };
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform vec3 uLo; uniform float uBig; varying vec3 vCoat;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvCoat = (position - uLo) / uBig;');
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
uniform vec3 uSpot; uniform float uF; uniform float uC; varying vec3 vCoat;
float cH(vec3 p){ return fract(sin(dot(p, vec3(127.1,311.7,74.7))) * 43758.5453); }
float cN(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(cH(i),cH(i+vec3(1,0,0)),f.x),mix(cH(i+vec3(0,1,0)),cH(i+vec3(1,1,0)),f.x),f.y),mix(mix(cH(i+vec3(0,0,1)),cH(i+vec3(1,0,1)),f.x),mix(cH(i+vec3(0,1,1)),cH(i+vec3(1,1,1)),f.x),f.y),f.z); }`)
          .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, uSpot, smoothstep(1.-uC-.02, 1.-uC+.02, cN(vCoat * uF)));');
      };
      s.customProgramCacheKey = () => 'boi-malhado';
    });
  });
}

export function modelBull(coat?: Coat): Bull {
  const { root, bones, clips } = prep(cache!.bull, 'bull');
  if (coat) paint(root, coat);
  const g = new THREE.Group(); const inner = new THREE.Group(); g.add(inner);
  fit(inner, root, bones.Head, 3.9 * (coat?.size ?? 1), 'z');
  const mixer = new THREE.AnimationMixer(root);
  const gal = mixer.clipAction(clip(clips, 'Gallop')!); gal.play();
  const jumpC = clip(clips, 'Gallop_Jump'); const jump = jumpC ? mixer.clipAction(jumpC) : null;
  if (jump) { jump.setLoop(THREE.LoopOnce, 1); jump.clampWhenFinished = false; }
  const deathC = clip(clips, 'Death'); const death = deathC ? mixer.clipAction(deathC) : null;
  if (death) { death.setLoop(THREE.LoopOnce, 1); death.clampWhenFinished = true; }
  const neck = new THREE.Object3D(); (bones.Neck3 ?? bones.Head).add(neck);
  let last = -1, dead = false, nextJump = 4 + Math.random() * 4, jumping = 0;
  mixer.addEventListener('finished', (e) => { if (e.action === jump) { jumping = 0; gal.reset().fadeIn(0.15).play(); } });
  return {
    group: g, neck,
    update(t, v, fall) {
      const dt = last < 0 ? 0 : Math.min(0.1, Math.max(0, t - last)); last = t;
      if (fall > 0 && !dead) { dead = true; gal.fadeOut(0.15); jump?.stop(); if (death) death.reset().fadeIn(0.12).play(); }
      if (!dead) {
        gal.timeScale = v <= 0.1 ? 0 : THREE.MathUtils.clamp(v / 13, 0.7, 2.1);
        if (v > 5 && jump && !jumping) { nextJump -= dt; if (nextJump <= 0) { jumping = 1; nextJump = 5 + Math.random() * 6; gal.fadeOut(0.12); jump.reset().setEffectiveTimeScale(1.25).fadeIn(0.12).play(); } }
      }
      mixer.update(dt);
    },
  };
}

// ---------- vaqueiro no cavalo ----------
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _pq = new THREE.Quaternion();
/** Gira o osso para que ele aponte (do osso até o filho) na direção pedida, em coordenadas do mundo. */
function aimBone(bone: THREE.Object3D, child: THREE.Object3D, dirWorld: THREE.Vector3, w = 1) {
  bone.updateWorldMatrix(true, false); child.updateWorldMatrix(false, false);
  bone.getWorldPosition(_a); child.getWorldPosition(_b);
  const cur = _b.sub(_a).normalize(); const want = dirWorld.clone().normalize();
  _q.setFromUnitVectors(cur, want);
  if (w < 1) _q.slerp(_q2.identity(), 1 - w);
  bone.getWorldQuaternion(_q2); _q2.premultiply(_q);
  (bone.parent as THREE.Object3D).getWorldQuaternion(_pq);
  bone.quaternion.copy(_pq.invert().multiply(_q2));
  bone.updateWorldMatrix(false, true);
}

const SEAT_Z = Number((globalThis as { __seatZ?: number }).__seatZ ?? 0.5), SEAT_Y = Number((globalThis as { __seatY?: number }).__seatY ?? 0.02);
export function modelRider(): Rider {
  const H = prep(cache!.horse, 'horse');
  const C = prep(cache!.cowboy, 'cowboy');
  const g = new THREE.Group(); const inner = new THREE.Group(); g.add(inner);
  fit(inner, H.root, H.bones.Head, 3.2, 'z');
  const hm = new THREE.AnimationMixer(H.root);
  const gal = hm.clipAction(clip(H.clips, 'Gallop')!); gal.play();
  const jC = clip(H.clips, 'Gallop_Jump'); const jump = jC ? hm.clipAction(jC) : null;
  if (jump) jump.setLoop(THREE.LoopOnce, 1);
  let jumping = false;
  hm.addEventListener('finished', (e) => { if (e.action === jump) { jumping = false; gal.reset().fadeIn(0.15).play(); } });

  // vaqueiro: sentado (último quadro de SitDown), 1,75 m de altura de pé
  const cw = new THREE.Group(); inner.add(cw);
  fit(cw, C.root, C.bones.Head, 1.75, 'y');
  const cm = new THREE.AnimationMixer(C.root);
  const sitC = clip(C.clips, 'SitDown');
  if (sitC) { const a = cm.clipAction(sitC); a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; a.play(); cm.update(sitC.duration + 0.01); }
  const b = C.bones;
  const hand = new THREE.Object3D(); (b['FistR'] ?? b['LowerArmR']).add(hand);
  const horn = new THREE.Object3D(); inner.add(horn);
  const back = H.bones.Back ?? H.bones.Torso; const neckB = H.bones.Neck1 ?? H.bones.Torso3;
  const ropeMat = new THREE.MeshStandardMaterial({ color: 0xe0c78e, roughness: 0.9 });
  const coil = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.025, 6, 16), ropeMat); coil.rotation.y = Math.PI / 2;
  (b['FistL'] ?? b['LowerArmL'])?.add(coil);
  const seatW = new THREE.Vector3(), neckW = new THREE.Vector3(), up = V(0, 1, 0);
  const outSide: Record<string, number> = {};
  const sideOf = (key: string, bone: THREE.Object3D, fallback: number, right: THREE.Vector3) => { if (outSide[key] === undefined) { bone.getWorldPosition(_a); outSide[key] = Math.sign(_a.clone().sub(g.getWorldPosition(_b)).dot(right)) || fallback; } return outSide[key]; };
  let last = -1, legsDone = false;
  return {
    group: g, hand, horn,
    update(t, v, wind, lean) {
      const dt = last < 0 ? 0 : Math.min(0.1, Math.max(0, t - last)); last = t;
      gal.timeScale = v <= 0.1 ? 0 : THREE.MathUtils.clamp(v / 13, 0.7, 2.1);
      hm.update(dt);
      // senta na sela: acompanha o lombo do cavalo (sobe e desce no galope)
      inner.updateMatrixWorld(true);
      back.getWorldPosition(seatW); neckB.getWorldPosition(neckW);
      inner.worldToLocal(seatW); inner.worldToLocal(neckW);
      const ahead = THREE.MathUtils.lerp(seatW.z, neckW.z, SEAT_Z);
      cw.position.set(0, THREE.MathUtils.lerp(seatW.y, neckW.y, SEAT_Z) + SEAT_Y, ahead);
      cw.rotation.x = -0.1 * lean;
      horn.position.set(0, seatW.y + 0.25, ahead - 0.45);
      g.updateMatrixWorld(true);
      // corpo: inclina pra frente correndo, pra trás puxando o boi
      const fwd = V(0, 0, -1).applyQuaternion(g.getWorldQuaternion(_q));
      const right = V(1, 0, 0).applyQuaternion(_q);
      if (b.Abdomen && b.Torso) aimBone(b.Abdomen, b.Torso, up.clone().addScaledVector(fwd, 0.22 - lean * 0.55));
      if (b.Torso && b.Neck) aimBone(b.Torso, b.Neck, up.clone().addScaledVector(fwd, 0.15 - lean * 0.5));
      // pernas abertas, uma de cada lado do cavalo
      // as pernas são montadas UMA vez, presas ao corpo (antes eram refeitas todo quadro em direção fixa do mundo, e balançavam)
      if (!legsDone) for (const s of [-1, 1]) {
        const side = s < 0 ? 'L' : 'R';
        const ul = b[`UpperLeg${side}`], ll = b[`LowerLeg${side}`], ft = b[`Foot${side}`];
        // o lado do osso é do personagem; decide pelo mundo pra abrir sempre pra fora
        if (ul && ll) { const out = sideOf('leg' + side, ul, s, right); aimBone(ul, ll, V(0, -1, 0).addScaledVector(right, out * 0.34).addScaledVector(fwd, 0.62), 1); if (ft) aimBone(ll, ft, V(0, -1, 0).addScaledVector(right, out * 0.22).addScaledVector(fwd, -0.12), 1); if (ft) { const toe = (b[`Toes${side}`] ?? b[`Toe${side}`]); if (toe) aimBone(ft, toe, V(0, -0.25, 0).addScaledVector(fwd, 1), 1); } }
      }
      legsDone = true;
      // braço esquerdo segura a rédea / rolo de corda
      const ual = b['UpperArmL'], lal = b['LowerArmL'], fl = b['FistL'];
      if (ual && lal) { const out = sideOf('armL', ual, -1, right); aimBone(ual, lal, V(0, -0.8, 0).addScaledVector(fwd, 0.5).addScaledVector(right, out * 0.25)); if (fl) aimBone(lal, fl, fwd.clone().addScaledVector(up, -0.15)); }
      // braço direito: parado → rédea; mirando → gira o laço por cima da cabeça; jogando → estica pro boi
      const uar = b['UpperArmR'], lar = b['LowerArmR'], fr = b['FistR'];
      if (uar && lar && fr) {
        const out = sideOf('armR', uar, 1, right);
        if (wind > 0.5) {
          const sp = t * 15;
          aimBone(uar, lar, V(0, 1, 0).addScaledVector(right, out * 0.45).addScaledVector(fwd, -0.1));
          aimBone(lar, fr, V(Math.cos(sp) * 0.75, 1, Math.sin(sp) * 0.75));
        } else if (wind > 0.12) {
          const k = (wind - 0.12) / 0.38;
          aimBone(uar, lar, V(0, 0.4 - k * 0.3, 0).addScaledVector(fwd, 0.6 + k * 0.6).addScaledVector(right, out * 0.2));
          aimBone(lar, fr, fwd.clone().addScaledVector(up, 0.25 - k * 0.2));
        } else {
          aimBone(uar, lar, V(0, -0.8, 0).addScaledVector(fwd, 0.5).addScaledVector(right, out * 0.25));
          aimBone(lar, fr, fwd.clone().addScaledVector(up, -0.1));
        }
      }
      coil.visible = wind < 0.12;
    },
    jump() { if (!jump || jumping) return; jumping = true; gal.fadeOut(0.1); jump.reset().setEffectiveTimeScale(1.3).fadeIn(0.1).play(); },
  };
}

/** uso interno (vídeo): acesso às peças carregadas */
export const _internals = () => ({ cache: cache!, prep, fit, clip, aimBone });
