// Arredonda os modelos de poucos polígonos (subdivisão de Loop) sem perder a animação: osso e peso acompanham cada ponto novo.
import * as THREE from 'three';

export function smoothSkinned(src: THREE.BufferGeometry): THREE.BufferGeometry {
  const P = src.attributes.position, SI = src.attributes.skinIndex, SW = src.attributes.skinWeight;
  if (!P || !SI || !SW) return src;
  const pos: number[][] = [], skin: Map<number, number>[] = [], remap: number[] = []; const seen = new Map<string, number>();
  src.computeBoundingBox(); const sz = src.boundingBox!.getSize(new THREE.Vector3()).length() || 1; const q = 20000 / sz;
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i); const k = `${Math.round(x * q)},${Math.round(y * q)},${Math.round(z * q)}`; let id = seen.get(k);
    if (id === undefined) { id = pos.length; seen.set(k, id); pos.push([x, y, z]); const m = new Map<number, number>(); for (let c = 0; c < 4; c++) { const w = SW.getComponent(i, c); if (w > 0) m.set(SI.getComponent(i, c), (m.get(SI.getComponent(i, c)) ?? 0) + w); } skin.push(m); }
    remap.push(id);
  }
  const ix = src.index; const n = ix ? ix.count : P.count; const tris: number[] = [];
  for (let i = 0; i < n; i += 3) { const a = remap[ix ? ix.getX(i) : i], b = remap[ix ? ix.getX(i + 1) : i + 1], c = remap[ix ? ix.getX(i + 2) : i + 2]; if (a !== b && b !== c && a !== c) tris.push(a, b, c); }
  const V0 = pos.length; const edges = new Map<number, { a: number; b: number; o: number[]; id: number }>();
  const ek = (a: number, b: number) => (a < b ? a * 65536 + b : b * 65536 + a);
  for (let i = 0; i < tris.length; i += 3) for (let k = 0; k < 3; k++) { const a = tris[i + k], b = tris[i + (k + 1) % 3], o = tris[i + (k + 2) % 3]; const key = ek(a, b); const e = edges.get(key); if (e) e.o.push(o); else edges.set(key, { a, b, o: [o], id: 0 }); }
  const nb: number[][] = Array.from({ length: V0 }, () => []), bd: number[][] = Array.from({ length: V0 }, () => []);
  const out: number[][] = [];
  edges.forEach((e) => { nb[e.a].push(e.b); nb[e.b].push(e.a); if (e.o.length !== 2) { bd[e.a].push(e.b); bd[e.b].push(e.a); } });
  for (let v = 0; v < V0; v++) {
    const p = pos[v];
    if (bd[v].length === 2) { const [a, b] = bd[v]; out.push([0, 1, 2].map((c) => p[c] * 0.75 + (pos[a][c] + pos[b][c]) * 0.125)); }
    else if (bd[v].length) out.push([...p]);
    else { const m = nb[v].length; const t = 0.375 + 0.25 * Math.cos((2 * Math.PI) / m); const be = (0.625 - t * t) / m; out.push([0, 1, 2].map((c) => p[c] * (1 - m * be) + be * nb[v].reduce((s, j) => s + pos[j][c], 0))); }
  }
  edges.forEach((e) => {
    e.id = out.length; const A = pos[e.a], B = pos[e.b];
    out.push(e.o.length === 2 ? [0, 1, 2].map((c) => (A[c] + B[c]) * 0.375 + (pos[e.o[0]][c] + pos[e.o[1]][c]) * 0.125) : [0, 1, 2].map((c) => (A[c] + B[c]) / 2));
    const m = new Map<number, number>(); [e.a, e.b].forEach((v) => skin[v].forEach((w, j) => m.set(j, (m.get(j) ?? 0) + w / 2))); skin.push(m);
  });
  const idx: number[] = [];
  for (let i = 0; i < tris.length; i += 3) { const [a, b, c] = [tris[i], tris[i + 1], tris[i + 2]]; const ab = edges.get(ek(a, b))!.id, bc = edges.get(ek(b, c))!.id, ca = edges.get(ek(c, a))!.id; idx.push(a, ab, ca, b, bc, ab, c, ca, bc, ab, bc, ca); }
  const si = new Uint16Array(out.length * 4), sw = new Float32Array(out.length * 4);
  skin.forEach((m, i) => { const top = [...m].sort((x, y) => y[1] - x[1]).slice(0, 4); const s = top.reduce((x, y) => x + y[1], 0) || 1; top.forEach(([j, w], k) => { si[i * 4 + k] = j; sw[i * 4 + k] = w / s; }); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(out.flat(), 3)); g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
  g.setIndex(idx); g.computeVertexNormals(); return g;
}
