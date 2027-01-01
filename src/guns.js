// Armes vues à la première personne : silhouettes extrudées, pièces mobiles, mains gantées.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { handled } from './shading.js';

const metal = (color, roughness, metalness) => handled(new THREE.MeshStandardMaterial({ color, roughness, metalness }));
const steel = metal(0x23272d, 0.42, 0.8); const pale = metal(0xb7b8b0, 0.45, 0.45); const rubber = metal(0x1b1c20, 0.85, 0.1); const brass = metal(0xc0903f, 0.3, 0.9);
const PAINT = { rivet: metal(0x35727d, 0.42, 0.35), percuteur: metal(0x9a472c, 0.42, 0.35), fracas: metal(0x7d7550, 0.5, 0.35) };
const lamp = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.14, 0.85, 0.95) }); const lens = new THREE.MeshStandardMaterial({ color: 0x0d2a33, roughness: 0.05, metalness: 0.9 });
const glove = metal(0x2f3a44, 0.8, 0.05); const suit = metal(0xc4562a, 0.8, 0.02);
export const armor = [glove, suit]; for (const m of armor) { m.emissive.setRGB(0.12, 0.75, 0.85); m.emissiveIntensity = 0; }

const put = (parent, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.receiveShadow = true; parent.add(m); return m; };
const block = (p, x, y, z, w, h, d, mat, r = 0.006) => put(p, new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w * 0.35, h * 0.35, d * 0.35)), mat, x, y, z);
const tube = (p, y, z0, z1, r, mat, x = 0, r2 = r) => put(p, new THREE.CylinderGeometry(r2, r, Math.abs(z1 - z0), 18), mat, x, y, (z0 + z1) / 2, -Math.PI / 2);
// Silhouette latérale [z, y] extrudée sur la largeur.
function plate(p, pts, width, mat, bevel = 0.006) {
  const s = new THREE.Shape(pts.map(([z, y]) => new THREE.Vector2(z, y)));
  return put(p, new THREE.ExtrudeGeometry(s, { depth: width - bevel * 2, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2 }).translate(0, 0, -(width - bevel * 2) / 2).rotateY(-Math.PI / 2), mat);
}
const capsule = (p, a, b, r, mat) => { const A = new THREE.Vector3(...a); const v = new THREE.Vector3(...b).sub(A); const m = put(p, new THREE.CapsuleGeometry(r, v.length(), 4, 10), mat); m.position.copy(A).addScaledVector(v, 0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize()); return m; };

function arm(p, wrist, elbow) {
  const a = new THREE.Vector3(...wrist); const v = new THREE.Vector3(...elbow).sub(a); const g = new THREE.Group(); g.position.copy(a); g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.clone().normalize()); p.add(g); const L = v.length();
  put(g, new THREE.LatheGeometry([[0.034, 0], [0.043, 0.03], [0.04, 0.06], [0.05, 0.14], [0.056, 0.2], [0.053, 0.24], [0.063, 0.34], [0.07, 0.5], [0.075, L]].map(([x, y]) => new THREE.Vector2(x, y)), 18), suit);
  put(g, new THREE.CylinderGeometry(0.047, 0.043, 0.035, 18), pale, 0, 0.045); put(g, new THREE.TorusGeometry(0.056, 0.006, 6, 20), rubber, 0, 0.225, 0, Math.PI / 2);
  // Plaque d'avant-bras et témoin lumineux
  for (const s of [-1, 1]) { const q = block(g, s * 0.03, 0.2, -0.05, 0.05, 0.2, 0.022, pale, 0.01); q.rotation.y = -s * 0.45; } block(g, 0, 0.2, -0.066, 0.012, 0.09, 0.006, lamp, 0.002);
}

function hands(g, support) {
  const all = new THREE.Group(); all.name = 'hands'; g.add(all); const right = new THREE.Group(); const left = new THREE.Group(); all.add(right, left);
  // Main droite sur la poignée
  block(right, 0.012, -0.12, 0.155, 0.062, 0.1, 0.06, glove, 0.02); for (let k = 0; k < 3; k++) { const y = -0.1 - k * 0.029; capsule(right, [0.036, y, 0.12], [0.02, y - 0.002, 0.088], 0.0145, glove); capsule(right, [0.02, y - 0.002, 0.088], [-0.024, y, 0.094], 0.0135, glove); } capsule(right, [0.038, -0.066, 0.12], [0.03, -0.062, 0.055], 0.0135, glove); capsule(right, [-0.026, -0.075, 0.15], [-0.034, -0.06, 0.09], 0.0145, glove); block(right, 0.045, -0.105, 0.155, 0.014, 0.06, 0.045, pale, 0.006); arm(right, [0.016, -0.15, 0.18], [0.2, -0.42, 0.75]);
  // Main gauche sous le fût
  const [y, z] = support; left.position.set(0, y, z); left.userData.rest = left.position.clone(); const palm = block(left, -0.006, -0.028, 0, 0.07, 0.034, 0.1, glove, 0.015); palm.rotation.z = 0.12; for (let k = 0; k < 4; k++) { const q = -0.04 + k * 0.027; capsule(left, [0.03, -0.024, q], [0.045, 0.006, q], 0.0135, glove); capsule(left, [0.045, 0.006, q], [0.036, 0.03, q], 0.012, glove); } capsule(left, [-0.036, -0.018, 0.02], [-0.044, 0.02, -0.016], 0.0145, glove); block(left, -0.008, -0.048, 0.004, 0.05, 0.012, 0.06, pale, 0.005); arm(left, [-0.03, -0.034, 0.045], [-0.4, -0.36, 0.66]);
  return left;
}

const BUILD = {
  rivet(g, u, paint) {
    plate(g, [[0.2, -0.055], [0.2, 0.045], [0.14, 0.072], [-0.18, 0.072], [-0.27, 0.05], [-0.29, 0.02], [-0.27, -0.045], [-0.1, -0.052], [0.06, -0.062]], 0.074, paint); plate(g, [[0.12, 0.04], [0.1, 0.055], [-0.14, 0.055], [-0.17, 0.02], [0.03, 0.005]], 0.086, pale, 0.004);
    plate(g, [[-0.27, 0.042], [-0.46, 0.034], [-0.5, 0.006], [-0.47, -0.034], [-0.27, -0.048]], 0.064, pale); for (let i = 0; i < 4; i++) block(g, 0, 0.012, -0.32 - i * 0.042, 0.07, 0.034, 0.016, steel, 0.004);
    plate(g, [[0.19, 0.035], [0.3, 0.03], [0.42, 0.036], [0.44, 0.02], [0.44, -0.09], [0.4, -0.1], [0.35, -0.04], [0.19, -0.03]], 0.05, rubber, 0.01); plate(g, [[0.075, -0.05], [0.15, -0.05], [0.2, -0.2], [0.125, -0.212]], 0.044, rubber, 0.01); capsule(g, [0, -0.1, 0.06], [0, -0.062, 0.01], 0.005, steel);
    tube(g, 0.02, -0.4, -0.72, 0.021, steel); tube(g, 0.02, -0.6, -0.725, 0.034, steel); for (const s of [-1, 1]) { const a = plate(g, [[0.17, -0.04], [0.15, 0.035], [-0.02, 0.03], [-0.06, -0.045]], 0.02, steel, 0.005); a.position.x = s * 0.044; for (const z of [0.12, 0]) put(g, new THREE.CylinderGeometry(0.008, 0.008, 0.012, 6), brass, s * 0.055, -0.005, z, 0, 0, Math.PI / 2); } for (let i = 0; i < 3; i++) tube(g, 0.02, -0.62 - i * 0.03, -0.632 - i * 0.03, 0.038, brass);
    block(g, 0, 0.078, -0.06, 0.03, 0.014, 0.34, steel, 0.003); for (let i = 0; i < 11; i++) block(g, 0, 0.088, 0.09 - i * 0.03, 0.032, 0.008, 0.014, steel, 0.002);
    // Viseur ouvert, dans l'axe exact de l'œil en visée
    block(g, 0, 0.1, 0, 0.036, 0.018, 0.05, steel, 0.004); put(g, new THREE.TorusGeometry(0.032, 0.0055, 8, 28), steel, 0, 0.142, 0); for (const x of [-0.031, 0.031]) block(g, x, 0.142, 0, 0.004, 0.018, 0.008, brass, 0.001);
    for (const x of [-0.044, 0.044]) block(g, x, 0.03, -0.02, 0.004, 0.009, 0.2, lamp, 0.001); u.bolt = block(g, 0.046, 0.045, 0.1, 0.018, 0.016, 0.034, brass, 0.004);
    u.mag = new THREE.Group(); g.add(u.mag); plate(u.mag, [[-0.125, -0.045], [-0.01, -0.045], [0.006, -0.15], [0.03, -0.26], [0.062, -0.35], [-0.05, -0.385], [-0.085, -0.28], [-0.11, -0.16]], 0.052, pale); plate(u.mag, [[0.064, -0.335], [0.074, -0.365], [-0.054, -0.404], [-0.062, -0.372]], 0.064, steel); for (let i = 0; i < 4; i++) block(u.mag, 0, -0.12 - i * 0.056, -0.052 + i * 0.013, 0.056, 0.03, 0.014, lamp, 0.002); u.eject = new THREE.Vector3(0.05, 0.05, 0.02); return [-0.05, -0.36];
  },
  percuteur(g, u, paint) {
    plate(g, [[0.22, -0.05], [0.22, 0.04], [0.16, 0.066], [-0.2, 0.066], [-0.3, 0.03], [-0.28, -0.05], [0.05, -0.06]], 0.066, paint); plate(g, [[-0.24, 0.036], [-0.62, 0.026], [-0.65, 0], [-0.6, -0.03], [-0.24, -0.045]], 0.05, pale); plate(g, [[0.1, 0.03], [-0.16, 0.03], [-0.2, 0], [0.06, -0.01]], 0.076, steel, 0.004);
    plate(g, [[0.21, 0.035], [0.44, 0.045], [0.47, 0.03], [0.47, -0.1], [0.43, -0.11], [0.36, -0.045], [0.21, -0.035]], 0.046, paint, 0.01); block(g, 0, -0.03, 0.478, 0.05, 0.15, 0.02, rubber, 0.008); plate(g, [[0.075, -0.05], [0.15, -0.05], [0.2, -0.2], [0.125, -0.212]], 0.042, rubber, 0.01); capsule(g, [0, -0.1, 0.06], [0, -0.062, 0.01], 0.005, steel);
    tube(g, 0.02, -0.55, -1.08, 0.023, steel); for (let i = 0; i < 7; i++) tube(g, 0.02, -0.7 - i * 0.036, -0.716 - i * 0.036, 0.036, i % 2 ? steel : brass); block(g, 0, 0.02, -1.03, 0.08, 0.06, 0.12, steel, 0.01); for (const z of [-1.01, -1.045]) block(g, 0, 0.02, z, 0.084, 0.02, 0.013, rubber, 0.002);
    tube(g, 0.125, 0.12, -0.16, 0.021, steel); tube(g, 0.125, -0.1, -0.21, 0.024, steel, 0, 0.037); tube(g, 0.125, 0.14, 0.07, 0.03, steel); tube(g, 0.125, -0.205, -0.212, 0.032, lens); for (const z of [0.05, -0.08]) block(g, 0, 0.09, z, 0.03, 0.05, 0.022, brass, 0.004); put(g, new THREE.CylinderGeometry(0.013, 0.013, 0.03, 12), brass, 0, 0.152, -0.01);
    for (const x of [-0.035, 0.035]) block(g, x, -0.008, -0.42, 0.004, 0.008, 0.24, lamp, 0.001); u.bolt = new THREE.Group(); u.bolt.position.set(0.04, 0.03, 0.12); g.add(u.bolt); capsule(u.bolt, [0, 0, 0], [0.045, -0.022, 0.01], 0.006, steel); put(u.bolt, new THREE.SphereGeometry(0.012, 12, 8), brass, 0.052, -0.026, 0.012);
    u.mag = new THREE.Group(); g.add(u.mag); plate(u.mag, [[-0.125, -0.045], [0.03, -0.045], [0.05, -0.29], [-0.1, -0.3]], 0.052, pale); plate(u.mag, [[0.054, -0.28], [0.056, -0.315], [-0.106, -0.325], [-0.104, -0.29]], 0.064, steel); for (let i = 0; i < 3; i++) block(u.mag, 0, -0.1 - i * 0.065, -0.036, 0.056, 0.012, 0.1, steel, 0.003); u.eject = new THREE.Vector3(0.05, 0.04, 0.02); return [-0.048, -0.42];
  },
  fracas(g, u, paint) {
    plate(g, [[0.2, -0.058], [0.2, 0.045], [0.12, 0.072], [-0.17, 0.076], [-0.22, 0.05], [-0.22, -0.055], [0.05, -0.066]], 0.08, paint); plate(g, [[0.1, 0.042], [-0.12, 0.05], [-0.15, 0.01], [0.04, 0]], 0.09, steel, 0.004);
    plate(g, [[0.19, 0.035], [0.4, 0.02], [0.44, 0.005], [0.44, -0.12], [0.4, -0.125], [0.33, -0.055], [0.19, -0.04]], 0.052, rubber, 0.012); plate(g, [[0.075, -0.05], [0.15, -0.05], [0.2, -0.2], [0.125, -0.212]], 0.046, rubber, 0.01); capsule(g, [0, -0.1, 0.06], [0, -0.062, 0.01], 0.005, steel);
    tube(g, 0.032, -0.2, -0.78, 0.038, steel); tube(g, 0.032, -0.72, -0.785, 0.048, brass); tube(g, 0.032, -0.779, -0.787, 0.031, rubber); tube(g, -0.04, -0.2, -0.77, 0.029, steel); tube(g, -0.04, -0.74, -0.785, 0.034, brass); for (const z of [-0.3, -0.68]) block(g, 0, 0, z, 0.08, 0.13, 0.03, brass, 0.008); block(g, 0, 0.07, -0.45, 0.018, 0.01, 0.5, steel, 0.002); for (let i = 0; i < 9; i++) block(g, 0, 0.061, -0.26 - i * 0.055, 0.012, 0.012, 0.012, steel, 0.002); block(g, 0, 0.084, -0.72, 0.008, 0.02, 0.012, lamp, 0.002);
    for (let i = 0; i < 5; i++) { tube(g, 0.02 - 0.004, 0.115 - i * 0.047, 0.08 - i * 0.047, 0.013, i % 2 ? brass : suit, 0.052); } for (const y of [0.044, -0.01]) block(g, 0.052, y, 0.004, 0.012, 0.006, 0.24, steel, 0.002);
    const pump = new THREE.Group(); pump.position.set(0, -0.028, -0.45); g.add(pump); u.pump = pump; tube(pump, 0, 0.12, -0.12, 0.05, rubber); for (let i = 0; i < 6; i++) tube(pump, 0, 0.082 - i * 0.032, 0.068 - i * 0.032, 0.056, paint); u.eject = new THREE.Vector3(0.06, 0.03, 0); return [-0.075, -0.45];
  },
};

export function makeGun(id) {
  const g = new THREE.Group(); const u = g.userData; const L = { rivet: 0.5, percuteur: 0.86, fracas: 0.56 }[id]; const support = BUILD[id](g, u, PAINT[id]);
  u.left = hands(g, support); u.boltRest = u.bolt?.position.z; u.muzzle = new THREE.Vector3(0, 0.02, -0.22 - L); return g;
}
