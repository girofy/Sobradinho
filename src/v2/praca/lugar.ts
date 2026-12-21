// A praça: inspirada no projeto divulgado da Praça 7 de Setembro (piso intertravado em espinha de peixe, gramados, pista de cooper,
// palco, praça de alimentação coberta, quiosques, parquinho, academia e quadra). O desenho é nosso; não é planta oficial.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { bakeSky, hillMat, macro, plantMats, skyDome, surface, tuft } from '../barragem/visual';

export const LIM = { x: 58, z: 76 };
export const CURRAL = { x: 0, z: 6, r: 7.5 };
export interface Obst { x: number; z: number; r?: number; hx?: number; hz?: number }
export interface Lugar { obst: Obst[]; festa(n: number): void; update(t: number, px: number, pz: number): void }
/** O que cada marca de bois libera. A festa é montada pela cidade inteira. */
export const FESTA = [
  { n: 3, nome: 'Postes acesos', ic: '💡' }, { n: 15, nome: 'Bandeirinhas', ic: '🎏' }, { n: 40, nome: 'Barracas abertas', ic: '🥟' },
  { n: 100, nome: 'Palco ligado', ic: '🎶' }, { n: 250, nome: 'Fogueira', ic: '🔥' }, { n: 500, nome: 'Fogos no céu', ic: '🎆' },
];

const PISO = `
vec4 surf(vec2 uv){ vec2 p=uv*32.; vec2 i=floor(p), f=fract(p); float v=mod(i.x-i.y,4.); vec2 id=i, q=f; vec2 sz=vec2(1.);
  if(v<.5){ q=vec2(f.x*.5,f.y);} else if(v<1.5){ id=i-vec2(1.,0.); q=vec2(.5+f.x*.5,f.y);} else if(v<2.5){ id=i-vec2(0.,1.); q=vec2(f.x,.5+f.y*.5);} else { q=vec2(f.x,f.y*.5);}
  bool hz=v<1.5; vec2 e=min(q,1.-q)*(hz?vec2(2.,1.):vec2(1.,2.)); float j=smoothstep(.03,.10,min(e.x,e.y)); float k=h21(mod(id,32.)+3.); float n=fbm(uv,40.), m=fbm(uv,4.);
  vec2 g=abs(fract(uv*2.)-.5); float faixa=step(.40,abs(g.x+g.y-.5)*2.+.18*(k-.5)); // losangos escuros
  vec3 c=mix(vec3(.30,.285,.265),vec3(.40,.385,.36),k); c=mix(vec3(.135,.118,.105)*(.8+.5*k),c,faixa); c*=.72+.55*n; c*=.8+.4*m; c=mix(vec3(.07,.055,.045),c,j);
  return vec4(c,j*.8+n*.2); }`;
const GRAMA = `
vec4 surf(vec2 uv){ float a=fbm(uv,5.), f=fbm(uv,90.), g=vn(uv*vec2(260.,70.),0.+260.); vec3 c=mix(vec3(.055,.105,.022),vec3(.145,.185,.045),a*.6+g*.5); c=mix(c,vec3(.23,.17,.09),smoothstep(.62,.78,fbm(uv+.4,7.))*.55); return vec4(c*(.6+.8*f),g*.7+f*.4); }`;
const COOPER = `
vec4 surf(vec2 uv){ float f=fbm(uv,120.), a=fbm(uv,5.); vec3 c=mix(vec3(.38,.115,.05),vec3(.50,.17,.075),a)*(.7+.6*f); return vec4(c,f); }`;
const QUADRA = `
vec4 surf(vec2 uv){ float f=fbm(uv,60.); vec2 p=(uv-.5)*vec2(18.,30.); vec2 a=abs(p); vec3 c=a.x<8.&&a.y<14.?vec3(.045,.13,.27):vec3(.05,.20,.11);
  float l=0.; float w=.07; float bx=max(a.x-8.,a.y-14.); l=max(l,smoothstep(w,w*.6,abs(bx))); if(a.x<8.) l=max(l,smoothstep(w,w*.6,a.y)); l=max(l,smoothstep(w,w*.6,abs(length(p)-2.2)));
  if(a.y<14.) l=max(l,smoothstep(w,w*.6,abs(length(vec2(p.x,14.-a.y))-5.5))); c=mix(c,vec3(.72),l*.9); return vec4(c*(.7+.5*f),f*.3); }`;

const box = (w: number, h: number, d: number, x = 0, y = 0, z = 0) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); return g; };
const cyl = (r0: number, r1: number, h: number, x = 0, y = 0, z = 0, n = 10) => { const g = new THREE.CylinderGeometry(r0, r1, h, n); g.translate(x, y, z); return g; };
const junta = (g: THREE.BufferGeometry[]) => mergeGeometries(g.map((x) => (x.index ? x.toNonIndexed() : x)))!;
function letreiro(txt: string, w: number, h: number, bg: string, fg: string, size: number) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d')!; x.fillStyle = bg; x.fillRect(0, 0, w, h); x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `900 ${size}px 'Plus Jakarta Sans', Arial, sans-serif`; x.fillText(txt, w / 2, h / 2 + size * 0.04);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function brilho() { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d')!; const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,.42)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); return t; }
function fachadas(rnd: () => number) { // 4 casas por textura, com porta, janela e platibanda; janelas acesas em outra textura
  const mk = () => { const c = document.createElement('canvas'); c.width = 1024; c.height = 256; return c; }; const a = mk(), b = mk(); const x = a.getContext('2d')!, e = b.getContext('2d')!; e.fillStyle = '#000'; e.fillRect(0, 0, 1024, 256);
  ['#d9a24b', '#6f9fa8', '#c96f52', '#d8cdb6'].forEach((cor, i) => { const o = i * 256; x.fillStyle = cor; x.fillRect(o, 0, 256, 256); x.fillStyle = 'rgba(255,255,255,.55)'; x.fillRect(o, 0, 256, 12); x.fillRect(o, 40, 256, 5); x.fillStyle = 'rgba(40,25,15,.45)'; x.fillRect(o, 222, 256, 34);
    for (let k = 0; k < 60; k++) { x.fillStyle = `rgba(30,20,10,${rnd() * 0.07})`; x.fillRect(o + rnd() * 256, rnd() * 256, 10 + rnd() * 50, 4 + rnd() * 30); }
    x.fillStyle = '#4a2f1d'; x.fillRect(o + 108, 104, 46, 152); x.fillStyle = '#efe6d2'; x.fillRect(o + 26, 98, 60, 66); x.fillRect(o + 174, 98, 60, 66); x.fillStyle = '#26303a'; x.fillRect(o + 31, 103, 50, 56); x.fillRect(o + 179, 103, 50, 56);
    [31, 179].forEach((q) => { if (rnd() < 0.7) { e.fillStyle = rnd() < 0.5 ? '#ffc56b' : '#ffe2a8'; e.fillRect(o + q, 103, 23, 56); e.fillRect(o + q + 27, 103, 23, 56); } }); });
  const t = [a, b].map((c) => { const q = new THREE.CanvasTexture(c); q.colorSpace = THREE.SRGBColorSpace; q.wrapS = THREE.RepeatWrapping; q.anisotropy = 4; return q; }); return { map: t[0], luz: t[1] };
}

export function montaPraca(scene: THREE.Scene, r: THREE.WebGLRenderer, hi: boolean): Lugar {
  let sd = 77; const rnd = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
  const obst: Obst[] = []; const M4 = (x: number, y: number, z: number, k = 1, ry = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry), new THREE.Vector3(k, k, k));
  const sky = bakeSky(r, hi, true); const dome = skyDome(sky); dome.scale.setScalar(0.28); scene.add(dome); // cabe no alcance da câmera
  { const pm = new THREE.PMREMGenerator(r); scene.environment = pm.fromEquirectangular(sky).texture; scene.environmentIntensity = 1.6; pm.dispose(); }
  scene.background = new THREE.Color(0x2a2036); scene.fog = new THREE.Fog(0x2c2238, 70, 620);
  const lua = new THREE.DirectionalLight(0xaebcf0, 1.5); scene.add(lua, lua.target); const hem = new THREE.HemisphereLight(0x8f9ae0, 0x5a4030, 1.35); scene.add(hem);
  if (hi) { lua.castShadow = true; lua.shadow.mapSize.set(1536, 1536); const c = lua.shadow.camera; c.left = c.bottom = -30; c.right = c.top = 30; c.near = 10; c.far = 160; lua.shadow.bias = -0.0005; lua.shadow.normalBias = 0.05; }
  const std = (color: number, rough = 0.85, extra: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, ...extra });
  const S = hi ? 1024 : 512; const chao = (src: string, s = S, bump = 4) => { const f = surface(r, src, s, s, bump); return new THREE.MeshStandardMaterial({ map: f.map, normalMap: hi ? f.normalMap : null, roughness: 0.92 }); };
  const piso = chao(PISO, S, 6), grama = chao(GRAMA, S, 5), cooper = chao(COOPER, 512, 2), quadra = chao(QUADRA, S, 1); macro(grama, 0.5); macro(piso, 0.3);
  const add = (g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0, sombra = true) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = sombra && hi; o.receiveShadow = hi; scene.add(o); return o; };
  const inst = (g: THREE.BufferGeometry, m: THREE.Material, ms: THREE.Matrix4[], cor?: THREE.Color[], sombra = true) => { const o = new THREE.InstancedMesh(g, m, ms.length); ms.forEach((q, i) => { o.setMatrixAt(i, q); if (cor) o.setColorAt(i, cor[i % cor.length]); }); o.castShadow = sombra && hi; o.receiveShadow = hi; o.computeBoundingSphere(); scene.add(o); return o; };
  /** Chão com textura em metros. */
  const plano = (sh: THREE.Shape, m: THREE.Material, y: number, tile: number) => { const g = new THREE.ShapeGeometry(sh, 40); const p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) / tile, p.getY(i) / tile); g.rotateX(-Math.PI / 2); return add(g, m, 0, y, 0, false); };
  const ret = (hx: number, hz: number, q: number, cx = 0, cz = 0, H: new () => THREE.Path = THREE.Shape) => { const s = new H(); const a = cx - hx, b = cx + hx, c = cz - hz, d = cz + hz; s.moveTo(a + q, c); s.lineTo(b - q, c); s.quadraticCurveTo(b, c, b, c + q); s.lineTo(b, d - q); s.quadraticCurveTo(b, d, b - q, d); s.lineTo(a + q, d); s.quadraticCurveTo(a, d, a, d - q); s.lineTo(a, c + q); s.quadraticCurveTo(a, c, a + q, c); return s as THREE.Shape; };

  // ---------- chão ----------
  const rua = new THREE.MeshStandardMaterial({ color: 0x4a474a, roughness: 0.95 }); add(new THREE.PlaneGeometry(900, 900).rotateX(-Math.PI / 2), rua, 0, -0.12, 0, false);
  plano(ret(LIM.x + 2, LIM.z + 2, 14), piso, 0, 6.4);
  const pista = ret(LIM.x - 2, LIM.z - 2, 22); pista.holes.push(ret(LIM.x - 7, LIM.z - 7, 18, 0, 0, THREE.Path)); plano(pista, cooper, 0.02, 5);
  [-1, 1].forEach((k) => { plano(ret(17, 13, 8, k * 31, 27), grama, 0.035, 7); plano(ret(17, 11, 8, k * 31, -8), grama, 0.035, 7); });
  add(new THREE.PlaneGeometry(18, 30).rotateX(-Math.PI / 2), quadra, 34, 0.05, 50, false);
  // meio-fio dos canteiros
  const fio: THREE.BufferGeometry[] = []; [[31, 27, 17, 13], [31, -8, 17, 11]].forEach(([x, z, hx, hz]) => [-1, 1].forEach((k) => { const pts = ret(hx, hz, 8, k * x, -z).getPoints(12); const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p.x, 0.07, p.y * 1)), true, 'catmullrom', 0.02); fio.push(new THREE.TubeGeometry(c, 90, 0.13, 5, true)); })); add(junta(fio), std(0xb9b2a4));

  // ---------- árvores, capim, bancos ----------
  const planta = plantMats(rnd); const arv: THREE.Matrix4[] = []; [[-40, -30], [-24, -20], [-36, -36], [40, -32], [24, -21], [33, -37], [-42, 4], [-22, 2], [-34, 13], [42, 4], [24, 3], [34, 14], [-50, 44], [-20, 60], [-54, -50], [54, -48]].forEach(([x, z]) => { arv.push(M4(x, 0, z, 1.15 + rnd() * 0.5, rnd() * 6)); obst.push({ x, z, r: 0.9 }); });
  { const t = new THREE.CylinderGeometry(0.16, 0.34, 3.6, 9); t.translate(0, 1.8, 0); inst(t, std(0x54402f, 1), arv); const copa = junta(Array.from({ length: hi ? 14 : 7 }, (_, i) => { const g = tuft(3.6, 3); g.translate(0, -0.7, 0); g.rotateZ((rnd() - 0.5) * 1.5); g.rotateY(i * 1.3); const d = 0.6 + (i % 4) * 0.42; g.translate(Math.cos(i * 2.4) * d, 3.3 + (i % 5) * 0.55, Math.sin(i * 2.4) * d); return g; })); inst(copa, planta.folha, arv, [0xcfe0b0, 0xe3e6b8, 0xb8d09a].map((c) => new THREE.Color(c))); }
  const cap: THREE.Matrix4[] = []; for (let i = 0; i < (hi ? 420 : 120); i++) { const k = rnd() < 0.5 ? -1 : 1, b = rnd() < 0.5; cap.push(M4(k * 31 + (rnd() - 0.5) * 31, 0.02, b ? -27 + (rnd() - 0.5) * 23 : 8 + (rnd() - 0.5) * 19, 0.28 + rnd() * 0.3, rnd() * 6)); } inst(tuft(1.5, 0.95), planta.capim, cap, [new THREE.Color(0x9dbf5a), new THREE.Color(0xc9c26a)], false);
  const banco = junta([box(2, 0.12, 0.55, 0, 0.48, 0), box(2, 0.5, 0.1, 0, 0.82, -0.25), box(0.16, 0.48, 0.5, -0.8, 0.24, 0), box(0.16, 0.48, 0.5, 0.8, 0.24, 0)]); const bm: THREE.Matrix4[] = []; [-49, -31, -13, 23].forEach((z) => [-1, 1].forEach((k) => { bm.push(M4(k * 12.6, 0, z, 1, -k * Math.PI / 2)); obst.push({ x: k * 12.6, z, r: 0.9 }); })); inst(banco, std(0x9a6a3c), bm);

  // ---------- postes: apagados até a cidade acender ----------
  const pm: THREE.Matrix4[] = [], pp: [number, number][] = []; [-58, -40, -22, -4, 14, 32, 50, 66].forEach((z) => [-1, 1].forEach((k) => pp.push([k * 10.4, z]))); [-60, -20, 20, 60].forEach((z) => [-1, 1].forEach((k) => pp.push([k * 49.5, z]))); pp.forEach(([x, z]) => { pm.push(M4(x, 0, z, 1, x > 0 ? 0 : Math.PI)); obst.push({ x, z, r: 0.45 }); });
  inst(junta([cyl(0.07, 0.11, 7.1, 0, 3.55, 0), box(1.6, 0.09, 0.12, -0.7, 6.35, 0), cyl(0.2, 0.24, 0.5, 0, 0.25, 0)]), std(0x30343a, 0.5, { metalness: 0.5 }), pm);
  const lampM = new THREE.MeshBasicMaterial({ color: 0x555555 }); inst(box(0.9, 0.08, 0.3, -1.1, 6.27, 0), lampM, pm, undefined, false);
  const glow = brilho(); const poca = new THREE.MeshBasicMaterial({ map: glow, color: 0xffc27a, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0, polygonOffset: true, polygonOffsetFactor: -2, fog: false }); const pg = new THREE.PlaneGeometry(15, 15).rotateX(-Math.PI / 2); pg.translate(-1, 0.07, 0); const pocas = inst(pg, poca, pm, undefined, false); pocas.receiveShadow = false; pocas.renderOrder = 2;
  const halo = new THREE.PointsMaterial({ map: glow, color: 0xffd9a0, size: 3.4, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0, fog: false }); { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pp.flatMap(([x, z]) => [x + (x > 0 ? -1.1 : 1.1), 6.2, z]), 3)); scene.add(new THREE.Points(g, halo)); }
  const perto = [0, 1].map(() => { const l = new THREE.PointLight(0xffb870, 0, 26, 1.5); scene.add(l); return l; });

  // ---------- curral no meio ----------
  const mour: THREE.BufferGeometry[] = []; const N = 22; for (let i = 0; i < N; i++) { const a = (i / N) * Math.PI * 2; if (Math.abs(((a + Math.PI * 0.5) % (Math.PI * 2)) - Math.PI) < 0.42) continue; const x = Math.cos(a) * CURRAL.r, z = Math.sin(a) * CURRAL.r; mour.push(cyl(0.13, 0.16, 1.9, x, 0.95, z, 7)); const b = ((i + 1) / N) * Math.PI * 2; if (Math.abs(((b + Math.PI * 0.5) % (Math.PI * 2)) - Math.PI) < 0.42) continue; const mx = (x + Math.cos(b) * CURRAL.r) / 2, mz = (z + Math.sin(b) * CURRAL.r) / 2, L = 2 * CURRAL.r * Math.sin(Math.PI / N) + 0.1; [0.5, 1, 1.5].forEach((y) => { const g = new THREE.BoxGeometry(L, 0.16, 0.07); g.rotateY(-(a + b) / 2 + Math.PI / 2); g.translate(mx, y, mz); mour.push(g); }); }
  add(junta(mour), std(0x7a5232, 0.95), CURRAL.x, 0, CURRAL.z); { const areia = new THREE.CircleGeometry(CURRAL.r + 0.4, 40).rotateX(-Math.PI / 2); add(areia, std(0x9a7248, 1), CURRAL.x, 0.045, CURRAL.z, false); }
  const placa = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 1), new THREE.MeshBasicMaterial({ map: letreiro('CURRAL', 460, 100, '#5a3518', '#ffe2a0', 74), side: THREE.DoubleSide })); placa.position.set(CURRAL.x, 3.5, CURRAL.z + CURRAL.r + 0.2); scene.add(placa); add(junta([cyl(0.13, 0.13, 4, -2.5, 2, 0), cyl(0.13, 0.13, 4, 2.5, 2, 0)]), std(0x6b4326), CURRAL.x, 0, CURRAL.z + CURRAL.r + 0.1);

  // ---------- palco (fundo da praça) ----------
  const pz = -62; add(junta([box(22, 1.3, 11, 0, 0.65, 0), box(8, 0.65, 1.2, 0, 0.32, 6)]), std(0x3b3638), 0, 0, pz); obst.push({ x: 0, z: pz, hx: 11.4, hz: 6.8 });
  const tr: THREE.BufferGeometry[] = []; [-10.4, 10.4].forEach((x) => [-4.8, 4.8].forEach((z) => { [-0.2, 0.2].forEach((d) => [-0.2, 0.2].forEach((e) => tr.push(cyl(0.05, 0.05, 9, x + d, 4.5, z + e, 5)))); for (let y = 0.5; y < 9; y += 0.8) tr.push(box(0.46, 0.05, 0.46, x, y, z)); })); [-4.8, 4.8].forEach((z) => [8.8, 9.3].forEach((y) => tr.push(box(21.4, 0.09, 0.09, 0, y, z)))); add(junta(tr), std(0xb8bcc2, 0.35, { metalness: 0.8 }), 0, 0, pz);
  { const g = new THREE.CylinderGeometry(13.4, 13.4, 11.4, 30, 1, true, -0.93, 1.86); g.rotateX(-Math.PI / 2); g.translate(0, -1.3, 0); add(g, std(0xe9e6df, 0.7, { side: THREE.DoubleSide }), 0, 0, pz); }
  const telaoM = new THREE.MeshBasicMaterial({ map: letreiro('SOBRADINHO', 1024, 340, '#0a2fe0', '#ffffff', 150), color: 0x3a3a44 }); const telao = new THREE.Mesh(new THREE.PlaneGeometry(17, 5.6), telaoM); telao.position.set(0, 5, pz - 4.6); scene.add(telao);
  add(junta([-9, 9].flatMap((x) => [0, 1, 2].map((i) => box(1.6, 1.15, 1.1, x, 1.9 + i * 1.18, 3.6)))), std(0x17171a, 0.6), 0, 0, pz);
  const feixe = new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0, side: THREE.DoubleSide, vertexColors: true, fog: false }); const feixes = [0x2b6bff, 0xff7a1a, 0xe5336b, 0x19c37d, 0xffc83d].map((c, i) => { const g = new THREE.ConeGeometry(2.6, 15, 18, 1, true); g.translate(0, -7.5, 0); const k = new THREE.Color(c), p = g.attributes.position; g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: p.count }, (_, j) => { const w = Math.max(0, 1 + p.getY(j) / 15) * 0.5; return [k.r * w, k.g * w, k.b * w]; }).flat(), 3)); const m = new THREE.Mesh(g, feixe); m.position.set(-8 + i * 4, 9, pz + 4.6); m.visible = false; scene.add(m); return m; });

  // ---------- praça de alimentação coberta e barracas ----------
  const ax = -33, az = 50; { const g: THREE.BufferGeometry[] = []; [-12, -4, 4, 12].forEach((x) => [-6, 6].forEach((z) => { g.push(cyl(0.16, 0.16, 5, x, 2.5, z, 8)); obst.push({ x: ax + x, z: az + z, r: 0.6 }); })); [-6, 6].forEach((z) => g.push(box(27, 0.35, 0.2, 0, 5, z))); [-12, -4, 4, 12].forEach((x) => g.push(box(0.2, 0.3, 13, x, 5.1, 0))); add(junta(g), std(0x40474f, 0.5, { metalness: 0.6 }), ax, 0, az); const t = new THREE.PlaneGeometry(28, 14.5, 56, 1); const p = t.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 7) * 0.05 - Math.abs(p.getX(i)) * 0.05); t.rotateX(-Math.PI / 2); t.computeVertexNormals(); add(t, std(0xa9b0b6, 0.45, { metalness: 0.6, side: THREE.DoubleSide }), ax, 5.9, az);
    const mesa = junta([cyl(0.65, 0.65, 0.05, 0, 0.74, 0, 18), cyl(0.05, 0.05, 0.74, 0, 0.37, 0, 6), ...[0, 1, 2, 3].flatMap((i) => { const a = i * Math.PI / 2, x = Math.cos(a) * 1.05, z = Math.sin(a) * 1.05; const e = box(0.46, 0.55, 0.05, 0, 0.72, 0.22); e.rotateY(-a + Math.PI / 2); e.translate(x, 0, z); return [box(0.46, 0.45, 0.46, x, 0.24, z), e]; })]); const mm: THREE.Matrix4[] = []; [-9, -3, 3, 9].forEach((x) => [-3, 2.6].forEach((z) => { mm.push(M4(ax + x, 0, az + z, 1, rnd())); obst.push({ x: ax + x, z: az + z, r: 1.4 }); })); inst(mesa, std(0xf1f1ee, 0.5), mm); }
  const barr: [string, string, number, number, number][] = [['PASTEL', '#d92d3a', -17.5, 34, Math.PI / 2], ['ESPETINHO', '#c2410c', -17.5, 42, Math.PI / 2], ['MILHO', '#b7860b', -17.5, 50, Math.PI / 2], ['TAPIOCA', '#0a7a55', 17.5, 34, -Math.PI / 2], ['AÇAÍ', '#5b2a9d', 17.5, 42, -Math.PI / 2], ['CALDO DE CANA', '#1d7a2f', 17.5, 50, -Math.PI / 2]];
  const luzB = new THREE.MeshBasicMaterial({ color: 0xffd08a }), barracas = new THREE.Group(); scene.add(barracas);
  barr.forEach(([n, c, x, z, ry]) => { const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; barracas.add(g); obst.push({ x, z, hx: 2, hz: 2.6 }); const b = (q: THREE.BufferGeometry, m: THREE.Material) => { const o = new THREE.Mesh(q, m); o.castShadow = hi; g.add(o); }; b(junta([box(4.4, 1.05, 0.25, 0, 0.52, 1.5), box(0.12, 2.9, 0.12, -2.1, 1.45, 1.5), box(0.12, 2.9, 0.12, 2.1, 1.45, 1.5), box(4.4, 2.9, 0.12, 0, 1.45, -1.3)]), std(0xe8dcc4)); const listra = new THREE.PlaneGeometry(5, 3.6, 10, 1); { const cs: number[] = []; const p = listra.attributes.position; const q = listra.toNonIndexed(); void p; const k = new THREE.Color(c); for (let i = 0; i < q.attributes.position.count; i++) { const cel = Math.floor(i / 6) % 2; cs.push(...(cel ? [0.85, 0.83, 0.78] : [k.r, k.g, k.b])); } q.setAttribute('color', new THREE.Float32BufferAttribute(cs, 3)); q.rotateX(-Math.PI / 2 + 0.22); q.translate(0, 3.05, 0.35); q.computeVertexNormals(); b(q, std(0xffffff, 0.9, { vertexColors: true, side: THREE.DoubleSide })); }
    const s = new THREE.Mesh(new THREE.PlaneGeometry(4, 0.75), new THREE.MeshBasicMaterial({ map: letreiro(n, 512, 96, c, '#fff', n.length > 9 ? 56 : 66) })); s.position.set(0, 2.45, 1.68); g.add(s); const l = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), luzB); l.position.set(0, 2, 0.6); g.add(l); const pl = new THREE.Mesh(new THREE.PlaneGeometry(9, 9).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: glow, color: 0xffa55a, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.55, fog: false })); pl.position.set(0, 0.08, 2.4); g.add(pl); });

  // ---------- quadra, parquinho e academia ----------
  { const g: THREE.BufferGeometry[] = []; [-1, 1].forEach((k) => { g.push(cyl(0.06, 0.06, 2.2, 32.4, 1.1, 50 + k * 14, 6), cyl(0.06, 0.06, 2.2, 35.6, 1.1, 50 + k * 14, 6), box(3.3, 0.1, 0.1, 34, 2.2, 50 + k * 14)); obst.push({ x: 32.4, z: 50 + k * 14, r: 0.4 }, { x: 35.6, z: 50 + k * 14, r: 0.4 }); }); add(junta(g), std(0xf2f2f2, 0.5)); }
  { const g: THREE.BufferGeometry[] = [], h: THREE.BufferGeometry[] = []; [-46, -42].forEach((x) => { g.push(cyl(0.07, 0.07, 2.6, x, 1.3, 33, 6), cyl(0.07, 0.07, 2.6, x, 1.3, 35, 6)); }); g.push(box(4.4, 0.1, 0.1, -44, 2.6, 34)); [-45, -43].forEach((x) => { g.push(box(0.03, 1.9, 0.03, x - 0.25, 1.65, 34), box(0.03, 1.9, 0.03, x + 0.25, 1.65, 34)); h.push(box(0.6, 0.06, 0.3, x, 0.7, 34)); }); h.push(box(1.6, 0.12, 1.6, -48, 1.8, 40)); const e = box(0.8, 0.08, 3.6); e.rotateX(0.55); e.translate(-48, 0.95, 42.3); h.push(e); add(junta(g), std(0x2563eb, 0.5)); add(junta(h), std(0xf0b429, 0.5)); obst.push({ x: -44, z: 34, hx: 2.4, hz: 1.2 }, { x: -48, z: 41, hx: 1, hz: 2.6 }); }

  // ---------- casario em volta e serra ao fundo ----------
  const f = fachadas(rnd); f.map.repeat.set(1, 1); const casaM = std(0xffffff, 0.95, { map: f.map, emissiveMap: f.luz, emissive: new THREE.Color(0xffffff), emissiveIntensity: 1.1 }); const casas: THREE.BufferGeometry[] = [], tel: THREE.BufferGeometry[] = [];
  const fila = (x0: number, z0: number, dx: number, dz: number, n: number, ry: number) => { for (let i = 0; i < n; i++) { const w = 9 + rnd() * 3, h = 4 + rnd() * 2.6; const g = new THREE.PlaneGeometry(w, h); const u = g.attributes.uv, k = Math.floor(rnd() * 4); for (let j = 0; j < 4; j++) u.setX(j, (k + u.getX(j)) / 4); g.translate(0, h / 2, 0); g.rotateY(ry); g.translate(x0 + dx * i, 0, z0 + dz * i); casas.push(g); const t = box(w, h, 9, 0, h / 2, -4.6); t.rotateY(ry); t.translate(x0 + dx * i, 0, z0 + dz * i); tel.push(t); } };
  fila(-60, -96, 12.2, 0, 11, 0); fila(-60, 96, 12.2, 0, 11, Math.PI); fila(-78, -84, 0, 12.2, 15, Math.PI / 2); fila(78, -84, 0, 12.2, 15, -Math.PI / 2); add(junta(casas), casaM, 0, -0.1, 0, false); add(junta(tel), std(0x8d6a52, 1), 0, -0.1, 0, false);
  { const g = new THREE.CylinderGeometry(70, 330, 100, 90, 24); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)); const k = 1 + 0.08 * Math.sin(a * 7) + 0.05 * Math.sin(a * 17 + p.getY(i) * 0.05); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } g.computeVertexNormals(); const m = add(g, hillMat(true), 60, 42, -560, false); (m.material as THREE.MeshStandardMaterial).fog = true; }

  // ---------- festa ----------
  const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute([-0.26, 0, 0, 0.26, 0, 0, 0.26, -0.6, 0, -0.26, 0, 0, 0.26, -0.6, 0, 0, -0.4, 0, -0.26, 0, 0, 0, -0.4, 0, -0.26, -0.6, 0], 3)); const bnd: THREE.Matrix4[] = [], fio2: number[] = []; for (let z = -50; z <= 60; z += 6) { for (let i = 0; i < 26; i++) { const u = (i + 0.5) / 26; bnd.push(new THREE.Matrix4().makeTranslation(-10.4 + u * 20.8, 7 - Math.sin(u * Math.PI) * 1.1, z + (i % 2) * 0.02)); } for (let i = 0; i < 12; i++) [i, i + 1].forEach((q) => fio2.push(-10.4 + (q / 12) * 20.8, 7 - Math.sin((q / 12) * Math.PI) * 1.1, z)); }
  const bandeiras = inst(bg, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, color: 0xb9b9c4 }), bnd, [0x0a3dff, 0xff7a1a, 0xffc83d, 0x17a56b, 0xe5336b].map((c) => new THREE.Color(c)), false); const fl = new THREE.BufferGeometry(); fl.setAttribute('position', new THREE.Float32BufferAttribute(fio2, 3)); const fios = new THREE.LineSegments(fl, new THREE.LineBasicMaterial({ color: 0x222228 })); scene.add(fios);
  const fogo = new THREE.Group(); fogo.position.set(0, 0, -32); scene.add(fogo); { const l: THREE.BufferGeometry[] = []; for (let y = 0; y < 5; y++) for (const k of [-1, 1]) { const g = cyl(0.14, 0.14, 2.2 - y * 0.2, 0, 0, 0, 8); g.rotateZ(Math.PI / 2); g.translate(0, 0.15 + y * 0.27, k * (0.85 - y * 0.08)); if (y % 2) g.rotateY(Math.PI / 2); l.push(g); } const o = new THREE.Mesh(junta(l), std(0x6b4326, 1)); fogo.add(o); }
  const chama = Array.from({ length: 7 }, (_, i) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: i % 2 ? 0xff8a1f : 0xffc13a, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false })); s.userData.o = i / 7; fogo.add(s); return s; }); const fl2 = new THREE.PointLight(0xff8a3a, 60, 24, 1.6); fl2.position.y = 2; fogo.add(fl2);
  const NF = hi ? 90 : 40, fogos = Array.from({ length: 3 }, (_, k) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(NF * 3), 3)); const dir = Array.from({ length: NF }, () => new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize().multiplyScalar(9 + rnd() * 9)); const m = new THREE.PointsMaterial({ map: glow, size: 2.4, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }); const o = new THREE.Points(g, m); o.frustumCulled = false; o.visible = false; scene.add(o); return { g, dir, m, o, k }; });
  let nivel = -1; const on = (i: number) => nivel > i;
  const festa = (n: number) => { const q = FESTA.filter((x) => n >= x.n).length; if (q === nivel) return; nivel = q; const luz = on(0); lampM.color.setHex(luz ? 0xfff0d0 : 0x4a4a50); poca.opacity = luz ? 0.5 : 0; halo.opacity = luz ? 0.75 : 0; hem.intensity = luz ? 1.7 : 1.35; bandeiras.visible = fios.visible = on(1); barracas.visible = on(2); telaoM.color.setHex(on(3) ? 0xffffff : 0x3a3a44); feixes.forEach((x) => { x.visible = on(3); }); feixe.opacity = 0.5; fogo.visible = on(4); };
  festa(0); obst.push({ x: 0, z: -32, r: 1.6 });
  return { obst, festa, update(t, px, pz2) {
    dome.position.set(px, 0, pz2); lua.target.position.set(px, 0, pz2); lua.position.set(px - 34, 62, pz2 + 30);
    if (on(0)) { const o = pp.map(([x, z]) => ({ x: x + (x > 0 ? -1.1 : 1.1), z, d: (x - px) ** 2 + (z - pz2) ** 2 })).sort((a, b) => a.d - b.d); perto.forEach((l, i) => { l.position.set(o[i].x, 5.9, o[i].z); l.intensity = 95 * Math.max(0, 1 - o[i].d / 700); }); } else perto.forEach((l) => { l.intensity = 0; });
    if (on(3)) feixes.forEach((x, i) => { x.rotation.x = -0.55 + Math.sin(t * 0.9 + i) * 0.3; x.rotation.z = Math.sin(t * 0.7 + i * 1.7) * 0.5; });
    if (on(4)) { chama.forEach((s) => { const u = (t * 1.1 + s.userData.o) % 1; s.position.set(Math.sin(t * 7 + s.userData.o * 20) * 0.25, 0.9 + u * 2.4, 0); const k = 2.4 * (1 - u) + 0.3; s.scale.set(k, k * 1.5, 1); }); fl2.intensity = 55 + Math.sin(t * 17) * 12; }
    fogos.forEach((q) => { if (!on(5)) { q.o.visible = false; return; } const c = (t + q.k * 2.3) % 7, u = c / 2.2; q.o.visible = u < 1; if (u >= 1) return; const id = Math.floor((t + q.k * 2.3) / 7) + q.k * 31; q.o.position.set(((id * 37) % 60) - 30, 34 + (id * 13) % 14, -95); q.m.color.setHSL((id * 0.37) % 1, 0.9, 0.6); q.m.opacity = 1 - u; const p = q.g.attributes.position as THREE.BufferAttribute; const e = 1 - Math.pow(1 - u, 3); q.dir.forEach((d, i) => p.setXYZ(i, d.x * e, d.y * e - u * u * 5, d.z * e)); p.needsUpdate = true; });
  } };
}
