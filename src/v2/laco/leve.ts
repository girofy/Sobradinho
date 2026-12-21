import * as THREE from 'three';

/** Celular é sempre modo leve: Android barato também tem 8 núcleos, então contar núcleo engana. */
export const ehCelular = () => window.matchMedia('(pointer: coarse)').matches || /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);

/** Celular: troca o material de cinema (PBR) por um simples, que custa uma fração por ponto da tela. */
const feitas = new WeakMap<THREE.Material, THREE.Material>();
export function leve(root: THREE.Object3D) { root.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; const f = (x: THREE.Material): THREE.Material => { const s = x as THREE.MeshStandardMaterial; if (!s.isMeshStandardMaterial) return x; let r = feitas.get(x); if (!r) { r = new THREE.MeshLambertMaterial({ color: s.color, map: s.map, emissive: s.emissive, emissiveMap: s.emissiveMap, emissiveIntensity: s.emissiveIntensity, side: s.side, alphaTest: s.alphaTest, transparent: s.transparent, opacity: s.opacity, vertexColors: s.vertexColors, depthWrite: s.depthWrite, name: s.name } as THREE.MeshLambertMaterialParameters); feitas.set(x, r); } return r; }; m.material = Array.isArray(m.material) ? m.material.map(f) : f(m.material); }); }
