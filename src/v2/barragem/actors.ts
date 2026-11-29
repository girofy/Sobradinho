// Boi nelore e vaqueiro a cavalo, montados com formas simples (leves) mas com silhueta reconhecível.
import * as THREE from 'three';

const lam = (c: number) => new THREE.MeshLambertMaterial({ color: c });
function ell(rx: number, ry: number, rz: number, mat: THREE.Material, x = 0, y = 0, z = 0, seg = 12): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, seg, Math.max(6, seg - 4)), mat); m.scale.set(rx, ry, rz); m.position.set(x, y, z); return m;
}
function limb(len: number, r0: number, r1: number, mat: THREE.Material, hoof: THREE.Material, pivotY: number, x: number, z: number): THREE.Group {
  const g = new THREE.Group(); g.position.set(x, pivotY, z);
  const c = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, len, 7), mat); c.position.y = -len / 2; g.add(c);
  const h = new THREE.Mesh(new THREE.CylinderGeometry(r1 * 1.15, r1 * 1.3, 0.14, 7), hoof); h.position.y = -len; g.add(h);
  return g;
}

export interface Bull {
  group: THREE.Group;
  /** t = tempo, v = velocidade (m/s), lateral = deriva lateral, fall = 0..1 progresso da queda */
  update(t: number, v: number, fall: number, dt: number): void;
}

export function createBull(): Bull {
  const g = new THREE.Group(); const pivot = new THREE.Group(); g.add(pivot);
  const body = lam(0xe9e3d8), dark = lam(0x8f8575), hide = lam(0xb9b0a1), hoof = lam(0x2a2420), muzzle = lam(0x5e5148), horn = lam(0xf2ead6), eye = lam(0x16110d);
  pivot.add(ell(0.55, 0.58, 1.3, body, 0, 1.12, 0.05, 14));
  pivot.add(ell(0.3, 0.3, 0.38, dark, 0, 1.68, -0.5, 10));            // cupim (a corcova do nelore)
  pivot.add(ell(0.5, 0.52, 0.62, dark, 0, 1.2, -0.95, 12));          // peito e pescoço
  pivot.add(ell(0.34, 0.3, 0.22, hide, 0, 0.82, -0.85, 8));          // barbela
  const head = new THREE.Group(); head.position.set(0, 1.2, -1.5); head.rotation.x = 0.32; pivot.add(head);
  head.add(ell(0.27, 0.32, 0.5, dark, 0, 0, -0.1, 12));
  head.add(ell(0.2, 0.2, 0.26, muzzle, 0, -0.12, -0.52, 8));
  [-1, 1].forEach((s) => {
    head.add(ell(0.28, 0.05, 0.13, dark, s * 0.4, 0.2, 0.05, 8));
    head.add(ell(0.045, 0.045, 0.02, eye, s * 0.2, 0.1, -0.28, 6));
    const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(s * 0.2, 0.28, 0), new THREE.Vector3(s * 0.45, 0.42, -0.02), new THREE.Vector3(s * 0.62, 0.68, -0.05), new THREE.Vector3(s * 0.55, 0.92, -0.12)]);
    head.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 10, 0.045, 6), horn));
  });
  const legs: THREE.Group[] = [];
  [[-0.28, -0.8], [0.28, -0.8], [-0.3, 0.8], [0.3, 0.8]].forEach(([x, z]) => { const l = limb(0.95, 0.12, 0.08, body, hoof, 0.95, x, z); pivot.add(l); legs.push(l); });
  const tail = new THREE.Group(); tail.position.set(0, 1.3, 1.25); pivot.add(tail);
  const tc = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.03, 1.0, 6), body); tc.position.y = -0.5; tail.add(tc); tail.add(ell(0.1, 0.2, 0.1, hoof, 0, -1.05, 0, 6));
  g.userData.tail = tail;
  return {
    group: g,
    update(t, v, fall, dt) {
      void dt;
      const ph = t * Math.max(6, v * 0.5);
      if (fall <= 0) {
        legs.forEach((l, i) => { l.rotation.x = Math.sin(ph + (i < 2 ? 0 : Math.PI) + (i % 2) * 0.5) * 0.75; });
        pivot.position.y = Math.abs(Math.sin(ph * 1)) * 0.1; pivot.rotation.x = Math.sin(ph) * 0.03; pivot.rotation.z = 0;
        tail.rotation.x = 0.4 + Math.sin(ph * 1.3) * 0.5; tail.rotation.z = Math.sin(ph * 0.8) * 0.4;
      } else {
        const e = Math.min(1, fall);
        const ease = 1 - Math.pow(1 - e, 3);
        pivot.rotation.z = -1.45 * ease; pivot.position.y = 0.5 * ease + Math.sin(e * Math.PI) * 0.6;
        legs.forEach((l, i) => { l.rotation.x = (i % 2 ? 1 : -1) * (0.9 - 0.6 * ease) * Math.sin(t * 9); });
        tail.rotation.x = 1.2;
      }
    },
  };
}

export interface Rider { group: THREE.Group; update(t: number, v: number, steer: number, boost: boolean, stumble: number): void }

export function createRider(): Rider {
  const g = new THREE.Group(); const pivot = new THREE.Group(); g.add(pivot);
  const coat = lam(0x7b4a2b), mane = lam(0x2a1a10), hoof = lam(0x1d1612), leather = lam(0xb5793a), skin = lam(0xc98d5b), hat = lam(0x8a5a2b), trim = lam(0xe8d9b8), jeans = lam(0x2d4a7a), rope = lam(0xd8c08a);
  pivot.add(ell(0.5, 0.55, 1.2, coat, 0, 1.2, 0.1, 14));
  pivot.add(ell(0.42, 0.46, 0.55, coat, 0, 1.3, -0.85, 12));
  const neck = new THREE.Group(); neck.position.set(0, 1.45, -1.05); neck.rotation.x = -0.75; pivot.add(neck);
  const nc = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.3, 1.0, 8), coat); nc.position.y = 0.5; neck.add(nc);
  const mn = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.9, 0.18), mane); mn.position.set(0, 0.5, 0.2); neck.add(mn);
  const head = new THREE.Group(); head.position.set(0, 1.0, 0); head.rotation.x = 1.0; neck.add(head);
  head.add(ell(0.2, 0.46, 0.22, coat, 0, 0.12, 0, 10));
  head.add(ell(0.15, 0.14, 0.16, mane, 0, 0.5, 0.0, 8));
  [-1, 1].forEach((s) => { const ear = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.2, 5), coat); ear.position.set(s * 0.13, -0.28, -0.08); head.add(ear); });
  const legs: THREE.Group[] = [];
  [[-0.28, -0.75], [0.28, -0.75], [-0.3, 0.9], [0.3, 0.9]].forEach(([x, z]) => { const l = limb(1.05, 0.11, 0.07, coat, hoof, 1.05, x, z); pivot.add(l); legs.push(l); });
  const tail = new THREE.Group(); tail.position.set(0, 1.5, 1.28); pivot.add(tail);
  const tm = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.02, 1.2, 6), mane); tm.position.y = -0.55; tail.add(tm);
  // cela
  const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.14, 0.7), leather); saddle.position.set(0, 1.78, 0.2); pivot.add(saddle);
  // vaqueiro (gibão de couro, chapéu de couro)
  const rid = new THREE.Group(); rid.position.set(0, 1.85, 0.2); pivot.add(rid);
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.72, 8), leather); torso.position.y = 0.42; torso.rotation.x = -0.28; rid.add(torso);
  [-1, 1].forEach((s) => { const lg = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.08, 0.8, 6), jeans); lg.position.set(s * 0.3, -0.12, -0.05); lg.rotation.z = s * 0.25; rid.add(lg); const bt = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 0.3), lam(0x5b3a1f)); bt.position.set(s * 0.42, -0.52, -0.08); rid.add(bt); });
  const rh = new THREE.Group(); rh.position.set(0, 0.95, -0.16); rid.add(rh);
  rh.add(ell(0.15, 0.17, 0.15, skin, 0, 0, 0, 10));
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.035, 14), hat); brim.position.y = 0.12; rh.add(brim);
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.2, 10), hat); crown.position.y = 0.23; rh.add(crown);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.205, 0.05, 10), trim); band.position.y = 0.16; rh.add(band);
  const arms: THREE.Mesh[] = [];
  [-1, 1].forEach((s) => { const a = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.06, 0.62, 6), leather); a.position.set(s * 0.28, 0.5, -0.32); a.rotation.set(-1.0, 0, s * 0.18); rid.add(a); arms.push(a); });
  const lasso = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.03, 6, 14), rope); lasso.position.set(0.42, 0.3, -0.12); lasso.rotation.y = 1.3; rid.add(lasso);
  return {
    group: g,
    update(t, v, steer, boost, stumble) {
      const ph = t * Math.max(8, v * 0.52);
      legs.forEach((l, i) => { l.rotation.x = Math.sin(ph + (i < 2 ? 0 : Math.PI) + (i % 2) * 0.5) * (boost ? 0.95 : 0.8); });
      pivot.position.y = Math.abs(Math.sin(ph)) * 0.11 - stumble * 0.15;
      pivot.rotation.x = Math.sin(ph) * 0.035 + stumble * 0.2;
      pivot.rotation.z = -steer * 0.16;
      rid.rotation.x = boost ? 0.35 : 0.1; rid.position.z = 0.2 - (boost ? 0.15 : 0);
      tail.rotation.x = 0.5 + Math.sin(ph * 1.2) * 0.4 + (boost ? 0.3 : 0);
      neck.rotation.x = -0.75 + Math.sin(ph) * 0.06;
      lasso.rotation.z = t * 6;
      arms.forEach((a, i) => { a.rotation.x = -1.0 + Math.sin(ph + i) * 0.05; });
    },
  };
}
