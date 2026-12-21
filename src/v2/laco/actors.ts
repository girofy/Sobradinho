// Boi nelore e vaqueiro a cavalo com galope legível: pernas de duas partes (quadril + joelho), corpo que balança, cauda e cabeça mexendo.
import * as THREE from 'three';
import { modelBull, modelRider, modelsReady } from './models';
import type { Coat } from './coats';

const lam = (c: number) => new THREE.MeshLambertMaterial({ color: c });
function ell(rx: number, ry: number, rz: number, mat: THREE.Material, x = 0, y = 0, z = 0, seg = 14): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, seg, Math.max(8, seg - 4)), mat); m.scale.set(rx, ry, rz); m.position.set(x, y, z); return m;
}
interface Leg { hip: THREE.Group; knee: THREE.Group; off: number }
function leg(x: number, y: number, z: number, u: number, l: number, r: number, mat: THREE.Material, hoof: THREE.Material, off: number, lowMat: THREE.Material = mat): Leg {
  const hip = new THREE.Group(); hip.position.set(x, y, z);
  const up = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.25, r, u, 8), mat); up.position.y = -u / 2; hip.add(up);
  const knee = new THREE.Group(); knee.position.y = -u; hip.add(knee);
  const low = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.75, l, 8), lowMat); low.position.y = -l / 2; knee.add(low);
  const kn = new THREE.Mesh(new THREE.SphereGeometry(r * 1.05, 8, 6), lowMat); kn.position.y = 0; knee.add(kn);
  const h = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.95, r * 1.15, 0.13, 8), hoof); h.position.y = -l; knee.add(h);
  return { hip, knee, off };
}
function gallop(legs: Leg[], ph: number, amp: number) {
  legs.forEach((lg) => { const a = Math.sin(ph + lg.off); lg.hip.rotation.x = a * amp; lg.knee.rotation.x = Math.max(0, -Math.sin(ph + lg.off + 0.9)) * amp * 1.35; });
}

export interface Bull { group: THREE.Group; neck: THREE.Object3D; update(t: number, v: number, fall: number): void }
export const hoofStrike = (t: number, v: number) => Math.sin(t * Math.max(5, v * 0.55)) > 0.96;
export function createBull(coat?: Coat): Bull {
  if (modelsReady()) { try { return modelBull(coat); } catch { /* cai no simples */ } }
  return procBull();
}
function procBull(): Bull {
  const g = new THREE.Group(); const pv = new THREE.Group(); g.add(pv);
  const body = lam(0xf0e9d8), dark = lam(0x77716a), hide = lam(0xb9b0a0), hoof = lam(0x28221d), muzzle = lam(0x5a4e45), horn = lam(0xf4ecd8), eye = lam(0x15100c);
  pv.add(ell(0.66, 0.66, 1.45, body, 0, 1.28, 0.1));
  pv.add(ell(0.7, 0.68, 0.62, body, 0, 1.3, 0.85));                      // garupa
  [-1, 1].forEach((sx) => pv.add(ell(0.2, 0.3, 0.38, body, sx * 0.46, 1.1, 0.8, 8)));
  pv.add(ell(0.4, 0.42, 0.5, dark, 0, 1.9, -0.5));                   // cupim
  pv.add(ell(0.62, 0.62, 0.78, dark, 0, 1.36, -1.0));                    // peito e pescoço
  pv.add(ell(0.36, 0.3, 0.26, hide, 0, 0.9, -0.95, 8));                  // barbela
  const head = new THREE.Group(); head.position.set(0, 1.34, -1.7); head.rotation.x = 0.4; pv.add(head);
  head.add(ell(0.29, 0.34, 0.55, dark, 0, 0, -0.1));
  head.add(ell(0.21, 0.2, 0.28, muzzle, 0, -0.14, -0.58, 10));
  [-1, 1].forEach((s) => {
    head.add(ell(0.34, 0.07, 0.17, hide, s * 0.48, 0.2, 0.06, 8));
    head.add(ell(0.05, 0.05, 0.03, eye, s * 0.22, 0.1, -0.3, 6));
    const c = new THREE.CatmullRomCurve3([new THREE.Vector3(s * 0.2, 0.3, 0), new THREE.Vector3(s * 0.5, 0.45, -0.02), new THREE.Vector3(s * 0.68, 0.74, -0.06), new THREE.Vector3(s * 0.6, 1.0, -0.14)]);
    head.add(new THREE.Mesh(new THREE.TubeGeometry(c, 10, 0.075, 8), horn));
  });
  const legs: Leg[] = [[-0.3, -0.85, 0.0], [0.3, -0.85, 0.7], [-0.32, 0.9, Math.PI + 0.3], [0.32, 0.9, Math.PI + 1.0]].map(([x, z, o]) => { const l = leg(x, 1.0, z, 0.55, 0.55, 0.12, body, hoof, o, dark); pv.add(l.hip); return l; });
  const tail = new THREE.Group(); tail.position.set(0, 1.5, 1.45); pv.add(tail);
  const tc = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.03, 1.1, 6), body); tc.position.y = -0.55; tail.add(tc); tail.add(ell(0.11, 0.22, 0.11, hoof, 0, -1.15, 0, 6));
  const neck = new THREE.Object3D(); neck.position.set(0, 1.5, -1.45); pv.add(neck);
  return {
    group: g, neck,
    update(t, v, fall) {
      if (fall <= 0) {
        const ph = t * Math.max(5, v * 0.55);
        gallop(legs, ph, 0.85);
        pv.position.y = Math.abs(Math.sin(ph)) * 0.16; pv.rotation.x = Math.sin(ph * 2 + 0.6) * 0.06; pv.rotation.z = 0;
        head.rotation.x = 0.4 + Math.sin(ph * 2) * 0.12; tail.rotation.x = 0.5 + Math.sin(ph * 1.3) * 0.55; tail.rotation.z = Math.sin(ph * 0.9) * 0.35;
      } else {
        const e = Math.min(1, fall), ease = 1 - Math.pow(1 - e, 3);
        pv.rotation.z = -1.5 * ease; pv.position.y = 0.45 * ease + Math.sin(e * Math.PI) * 0.7;
        legs.forEach((l, i) => { l.hip.rotation.x = (i % 2 ? 1 : -1) * (0.9 - 0.6 * ease) * Math.sin(t * 10); l.knee.rotation.x = 0.4 * (1 - ease); });
        tail.rotation.x = 1.2;
      }
    },
  };
}

export interface Rider { group: THREE.Group; hand: THREE.Object3D; horn: THREE.Object3D; update(t: number, v: number, wind: number, lean: number): void; jump?(): void }
export function createRider(): Rider {
  if (modelsReady()) { try { return modelRider(); } catch (e) { console.error('rider model', e); } }
  return procRider();
}
function procRider(): Rider {
  const g = new THREE.Group(); const pv = new THREE.Group(); g.add(pv);
  const coat = lam(0xa4572a), mane = lam(0x241710), hoof = lam(0x1b1511), leather = lam(0xb57a39), skin = lam(0xc98d5b), hat = lam(0x8a5a2b), trim = lam(0xe8d9b8), jeans = lam(0x2d4a7a), red = lam(0xd23a32), vest = lam(0x2a3140), shirt = lam(0xb9bcc2), beard = lam(0x2a1a10), rope = lam(0xe0c78e), boot = lam(0x4a2f18);
  pv.add(ell(0.5, 0.56, 1.3, coat, 0, 1.3, 0.1));
  pv.add(ell(0.5, 0.52, 0.5, coat, 0, 1.4, 0.95));
  pv.add(ell(0.46, 0.5, 0.6, coat, 0, 1.4, -0.95));
  const neck = new THREE.Group(); neck.position.set(0, 1.55, -1.15); neck.rotation.x = -0.8; pv.add(neck);
  const nc = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.31, 1.05, 8), coat); nc.position.y = 0.52; neck.add(nc);
  const mn = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.95, 0.2), mane); mn.position.set(0, 0.5, 0.2); neck.add(mn);
  const head = new THREE.Group(); head.position.set(0, 1.05, 0); head.rotation.x = 1.0; neck.add(head);
  head.add(ell(0.23, 0.5, 0.25, coat, 0, 0.12, 0, 10)); head.add(ell(0.07, 0.4, 0.2, trim, 0, 0.15, -0.1, 6)); head.add(ell(0.16, 0.14, 0.17, mane, 0, 0.55, 0, 8));
  [-1, 1].forEach((s) => { const ear = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.22, 5), coat); ear.position.set(s * 0.13, -0.3, -0.08); head.add(ear); });
  const legs: Leg[] = [[-0.3, -0.8, 0.0], [0.3, -0.8, 0.7], [-0.32, 0.95, Math.PI + 0.3], [0.32, 0.95, Math.PI + 1.0]].map(([x, z, o]) => { const l = leg(x, 1.15, z, 0.6, 0.62, 0.1, coat, hoof, o); pv.add(l.hip); return l; });
  const tail = new THREE.Group(); tail.position.set(0, 1.6, 1.4); pv.add(tail);
  const tm = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.03, 1.4, 8), mane); tm.position.y = -0.6; tail.add(tm);
  const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.15, 0.78), leather); saddle.position.set(0, 1.92, 0.25); pv.add(saddle);
  const horn = new THREE.Object3D(); horn.position.set(0, 2.05, -0.1); pv.add(horn);
  const rid = new THREE.Group(); rid.position.set(0, 2.0, 0.25); pv.add(rid);
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.3, 0.8, 10), shirt); torso.position.y = 0.45; rid.add(torso);
  const vst = new THREE.Mesh(new THREE.CylinderGeometry(0.275, 0.31, 0.62, 10, 1, true), vest); vst.position.y = 0.38; vst.scale.set(1.03, 1, 1.05); rid.add(vst);
  const bnd = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.06, 6, 12), red); bnd.rotation.x = Math.PI / 2; bnd.position.set(0, 0.84, -0.04); rid.add(bnd);
  [-1, 1].forEach((s) => { const lg = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.08, 0.85, 6), jeans); lg.position.set(s * 0.34, -0.1, -0.05); lg.rotation.z = s * 0.25; rid.add(lg); const bt = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.13, 0.32), boot); bt.position.set(s * 0.46, -0.55, -0.08); rid.add(bt); });
  const rh = new THREE.Group(); rh.position.set(0, 1.0, -0.12); rid.add(rh);
  rh.add(ell(0.18, 0.2, 0.18, skin, 0, 0, 0, 12));
  rh.add(ell(0.17, 0.12, 0.12, beard, 0, -0.1, -0.06, 8));
  [-1, 1].forEach((sx) => rh.add(ell(0.035, 0.035, 0.02, beard, sx * 0.07, 0.03, -0.17, 5)));
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.04, 14), hat); brim.position.y = 0.13; rh.add(brim);
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.21, 0.22, 10), hat); crown.position.y = 0.25; rh.add(crown);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.215, 0.215, 0.05, 10), trim); band.position.y = 0.17; rh.add(band);
  // braço do laço: levanta e roda; a mão é o ponto de onde sai a corda
  const arm = new THREE.Group(); arm.position.set(0.32, 0.82, -0.05); rid.add(arm);
  const up = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.075, 0.55, 8), shirt); up.position.y = 0.27; arm.add(up);
  const fist = ell(0.09, 0.09, 0.09, skin, 0, 0.58, 0, 8); arm.add(fist);
  const hand = new THREE.Object3D(); hand.position.set(0, 0.6, 0); arm.add(hand);
  const coil = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.03, 6, 14), rope); coil.position.set(-0.42, 0.28, 0.02); coil.rotation.y = 1.3; rid.add(coil);
  const armL = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.06, 0.6, 6), leather); armL.position.set(-0.28, 0.5, -0.32); armL.rotation.set(-1.0, 0, -0.18); rid.add(armL);
  return {
    group: g, hand, horn,
    update(t, v, wind, lean) {
      const ph = t * Math.max(6, v * 0.58);
      gallop(legs, ph, 0.82);
      pv.position.y = Math.abs(Math.sin(ph)) * 0.14; pv.rotation.x = Math.sin(ph * 2 + 0.4) * 0.05 + lean * 0.12; pv.rotation.z = 0;
      rid.position.y = 2.0 + Math.sin(ph * 2) * 0.05; rid.rotation.x = 0.12 + lean * 0.5 - wind * 0.15;
      tail.rotation.x = 0.55 + Math.sin(ph * 1.2) * 0.45; neck.rotation.x = -0.8 + Math.sin(ph * 2) * 0.07;
      // laço: wind 0 = braço baixo, 1 = braço alto girando a corda
      arm.rotation.set(-0.5 - wind * 1.9, 0, -0.25 + Math.sin(t * 16) * 0.35 * wind);
      coil.visible = wind < 0.15;
    },
  };
}
