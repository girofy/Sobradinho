// Visual realista sem baixar nada: céu, água, asfalto, pedra e terra são calculados UMA vez na placa de vídeo do aparelho
// e viram textura. Depois disso custam o mesmo que uma imagem comum.
import * as THREE from 'three';

export const SUN_DIR = new THREE.Vector3(-0.40, 0.13, -0.9).normalize();
/** De onde vem a luz que desenha sombra: por trás e pela esquerda, pra boi e vaqueiro ficarem claros mesmo com o sol na frente. */
export const KEY_DIR = new THREE.Vector3(-0.62, 0.55, 0.42).normalize();
export const HORIZON = 0x9fb4cf;

const NOISE = `
float h21(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float vn(vec2 p,float per){ vec2 i=floor(p), f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.);
  return mix(mix(h21(mod(i,per)),h21(mod(i+vec2(1,0),per)),f.x),mix(h21(mod(i+vec2(0,1),per)),h21(mod(i+vec2(1,1),per)),f.x),f.y); }
float fbm(vec2 uv,float per){ float s=0.,a=.5; for(int i=0;i<6;i++){ s+=a*vn(uv*per+float(i)*per,per); a*=.5; per*=2.; } return s; }
// pedrinhas/lajes: x = distância até a borda, y = distância ao centro, z = sorteio da pedra
vec3 vor(vec2 uv,float per){ vec2 p=uv*per,i=floor(p),f=fract(p); float a=9.,b=9.,id=0.;
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y),c=mod(i+g,per); vec2 o=vec2(h21(c),h21(c+71.7)); float d=length(g+o-f); if(d<a){b=a;a=d;id=h21(c+13.1);} else if(d<b) b=d; }
  return vec3(b-a,a,id); }
`;

function pass(renderer: THREE.WebGLRenderer, frag: string, w: number, h: number, half: boolean, srgb: boolean, uniforms: Record<string, THREE.IUniform> = {}): THREE.Texture {
  const rt = new THREE.WebGLRenderTarget(w, h, { type: half ? THREE.HalfFloatType : THREE.UnsignedByteType, colorSpace: srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: Math.min(8, renderer.capabilities.getMaxAnisotropy()) }); // o jeito de repetir TEM que ir aqui: depois de desenhada, a textura não aceita mudança
  const mat = new THREE.ShaderMaterial({ uniforms, depthTest: false, depthWrite: false, toneMapped: false, vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: `precision highp float; varying vec2 vUv;\n${NOISE}\n${frag}` });
  const sc = new THREE.Scene(); const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat); q.frustumCulled = false; sc.add(q);
  const old = renderer.getRenderTarget(); renderer.setRenderTarget(rt); renderer.render(sc, new THREE.Camera()); renderer.setRenderTarget(old);
  q.geometry.dispose(); mat.dispose();
  return rt.texture;
}
export interface Surf { map: THREE.Texture; normalMap: THREE.Texture }
/** surf(uv) devolve cor (linear) + altura; a mesma função gera a cor e o relevo. */
export function surface(r: THREE.WebGLRenderer, surf: string, w: number, h: number, bump: number, aspect = 1): Surf {
  const map = pass(r, `${surf}\nvoid main(){ gl_FragColor=vec4(surf(vUv).rgb,1.); }`, w, h, false, true);
  const normalMap = pass(r, `${surf}\nvoid main(){ vec2 e=vec2(1./${w}.,1./${h}.); float a=surf(vUv).a,b=surf(vUv+vec2(e.x,0.)).a,c=surf(vUv+vec2(0.,e.y)).a;
    vec3 n=normalize(vec3((a-b)*${bump.toFixed(1)},(a-c)*${(bump * aspect).toFixed(1)},1.)); gl_FragColor=vec4(n*.5+.5,1.); }`, w, h, false, false);
  return { map, normalMap };
}

const ASPHALT = (conc: boolean) => `
vec4 surf(vec2 uv){
  vec3 g=vor(uv*vec2(1.,2.),${conc ? '260.' : '380.'}); float big=fbm(uv,3.), fine=fbm(uv,64.);
  float grain=smoothstep(.0,.35,g.x);
  vec3 c=${conc ? 'mix(vec3(.20,.185,.165),vec3(.31,.285,.25),big)' : 'mix(vec3(.045,.046,.052),vec3(.105,.103,.104),big)'};
  c*=mix(${conc ? '.9,1.08' : '.62,1.5'},g.z)*mix(.75,1.,grain); c*=.82+.36*fine;
  float trilha=exp(-pow((abs(abs(uv.x-.5)-.25)-.07)*22.,2.)); c*=1.-trilha*.22;           // marca de pneu
  float oleo=smoothstep(.62,.8,fbm(uv+3.7,5.)); c*=1.-oleo*.3;
  float cr=abs(fbm(uv+.31,4.)-.5+.06*(fbm(uv,24.)-.5)); float fenda=(1.-smoothstep(.0,.0045,cr))*smoothstep(.45,.6,fbm(uv+7.1,3.));
  c=mix(c,vec3(.012),fenda*.85);
  float h=grain*.35+fine*.3-fenda*1.2;
  ${conc ? 'float j=min(fract(uv.y*4.),1.-fract(uv.y*4.)); float jt=1.-smoothstep(.004,.012,j); c=mix(c,vec3(.05,.045,.04),jt*.8); h-=jt;' : ''}
  float gasto=smoothstep(.30,.52,fbm(uv+1.3,22.)+.13);
  float bd=smoothstep(.0075,.006,abs(uv.x-.028))+smoothstep(.0075,.006,abs(uv.x-.972));
  float eixo=${conc ? 'smoothstep(.0075,.006,abs(uv.x-.5))*step(fract(uv.y*3.),.45)' : 'smoothstep(.0055,.0045,abs(abs(uv.x-.5)-.011))'};
  c=mix(c,vec3(.66,.64,.58),clamp(bd,0.,1.)*gasto*.92); c=mix(c,vec3(.72,.40,.035),eixo*gasto*.95);
  return vec4(c,h);
}`;
const ROCKS = `
vec4 surf(vec2 uv){ vec3 a=vor(uv+.010*fbm(uv,9.),30.), b=vor(uv+.4,70.); float n=fbm(uv,40.);
  float s=smoothstep(.0,.22,a.x); vec3 c=mix(vec3(.20,.17,.145),vec3(.50,.44,.37),a.z)*(.7+.6*n);
  vec3 d=mix(vec3(.12,.09,.07),vec3(.28,.23,.18),b.z)*smoothstep(0.,.2,b.x);
  c=mix(d*.55,c,s); return vec4(c,s*(1.1-a.y*.7)+n*.16); }`;
const SOIL = `
vec4 surf(vec2 uv){ float b=fbm(uv,4.), f=fbm(uv,48.); vec3 p=vor(uv,70.);
  vec3 c=mix(vec3(.31,.185,.105),vec3(.47,.33,.20),b)*(.72+.55*f);
  float verde=smoothstep(.50,.66,fbm(uv+.7,7.)+.10*(f-.5)); c=mix(c,mix(vec3(.10,.115,.035),vec3(.21,.19,.07),f),verde*.85);
  float ped=step(.86,p.z)*smoothstep(.55,.2,p.y); c=mix(c,vec3(.44,.38,.31),ped);
  return vec4(c,f*.5+ped*.5+verde*vn(uv*190.,190.)*.7); }`;
const CONCRETE = `
vec4 surf(vec2 uv){ float n=fbm(uv,6.), f=fbm(uv,60.); vec3 c=mix(vec3(.30,.265,.225),vec3(.47,.42,.36),n)*(.86+.28*f);
  float esc=smoothstep(.48,.78,fbm(vec2(uv.x,uv.y*.12),24.)); c*=1.-esc*.42;
  vec2 q=fract(uv*vec2(2.,3.)); float j=min(min(q.x,1.-q.x),min(q.y,1.-q.y)); float jt=1.-smoothstep(.004,.014,j); c*=1.-jt*.45;
  return vec4(c,f*.3-jt); }`;
const ROOF = `
vec4 surf(vec2 uv){ float n=fbm(uv,8.); vec2 q=fract(uv*vec2(4.,8.)); float j=min(min(q.x,1.-q.x),min(q.y,1.-q.y)); float jt=1.-smoothstep(.01,.03,j);
  float id=h21(floor(uv*vec2(4.,8.))); vec3 c=vec3(.60,.59,.57)*(.84+.16*id)*(.72+.5*n); c*=1.-jt*.5; return vec4(c,-jt+n*.1); }`;

export interface Surfaces { asphalt: Surf; concrete: Surf; rock: Surf; soil: Surf; wall: Surf; roof: Surf; waves: THREE.Texture }
export function bakeSurfaces(r: THREE.WebGLRenderer, hi: boolean): Surfaces {
  const S = hi ? 1024 : 512;
  return {
    asphalt: surface(r, ASPHALT(false), S, S * 2, 3.2, 1), concrete: surface(r, ASPHALT(true), S, S, 2.4, 1), rock: surface(r, ROCKS, S, S, 9), soil: surface(r, SOIL, S, S, 3.4),
    wall: surface(r, CONCRETE, 512, 512, 2.2), roof: surface(r, ROOF, 512, 512, 2),
    waves: pass(r, `float hh(vec2 u){ return fbm(u,9.)*.7+fbm(u+.37,23.)*.42; } void main(){ float e=1./512.; float a=hh(vUv); vec3 n=normalize(vec3((a-hh(vUv+vec2(e,0.)))*16.,(a-hh(vUv+vec2(0.,e)))*16.,1.)); gl_FragColor=vec4(n*.5+.5,1.); }`, 512, 512, false, false),
  };
}

/** Fim de tarde do sertão: laranja perto do sol, rosa no meio, azul em cima, nuvem acesa por baixo. */
const SKY = `
uniform vec3 uSun; uniform float uNoite;
vec3 sky(vec3 d){
  float y=max(d.y,0.), m=max(dot(d,uSun),0.); vec2 hd=normalize(d.xz+1e-5), hs=normalize(uSun.xz); float side=.5+.5*dot(hd,hs);
  float q=pow(side,13.);
  vec3 hor=mix(vec3(.27,.41,.64),vec3(1.05,.36,.055),q), mid=mix(vec3(.052,.19,.56),vec3(.50,.19,.13),q*.85), top=vec3(.012,.066,.32);
  vec3 c=mix(hor,mid,smoothstep(0.,.20,y)); c=mix(c,top,smoothstep(.10,.62,y));
  c+=vec3(1.,.46,.10)*pow(m,26.)*.55;
  vec2 p=d.xz/(d.y+.10);
  float w=fbm(p*vec2(.030,.055)+.2,16.)-.5; float n=fbm(p*vec2(.030,.062)+w*.05+.13,12.), n2=fbm(p*vec2(.030,.062)+w*.05+.13+hs*.012,12.);
  float dens=smoothstep(.54,.68,n)*smoothstep(.02,.10,d.y); float lit=clamp((n-n2)*9.+.6,0.,1.);
  vec3 sombra=mix(vec3(.17,.23,.40),vec3(.34,.13,.14),q), luz=mix(vec3(.84,.62,.57),vec3(1.5,.52,.15),q);
  c=mix(c,mix(sombra,luz,lit),dens*.92);
  float ci=smoothstep(.56,.84,fbm(p*vec2(.012,.09)+.6,20.))*smoothstep(.10,.3,d.y); c=mix(c,mix(vec3(.52,.46,.56),vec3(1.1,.42,.16),q),ci*.4*(1.-dens));
  if(uNoite>0.){ vec3 nt=mix(vec3(.030,.045,.13),vec3(.006,.012,.050),smoothstep(0.,.5,y)); nt+=mix(vec3(.10,.05,.10),vec3(.62,.20,.07),pow(side,3.))*exp(-y*7.); nt=mix(nt,nt*.55+c*vec3(.05,.05,.10),dens);
    vec2 su=vec2(atan(d.z,d.x)*160.,asin(clamp(d.y,-1.,1.))*160.); vec2 si=floor(su), sf=fract(su)-.5; float es=step(.9965,h21(si+9.))*smoothstep(.34,.0,length(sf))*smoothstep(.12,.4,y)*(1.-dens); nt+=vec3(.9,.95,1.1)*es*1.6; c=mix(c,nt*.42,uNoite); }
  return c;
}`;
export function bakeSky(r: THREE.WebGLRenderer, hi: boolean, noite = false): THREE.Texture {
  const half = !!(r.extensions.has('EXT_color_buffer_float') || r.extensions.has('EXT_color_buffer_half_float'));
  const t = pass(r, `${SKY}\nvoid main(){ float th=(vUv.y-.5)*3.14159265, ph=(vUv.x-.5)*6.2831853; vec3 d=vec3(cos(th)*cos(ph),sin(th),cos(th)*sin(ph)); vec3 c=sky(normalize(d));
    float dia=1.-uNoite;
    if(d.y<0.) c=mix(c,vec3(.20,.14,.13),smoothstep(0.,-.25,d.y));
    float m=dot(normalize(d),uSun); c+=dia*(vec3(9.,5.2,2.2)*smoothstep(.99955,.9998,m)+vec3(1.4,.7,.25)*pow(max(m,0.),420.)); gl_FragColor=vec4(c,1.); }`, hi ? 4096 : 2048, hi ? 2048 : 1024, half, false, { uSun: { value: SUN_DIR }, uNoite: { value: noite ? 1 : 0 } });
  t.mapping = THREE.EquirectangularReflectionMapping;
  return t;
}
const EQUI = 'vec2 equi(vec3 d){ return vec2(atan(d.z,d.x)*.15915494+.5, asin(clamp(d.y,-1.,1.))*.31830989+.5); }';
export function skyDome(sky: THREE.Texture): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.SphereGeometry(5200, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { uSky: { value: sky } },
    vertexShader: 'varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform sampler2D uSky; varying vec3 vD; ${EQUI}\nvoid main(){ gl_FragColor=vec4(textureLod(uSky,equi(normalize(vD)),0.).rgb,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` }));
  m.renderOrder = -10; m.frustumCulled = false; return m;
}
/** Água que reflete o céu de verdade, com brilho do sol. No horizonte ela se desfaz na cor do céu. */
export function waterMat(sky: THREE.Texture, waves: THREE.Texture, deep: number, scale: number, rough: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uSky: { value: sky }, uW: { value: waves }, uT: { value: 0 }, uSun: { value: SUN_DIR }, uDeep: { value: new THREE.Color(deep) }, uS: { value: scale }, uR: { value: rough } },
    vertexShader: 'varying vec3 vP; void main(){ vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: `uniform sampler2D uSky,uW; uniform float uT,uS,uR; uniform vec3 uSun,uDeep; varying vec3 vP; ${EQUI}
    void main(){ vec3 V=vP-cameraPosition; float dist=length(V); V/=dist; vec2 p=vP.xz*uS;
      vec3 n=texture2D(uW,p+uT*vec2(.010,.016)).xyz+texture2D(uW,p*2.7-uT*vec2(.022,.013)).xyz+texture2D(uW,p*.23+uT*.003).xyz-1.5;
      float k=uR*mix(1.,.22,smoothstep(60.,1500.,dist)); vec3 N=normalize(vec3(n.x*k,1.,n.y*k));
      vec3 R=reflect(V,N); R.y=abs(R.y); float F=.03+.80*pow(1.-max(dot(-V,N),0.),4.); 
      vec3 refl=textureLod(uSky,equi(normalize(R)),1.5+dist*.0008).rgb;
      vec3 c=mix(uDeep*(.75+.5*n.x),refl,clamp(F,0.,1.)); c+=vec3(3.2,1.7,.7)*pow(max(dot(R,uSun),0.),260.);
      vec3 hz=textureLod(uSky,equi(normalize(vec3(V.x,.012,V.z))),3.).rgb; c=mix(c,hz,smoothstep(900.,4200.,dist)*.92);
      gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` });
}

/** Quebra a repetição da textura no chão: mancha grande por posição no mundo. */
export function macro(m: THREE.Material, amt = 0.5) {
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vMw;').replace('#include <fog_vertex>', '#include <fog_vertex>\nvMw=(modelMatrix*vec4(transformed,1.)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vMw;\n${NOISE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n{ float a=vn(vMw.xz*.021,9999.),b=vn(vMw.xz*.0061+9.,9999.); diffuseColor.rgb*=mix(${(1 - amt * 0.6).toFixed(2)},${(1 + amt * 0.6).toFixed(2)},a*.5+b*.5); }`);
  };
  m.customProgramCacheKey = () => 'macro' + amt;
}
/** Morro: pedra nas quedas, mato seco onde é mais plano, tudo calculado por posição. */
export function hillMat(far: boolean): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vMw; varying vec3 vMn;').replace('#include <fog_vertex>', '#include <fog_vertex>\nvMw=(modelMatrix*vec4(transformed,1.)).xyz; vMn=normal;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vMw; varying vec3 vMn;\n${NOISE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      { float e=${far ? '.004' : '.011'}; vec3 w=abs(normalize(vMn)); w/=w.x+w.y+w.z; vec3 P=vMw*e;
        float a=fbm(P.xz,1.+0.)*w.y+fbm(P.zy,1.)*w.x+fbm(P.xy,1.)*w.z; vec3 Q=vMw*.045; float g=vn(Q.xz*9.,9999.)*w.y+vn(Q.zy*9.,9999.)*w.x+vn(Q.xy*9.,9999.)*w.z; float f=vn(Q.xz*3.+7.,9999.)*w.y+vn(Q.zy*3.+7.,9999.)*w.x+vn(Q.xy*3.+7.,9999.)*w.z;
        float cam=vn(vec2(vMw.y*.10+a*5.,3.),9999.);
        vec3 pedra=mix(vec3(.15,.105,.08),vec3(.42,.30,.21),cam*.6+f*.4), mato=mix(vec3(.050,.060,.026),vec3(.155,.150,.065),g*.6+f*.4);
        float v=smoothstep(.34,.52,normalize(vMn).y+(a-.5)*.5+(f-.5)*.3); vec3 c=mix(pedra,mato,v); c*=.65+.7*g; diffuseColor.rgb=c; }`);
  };
  m.customProgramCacheKey = () => 'morro' + far;
  return m;
}

// ---------- mato ----------
function leafTex(kind: 'folha' | 'seco' | 'capim', rnd: () => number): THREE.CanvasTexture {
  const W = 256, c = document.createElement('canvas'); c.width = c.height = W; const x = c.getContext('2d')!; x.lineCap = 'round';
  const seg = (ax: number, ay: number, a: number, len: number, w: number, d: number) => {
    const bx = ax + Math.cos(a) * len, by = ay + Math.sin(a) * len; x.strokeStyle = kind === 'seco' ? `hsl(26,16%,${30 + rnd() * 16}%)` : `hsl(28,24%,${18 + rnd() * 10}%)`; x.lineWidth = w; x.beginPath(); x.moveTo(ax, ay); x.lineTo(bx, by); x.stroke();
    if (d <= 0) return; const n = d > 3 ? 3 : 2; for (let i = 0; i < n; i++) seg(bx, by, a + (rnd() - 0.5) * 1.5, len * (0.68 + rnd() * 0.18), w * 0.64, d - 1);
    if (kind === 'folha' && d < 4) for (let i = 0; i < 9; i++) { const lx = bx + (rnd() - 0.5) * 46, ly = by + (rnd() - 0.5) * 38; const l = 20 + (1 - ly / W) * 22 + rnd() * 10; x.fillStyle = `hsl(${62 + rnd() * 26},${34 + rnd() * 20}%,${l}%)`; x.beginPath(); x.ellipse(lx, ly, 2.4 + rnd() * 3, 1.4 + rnd() * 1.6, rnd() * 3, 0, 7); x.fill(); }
  };
  if (kind === 'capim') for (let i = 0; i < 90; i++) { const bx = W / 2 + (rnd() - 0.5) * 120, h = 90 + rnd() * 140, l = (rnd() - 0.5) * 130; x.strokeStyle = `hsl(${40 + rnd() * 16},${38 + rnd() * 20}%,${30 + rnd() * 28}%)`; x.lineWidth = 1.5 + rnd() * 2; x.beginPath(); x.moveTo(bx, W); x.quadraticCurveTo(bx + l * 0.2, W - h * 0.6, bx + l, W - h); x.stroke(); }
  else for (let i = 0; i < 6; i++) seg(W / 2 + (rnd() - 0.5) * 24, W, -Math.PI / 2 + (rnd() - 0.5) * 1.5, 46 + rnd() * 14, 5, 5);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
/** 3 folhas cruzadas com a base no chão. As normais apontam pra cima: a luz fica macia, como numa moita. */
export function tuft(w: number, h: number, n = 3): THREE.BufferGeometry {
  const pos: number[] = [], uv: number[] = [], nor: number[] = [], idx: number[] = [];
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI, cx = Math.cos(a) * w / 2, cz = Math.sin(a) * w / 2, b = pos.length / 3; pos.push(-cx, 0, -cz, cx, 0, cz, cx, h, cz, -cx, h, -cz); uv.push(0, 0, 1, 0, 1, 1, 0, 1); for (let k = 0; k < 4; k++) nor.push(0, 1, 0); idx.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); return g;
}
export function plantMats(rnd: () => number) {
  const mk = (k: 'folha' | 'seco' | 'capim') => new THREE.MeshStandardMaterial({ map: leafTex(k, rnd), alphaTest: 0.35, side: THREE.DoubleSide, roughness: 1, envMapIntensity: 0.7 });
  return { folha: mk('folha'), seco: mk('seco'), capim: mk('capim') };
}
/** Mandacaru: gomos de verdade e braços que sobem. */
export function mandacaru(): THREE.BufferGeometry[] {
  const col = (r: number, h: number, x: number, y: number) => { const g = new THREE.CylinderGeometry(r * 0.82, r, h, 16, 3); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)); const k = Math.hypot(p.getX(i), p.getZ(i)) < 0.001 ? 1 : 1 + 0.2 * Math.cos(a * 8); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } g.translate(x, y + h / 2, 0); g.computeVertexNormals(); return g; };
  return [col(0.24, 4.2, 0, 0), col(0.17, 2.2, 0.75, 1.9), col(0.16, 1.7, -0.68, 2.5), col(0.13, 1.1, 0.42, 3.1)].map((g) => g.toNonIndexed());
}
