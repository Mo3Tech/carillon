// Machines du Carillon : porcelaine, laiton et cœur incandescent. Silhouettes toutes dérivées d'instruments à percussion.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ivory, painted, bossGlaze, blue, brass, dark } from './porcelain.js';
import { veil, time } from './shading.js';
export { makeGun } from './guns.js';

const coreColor = new THREE.Color(3, 1.15, 0.3);

const lathe = (pts, seg = 26) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg);
const bellGeo = lathe([[0, 1], [0.24, 0.97], [0.42, 0.84], [0.5, 0.6], [0.56, 0.32], [0.7, 0.1], [0.86, 0], [0.8, -0.03], [0.62, 0.1], [0.46, 0.35]]);
const domeGeo = new THREE.SphereGeometry(1, 24, 14, 0, 6.2832, 0, 1.5);
const sph = new THREE.SphereGeometry(1, 18, 12); const cyl = new THREE.CylinderGeometry(1, 1, 1, 12); const tor = new THREE.TorusGeometry(1, 0.08, 8, 36);

function add(parent, geo, mat, [x, y, z], [sx, sy, sz], rot) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); if (rot) m.rotation.set(...rot); m.castShadow = true; parent.add(m); return m;
}

// Halo additif autour d'un cœur incandescent.
const glowMap = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.3, 'rgba(255,255,255,.32)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
function aura(parent, x, y, z, size) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowMap, color: new THREE.Color(0.8, 0.3, 0.07), transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending })); s.position.set(x, y, z); s.scale.setScalar(size); s.userData.size = size; parent.add(s); return s; }
const torus = (r, t) => new THREE.TorusGeometry(r, t, 8, 40);
const limb = new THREE.CapsuleGeometry(1, 1, 4, 10); // longueur utile 1, rayon 1 avant mise à l'échelle
// Segment articulé : relie deux points du repère parent.
function strut(parent, a, b, r, mat) { const A = new THREE.Vector3(...a); const v = new THREE.Vector3(...b).sub(A); const m = add(parent, cyl, mat, A.clone().addScaledVector(v, 0.5).toArray(), [r, v.length(), r]); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize()); return m; }

// Les pièces fixes d'un même groupe sont fusionnées par matière : des centaines de rendus en moins.
function fuse(root, keep) {
  const groups = []; root.traverse((o) => { if (!o.isMesh && !o.isSprite) groups.push(o); });
  for (const g of groups) {
    const lots = new Map(); for (const m of g.children) if (m.isMesh && !m.children.length && !keep.has(m)) { if (!lots.has(m.material)) lots.set(m.material, []); lots.get(m.material).push(m); }
    for (const [material, list] of lots) { const parts = list.map((m) => { m.updateMatrix(); const k = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone(); return k.applyMatrix4(m.matrix); }); for (const m of list) m.removeFromParent(); const f = new THREE.Mesh(mergeGeometries(parts), material); f.castShadow = true; g.add(f); }
  }
}

// Chaque modèle est construit une fois, puis cloné avec ses propres matières animées.
const prototypes = new Map();
function instance(key, build) {
  if (!prototypes.has(key)) { const root = build(); const refs = { ...root.userData }; root.userData = {}; fuse(root, new Set(Object.values(refs).flat().filter((v) => v?.isObject3D))); prototypes.set(key, { root, refs }); }
  const { root, refs } = prototypes.get(key); const copy = root.clone(true); const twin = new Map(); const from = []; const to = []; root.traverse((o) => from.push(o)); copy.traverse((o) => to.push(o)); 
  // Three.js recopie l'orientation sous une forme équivalente ; on garde les angles d'origine, que l'animation modifie un par un.
  from.forEach((o, i) => { twin.set(o, to[i]); to[i].rotation.copy(o.rotation); });
  const own = new Map(); copy.traverse((o) => { const m = o.material; if (m && (m === refs.core || o.isSprite || m.isShaderMaterial)) { if (!own.has(m)) own.set(m, m.clone()); o.material = own.get(m); if (o.material.uniforms?.uTime) o.material.uniforms.uTime = time; } });
  const swap = (v) => (v?.isObject3D ? twin.get(v) : Array.isArray(v) ? v.map(swap) : own.get(v) ?? v); copy.userData = Object.fromEntries(Object.entries(refs).map(([k, v]) => [k, swap(v)])); return copy;
}
export const makeModel = (type) => instance(type, () => buildModel(type));
export const makeResonator = () => instance('resonator', buildResonator);
export const makeBoss = () => { bossGlaze.emissiveIntensity = 0; return instance('boss', buildBoss); };

function buildModel(type) {
  const g = new THREE.Group(); const core = new THREE.MeshBasicMaterial({ color: coreColor.clone() }); const u = g.userData; u.core = core; const legs = [];
  if (type === 'grelot') { // grelot roulant, fendu
    const b = new THREE.Group(); b.position.y = 0.46; g.add(b); u.roll = b;
    add(b, domeGeo, painted, [0, 0.03, 0], [0.46, 0.46, 0.46]); add(b, domeGeo, painted, [0, -0.03, 0], [0.46, 0.46, 0.46], [Math.PI, 0, 0]);
    add(b, sph, core, [0, 0, 0], [0.4, 0.4, 0.4]); for (const y of [-0.06, 0.06]) add(b, torus(0.458, 0.026), brass, [0, y, 0], [1, 1, 1], [Math.PI / 2, 0, 0]);
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; add(b, sph, brass, [Math.cos(a) * 0.475, 0, Math.sin(a) * 0.475], [0.035, 0.085, 0.035]); }
    for (const x of [-1, 1]) { add(b, sph, blue, [x * 0.46, 0, 0], [0.1, 0.17, 0.17]); add(b, torus(0.17, 0.02), brass, [x * 0.47, 0, 0], [1, 1, 1], [0, Math.PI / 2, 0]); add(b, sph, core, [x * 0.545, 0, 0], [0.03, 0.06, 0.06]); }
    u.aura = aura(g, 0, 0.46, 0, 1.9);
  } else if (type === 'timbre') { // cloche sur trois pattes, battant-canon
    const b = new THREE.Group(); b.position.y = 1.02; g.add(b); u.body = b;
    add(b, bellGeo, painted, [0, 0, 0], [0.62, 0.78, 0.62]); add(b, torus(0.535, 0.028), brass, [0, 0, 0], [1, 1, 1], [Math.PI / 2, 0, 0]); add(b, torus(0.3, 0.018), brass, [0, 0.6, 0], [1, 1, 1], [Math.PI / 2, 0, 0]); add(b, sph, core, [0, 0.08, 0], [0.28, 0.24, 0.28]);
    add(b, torus(0.1, 0.028), brass, [0, 0.88, 0], [1, 1.2, 1]); add(b, cyl, brass, [0, 0.78, 0], [0.09, 0.07, 0.09]);
    // Regard : fente cerclée de laiton, sous une visière
    add(b, sph, core, [0, 0.46, -0.3], [0.13, 0.05, 0.07]); add(b, torus(0.13, 0.02), brass, [0, 0.46, -0.325], [1, 0.48, 1], [-0.15, 0, 0]); add(b, sph, ivory, [0, 0.545, -0.31], [0.17, 0.03, 0.1], [0.3, 0, 0]);
    const gun = new THREE.Group(); gun.position.set(0.46, 0.12, -0.05); b.add(gun); u.gun = gun; const along = [Math.PI / 2, 0, 0]; add(gun, cyl, dark, [0, 0, 0.02], [0.11, 0.3, 0.11], along); add(gun, cyl, brass, [0, 0, -0.3], [0.055, 0.5, 0.055], along); for (const z of [-0.14, -0.28, -0.42]) add(gun, torus(0.068, 0.014), ivory, [0, 0, z], [1, 1, 1]); add(gun, lathe([[0.05, 0], [0.065, 0.06], [0.105, 0.13], [0.085, 0.13], [0.04, 0.02]], 18), brass, [0, 0, -0.52], [1, 1, 1], [-Math.PI / 2, 0, 0]); add(gun, sph, core, [0, 0, -0.56], [0.045, 0.045, 0.045]); add(gun, sph, ivory, [0, 0.03, 0.05], [0.13, 0.15, 0.2]);
    for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.52; const p = new THREE.Group(); p.position.set(Math.cos(a) * 0.2, 1.02, Math.sin(a) * 0.2); p.rotation.y = -a; g.add(p); add(p, sph, brass, [0.02, -0.03, 0], [0.09, 0.09, 0.09]); strut(p, [0.02, -0.03, 0], [0.42, -0.3, 0], 0.045, dark); strut(p, [0.1, 0.03, 0], [0.4, -0.2, 0], 0.018, brass); add(p, sph, painted, [0.42, -0.28, 0], [0.095, 0.11, 0.095]); strut(p, [0.43, -0.3, 0], [0.34, -0.99, 0], 0.03, brass); add(p, limb, ivory, [0.4, -0.6, 0], [0.05, 0.16, 0.05], [0, 0, -0.13]); add(p, sph, dark, [0.34, -0.985, 0], [0.07, 0.035, 0.07]); legs.push(p); }
    const sh = new THREE.Mesh(sph, veil([1.5, 0.7, 0.22], 0)); sh.scale.set(0.8, 1.12, 0.8); sh.position.y = 1.05; g.add(sh); u.shield = sh; u.aura = aura(b, 0, 0, 0, 1.7);
  } else if (type === 'gong') { // colosse derrière son disque
    const b = new THREE.Group(); b.position.y = 1.3; g.add(b); u.body = b;
    add(b, sph, painted, [0, 0.2, 0.15], [0.62, 0.78, 0.55]); add(b, sph, core, [0, 0.25, 0.62], [0.3, 0.36, 0.16]); add(b, torus(0.36, 0.05), brass, [0, 0.25, 0.64], [1, 1.16, 1]); for (const a of [-0.5, 0, 0.5]) strut(b, [-0.3, 0.25 + a * 0.6, 0.72], [0.3, 0.25 + a * 0.6, 0.72], 0.018, brass);
    add(b, bellGeo, painted, [0, 0.8, 0.05], [0.42, 0.4, 0.42]); add(b, torus(0.36, 0.022), brass, [0, 0.8, 0.05], [1, 1, 1], [Math.PI / 2, 0, 0]); add(b, sph, core, [0, 0.92, -0.18], [0.13, 0.05, 0.08]); add(b, sph, brass, [0, 1.22, 0.05], [0.07, 0.07, 0.07]);
    for (const x of [-1, 1]) { add(b, sph, blue, [x * 0.6, 0.5, 0.08], [0.24, 0.2, 0.26]); add(b, torus(0.21, 0.022), brass, [x * 0.62, 0.5, 0.08], [1, 1, 1], [0, Math.PI / 2, 0]); strut(b, [x * 0.64, 0.42, 0.05], [x * 0.7, 0.05, -0.3], 0.08, dark); strut(b, [x * 0.7, 0.05, -0.3], [x * 0.42, 0.02, -0.68], 0.07, brass); }
    const d = new THREE.Group(); d.position.set(0, 0, -0.75); b.add(d); u.disc = d;
    add(d, lathe([[0, 0.06], [0.24, 0.1], [0.3, 0.04], [0.72, 0.035], [0.78, 0.075], [0.98, 0.06], [1.08, 0.015], [1.08, -0.03], [0, -0.05]], 56), brass, [0, 0, 0], [1, 1, 1], [-Math.PI / 2, 0, 0]); add(d, torus(1.07, 0.045), ivory, [0, 0, 0], [1, 1, 1]);
    for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; add(d, sph, blue, [Math.cos(a) * 0.53, Math.sin(a) * 0.53, -0.045], [0.15, 0.055, 0.03], [0, 0, a]); add(d, sph, ivory, [Math.cos(a + 0.26) * 0.88, Math.sin(a + 0.26) * 0.88, -0.075], [0.035, 0.035, 0.02]); } add(d, sph, core, [0, 0, -0.1], [0.11, 0.11, 0.04]);
    for (const x of [-0.36, 0.36]) { const p = new THREE.Group(); p.position.set(x, 1, 0.12); g.add(p); add(p, sph, brass, [0, 0, 0], [0.17, 0.17, 0.17]); strut(p, [0, 0, 0], [0, -0.42, -0.06], 0.12, dark); add(p, sph, painted, [0, -0.42, -0.07], [0.16, 0.17, 0.17]); strut(p, [0, -0.42, -0.04], [0, -0.86, 0], 0.09, dark); add(p, limb, ivory, [0, -0.66, -0.03], [0.13, 0.13, 0.13]); add(p, sph, ivory, [0, -0.9, -0.08], [0.24, 0.12, 0.36]); add(p, sph, brass, [0, -0.92, -0.34], [0.15, 0.07, 0.12]); legs.push(p); }
    u.aura = aura(b, 0, 0.25, 0.75, 2);
  } else if (type === 'diapason') { // diapason volant
    const b = new THREE.Group(); g.add(b); u.body = b; u.tines = [];
    for (const x of [-0.26, 0.26]) { const t = new THREE.Group(); t.position.set(x, -0.35, 0); b.add(t); u.tines.push(t); add(t, lathe([[0, 0], [0.085, 0], [0.09, 0.2], [0.06, 0.7], [0.055, 1.2], [0, 1.25]], 14), ivory, [0, 0, 0], [1, 1, 1]); for (const y of [0.25, 0.8, 1.05]) add(t, torus(0.075, 0.014), y === 0.8 ? blue : brass, [0, y, 0], [1, 1, 1], [Math.PI / 2, 0, 0]); add(t, sph, brass, [0, 1.27, 0], [0.09, 0.09, 0.09]); add(t, sph, core, [0, 1.38, 0], [0.035, 0.05, 0.035]); }
    add(b, new THREE.TorusGeometry(0.26, 0.085, 10, 24, Math.PI), ivory, [0, -0.35, 0], [1, 0.9, 1], [0, 0, Math.PI]); add(b, lathe([[0, 0], [0.03, 0.02], [0.06, 0.3], [0.05, 0.42], [0.09, 0.5], [0.05, 0.56]], 14), brass, [0, -1.12, 0], [1, 1, 1]); add(b, sph, core, [0, 0.1, 0], [0.19, 0.19, 0.19]);
    u.gyro = new THREE.Group(); u.gyro.position.y = 0.1; b.add(u.gyro); add(u.gyro, torus(0.46, 0.028), blue, [0, 0, 0], [1, 1, 1], [Math.PI / 2, 0, 0]); add(u.gyro, torus(0.38, 0.018), brass, [0, 0, 0], [1, 1, 1], [Math.PI / 2, 0.5, 0]); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; add(u.gyro, sph, brass, [Math.cos(a) * 0.46, 0, Math.sin(a) * 0.46], [0.055, 0.055, 0.055]); } u.aura = aura(b, 0, 0.1, 0, 1.7);
  }
  u.legs = legs; return g;
}

function buildBoss() {
  const g = new THREE.Group(); const core = new THREE.MeshBasicMaterial({ color: coreColor.clone() }); const u = g.userData; u.core = core; const shell = new THREE.Group(); g.add(shell); u.shell = shell; u.glaze = bossGlaze;
  const profile = [[0, 1.02], [0.2, 1], [0.36, 0.93], [0.45, 0.8], [0.5, 0.62], [0.53, 0.44], [0.58, 0.28], [0.68, 0.12], [0.86, 0], [0.8, -0.03], [0.62, 0.1], [0.5, 0.3], [0.44, 0.6]];
  add(shell, lathe(profile, 72), bossGlaze, [0, -2.2, 0], [4.6, 6.2, 4.6]); for (const [y, r, t, m] of [[-2.2, 3.95, 0.16, brass], [-1.5, 3.2, 0.09, brass], [-0.45, 2.7, 0.13, blue], [1.7, 2.33, 0.1, brass], [2.75, 2.12, 0.12, blue], [3.55, 1.68, 0.08, brass]]) add(shell, torus(r, t), m, [0, y, 0], [1, 1, 1], [Math.PI / 2, 0, 0]);
  // Contreforts, regards et couronne
  for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; const p = new THREE.Group(); p.rotation.y = a; shell.add(p); strut(p, [2.78, -0.45, 0], [3.3, -1.5, 0], 0.09, brass); add(p, sph, blue, [2.62, 0.1, 0], [0.14, 0.42, 0.22]); add(p, sph, brass, [3.98, -2.2, 0], [0.16, 0.16, 0.16]); }
  for (let i = 0; i < 3; i++) { const p = new THREE.Group(); p.rotation.y = i * 2.094; shell.add(p); add(p, sph, core, [0, 1.05, -2.34], [0.5, 0.15, 0.2]); add(p, torus(0.52, 0.08), brass, [0, 1.05, -2.42], [1, 0.42, 1]); add(p, sph, ivory, [0, 1.38, -2.38], [0.66, 0.1, 0.34], [0.35, 0, 0]); }
  add(shell, torus(0.75, 0.17), brass, [0, 4.85, 0], [1, 1.15, 1]); add(shell, cyl, brass, [0, 4.15, 0], [0.55, 0.3, 0.55]); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; const c = add(shell, new THREE.ConeGeometry(0.16, 1.1, 8), brass, [Math.cos(a) * 1.25, 4.35, Math.sin(a) * 1.25], [1, 1, 1]); c.rotation.set(Math.sin(a) * 0.45, 0, -Math.cos(a) * 0.45); }
  // Battant suspendu : le point faible reste centré, seule la tige oscille.
  u.clapper = add(g, sph, core, [0, -2.3, 0], [1.05, 1.05, 1.05]); u.cage = new THREE.Group(); u.cage.position.y = -2.3; g.add(u.cage); for (let i = 0; i < 3; i++) add(u.cage, torus(1.14, 0.055), brass, [0, 0, 0], [1, 1, 1], [0, i * Math.PI / 3, 0]); add(g, cyl, brass, [0, -0.2, 0], [0.16, 2.4, 0.16]);
  u.halo = new THREE.Group(); u.halo.position.y = 0.4; g.add(u.halo); add(u.halo, torus(5.6, 0.2), brass, [0, 0, 0], [1, 1, 1]); add(u.halo, torus(5.15, 0.06), blue, [0, 0, 0], [1, 1, 1]); for (let i = 0; i < 24; i++) { const a = i * Math.PI / 12; add(u.halo, sph, i % 3 ? ivory : core, [Math.cos(a) * 5.6, Math.sin(a) * 5.6, 0], i % 3 ? [0.16, 0.16, 0.3] : [0.24, 0.24, 0.34]); }
  // Pétales de porcelaine : fermés autour de la jupe, écartés quand le battant est exposé.
  u.petals = Array.from({ length: 8 }, (_, i) => { const hinge = new THREE.Group(); hinge.rotation.y = i * Math.PI / 4; const p = new THREE.Group(); p.position.set(3.75, -1.9, 0); hinge.add(p); add(p, sph, painted, [0, -0.75, 0], [0.14, 1.05, 0.95]); add(p, torus(0.9, 0.06), brass, [0.05, -0.75, 0], [1, 1.12, 1], [0, Math.PI / 2, 0]); add(p, sph, core, [0.16, -0.75, 0], [0.05, 0.3, 0.14]); g.add(hinge); return p; });
  u.veil = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 28), veil([1.5, 0.6, 0.18], 0.6)); u.veil.scale.setScalar(5.5); g.add(u.veil); u.aura = aura(g, 0, -2.3, 0, 7); return g;
}

function buildResonator() {
  const g = new THREE.Group(); const core = new THREE.MeshBasicMaterial({ color: coreColor.clone() }); const u = g.userData; u.core = core;
  add(g, lathe([[0, 0.55], [0.5, 0.52], [0.62, 0.4], [0.85, 0.32], [0.95, 0.1], [0.95, 0]], 30), dark, [0, 0, 0], [1, 1, 1]); add(g, torus(0.88, 0.04), brass, [0, 0.3, 0], [1, 1, 1], [Math.PI / 2, 0, 0]);
  u.pipes = Array.from({ length: 6 }, (_, i) => { const a = i * Math.PI / 3; const h = 2.1 + (i % 2) * 0.6; const p = new THREE.Group(); p.position.set(Math.cos(a) * 0.62, 0.4, Math.sin(a) * 0.62); g.add(p); add(p, lathe([[0.1, 0], [0.13, 0.1], [0.11, 0.3], [0.11, h], [0.14, h + 0.05], [0.09, h + 0.05], [0.08, h - 0.3]], 14), painted, [0, 0, 0], [1, 1, 1]); add(p, torus(0.125, 0.02), brass, [0, h * 0.7, 0], [1, 1, 1], [Math.PI / 2, 0, 0]); return p; });
  add(g, sph, core, [0, 1.7, 0], [0.4, 0.68, 0.4]); u.ring = add(g, torus(0.8, 0.05), brass, [0, 2.1, 0], [1, 1, 1], [Math.PI / 2, 0, 0]); u.aura = aura(g, 0, 1.7, 0, 3.2); return g;
}
