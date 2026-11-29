import * as THREE from 'three';
import { _internals } from '../src/v2/laco/models';
// ---------- vaqueiro no cavalo ----------
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _pq = new THREE.Quaternion();
const SEAT_Z = Number((globalThis as { __seatZ?: number }).__seatZ ?? 0.5), SEAT_Y = Number((globalThis as { __seatY?: number }).__seatY ?? 0.02);
export function makeRider() {
  const { cache, prep, fit, clip, aimBone } = _internals();
  const H = prep(cache.horse, 'horse');
  const C = prep(cache.cowboy, 'cowboy');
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
  const hatMats: THREE.Material[] = []; C.root.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; (Array.isArray(m.material) ? m.material : [m.material]).forEach((mt) => { if (mt.name.startsWith('Hat')) hatMats.push(mt); }); });
  const ropeMat = new THREE.MeshStandardMaterial({ color: 0xe0c78e, roughness: 0.9 });
  const coil = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.025, 6, 16), ropeMat); coil.rotation.y = Math.PI / 2;
  (b['FistL'] ?? b['LowerArmL'])?.add(coil);
  const seatW = new THREE.Vector3(), neckW = new THREE.Vector3(), up = V(0, 1, 0);
  const outSide: Record<string, number> = {};
  const sideOf = (key: string, bone: THREE.Object3D, fallback: number, right: THREE.Vector3) => { if (outSide[key] === undefined) { bone.getWorldPosition(_a); outSide[key] = Math.sign(_a.clone().sub(g.getWorldPosition(_b)).dot(right)) || fallback; } return outSide[key]; };
  let last = -1, legsDone = false;
  return {
    group: g, hand, horn, head: b.Head as THREE.Object3D, setHat(v: boolean) { hatMats.forEach((m) => (m.visible = v)); },
    update(t, v, wind, lean) {
      const dt = last < 0 ? 0 : Math.min(0.1, Math.max(0, t - last)); last = t;
      hm.setTime(t * v);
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
