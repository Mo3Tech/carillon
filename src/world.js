// Géométrie des cinq zones. s = distance parcourue vers le nord (z = -s).
import * as THREE from 'three';
import { Physics, NavField } from './physics.js';
import { makeMaterials } from './textures.js';
import { boxGeometry, Batch } from './geometry.js';
import { sky, horizon } from './horizon.js';
import { decorate } from './decor.js';
import { dressGallery } from './gallery.js';

export const ZONES = [
  { name: 'Plage de sel', from: 0, to: 60, w: 28 },
  { name: 'Cour des antennes', from: 60, to: 140, w: 38 },
  { name: 'Galerie 9', from: 140, to: 204, w: 13 },
  { name: 'Bassin de saumure', from: 204, to: 274, w: 34 },
  { name: 'Le Beffroi', from: 274, to: 352, w: 34 },
];

// Vantail : plaque, cadre, traverses et disque de laiton.
function doorPanel(mats) {
  const door = new Batch(); door.add('teal', boxGeometry(0, 0, 0, 6, 5, 0.6));
  for (const z of [-0.33, 0.33]) {
    for (const x of [-2.75, 0, 2.75]) door.add('metal', boxGeometry(x, 0, z, x ? 0.5 : 0.16, 5, 0.12, 0.03));
    for (const y of [0.05, 4.5]) door.add('metal', boxGeometry(0, y, z, 6, 0.4, 0.14, 0.03));
    door.add('hazard', boxGeometry(0, 0.55, z, 5, 0.34, 0.08, 0.02));
    door.add('brass', new THREE.TorusGeometry(0.95, 0.09, 8, 40).translate(0, 2.7, z)); door.add('brass', new THREE.CylinderGeometry(0.3, 0.42, 0.16, 20).rotateX(Math.PI / 2).translate(0, 2.7, z));
    for (let i = 0; i < 6; i++) door.add('brass', boxGeometry(0, 0.4, 0, 0.09, 0.5, 0.08, 0.02).rotateZ(i * Math.PI / 3).translate(0, 2.7, z));
  }
  return door.build(mats);
}

export function buildWorld(scene) {
  const mats = makeMaterials(); const phys = new Physics(); const batch = new Batch(); const push = (m, g) => batch.add(m, g);
  // Boîte visible et solide, avec ombre de contact au sol. « ghost » : visuel seul.
  const box = (x, y, s, w, h, d, m, o = {}) => {
    if (!o.ghost) phys.add(x, y, -s, w, h, d, o);
    push(m, boxGeometry(x, y, -s, w, h, d, o.r ?? (m === 'basalt' ? 0.22 : 0.06)));
    if (!o.ghost && !o.step && h > 0.3 && y < 1.7) batch.contact(x, y, -s, w, d);
  };
  const glow = (x, y, s, w, h, d, m = 'cyanGlow') => push(m, new THREE.BoxGeometry(w, h, d).translate(x, y, -s));

  // Sol
  phys.add(0, -2, -170, 400, 2, 460);
  const ground = new THREE.PlaneGeometry(700, 900, 1, 1).rotateX(-Math.PI / 2).translate(0, 0, -200);
  for (let i = 0; i < 4; i++) ground.attributes.uv.setXY(i, ground.attributes.position.getX(i) / 9, ground.attributes.position.getZ(i) / 9);
  push('salt', ground);

  // Falaises : collision simple, visuel en colonnes de basalte.
  const cols = [];
  const cliff = (x, s0, s1) => {
    phys.add(x + Math.sign(x) * 3, 0, -(s0 + s1) / 2, 6, 40, s1 - s0);
    for (let s = s0; s < s1; s += 1.7) for (let r = 0; r < 3; r++) cols.push([x + Math.sign(x) * (0.9 + r * 1.9 + Math.random() * 0.5), s + Math.random(), 4 + r * 3.4 + Math.random() * 4.5]);
  };
  for (const z of ZONES) if (z.w > 13) { cliff(-z.w, z.from - 6, z.to); cliff(z.w, z.from - 6, z.to); }
  for (const s of [-6, 353]) {
    phys.add(0, 0, -s, 90, 40, 6);
    for (let x = -36; x < 36; x += 1.7) for (let r = 0; r < 3; r++) cols.push([x + Math.random(), s + Math.sign(s) * (r * 1.9 - 1), 4 + r * 3 + Math.random() * 4]);
  }
  const hex = new THREE.CylinderGeometry(1.15, 1.2, 1, 6).translate(0, 0.5, 0);
  const cliffMesh = new THREE.InstancedMesh(hex, mats.basalt, cols.length);
  const M = new THREE.Matrix4(); const tone = new THREE.Color();
  cols.forEach(([x, s, h], i) => { M.makeRotationY(i).scale(new THREE.Vector3(1, h, 1)).setPosition(x, 0, -s); cliffMesh.setMatrixAt(i, M); cliffMesh.setColorAt(i, tone.setHSL(0.94 + Math.random() * 0.07, 0.12, 0.62 + Math.random() * 0.36)); });
  cliffMesh.receiveShadow = true; cliffMesh.frustumCulled = false; scene.add(cliffMesh);

  // Murs de séparation avec porte coulissante
  const doors = [60, 140, 204, 274].map((s) => {
    for (const side of [-1, 1]) {
      box(side * 23.5, 0, s, 41, 9, 1.6, 'panel'); box(side * 3.4, 0, s, 0.8, 6, 2.4, 'orange'); glow(side * 3.4, 3, s, 0.12, 4.6, 2.5);
      for (let x = 8; x < 40; x += 8) box(side * x, 0, s, 0.7, 9.4, 2.4, 'metal');
    }
    box(0, 5, s, 6, 4, 1.6, 'panel', { nav: false }); box(0, 5, s, 7.6, 0.6, 2.5, 'orange', { nav: false });
    const col = phys.add(0, 0, -s, 6, 5, 0.6, { nav: false });
    const mesh = doorPanel(mats); mesh.position.z = -s; scene.add(mesh);
    const lampMat = new THREE.MeshBasicMaterial({ color: 0xff4a22 });
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.18, 2.7), lampMat); lamp.position.set(0, 4.9, -s); scene.add(lamp);
    return { s, col, mesh, lampMat, open: false };
  });

  // Marches de 1 m alignées sur la grille de navigation.
  const stairs = (x, s, dir, w, h, m = 'metal') => { // dir: +1 monte vers le nord
    const n = Math.round(h / 0.4);
    for (let i = 0; i < n; i++) box(x, 0, s + dir * (i + 0.5), w, (i + 1) * 0.4, 1, m, { step: true });
  };
  const stairsX = (x, s, dir, w, h, m = 'metal') => { const n = Math.round(h / 0.4); for (let i = 0; i < n; i++) box(x + dir * (i + 0.5), 0, s, 1, (i + 1) * 0.4, w, m, { step: true }); };
  const crate = (x, s, w, h, d, m = 'orange') => {
    box(x, 0, s, w, h, d, m); box(x, h - 0.02, s, w + 0.12, 0.1, d + 0.12, 'metal', { ghost: true, r: 0.03 }); box(x, 0, s, w + 0.1, 0.16, d + 0.1, 'metal', { ghost: true, r: 0.03 });
    for (const i of [-1, 1]) for (const j of [-1, 1]) box(x + i * (w / 2 - 0.07), 0, s + j * (d / 2 - 0.07), 0.2, h, 0.2, 'metal', { ghost: true, r: 0.03 });
    // Raidisseurs verticaux, puis filet lumineux en retrait.
    for (let k = 1; k < Math.round(w / 0.9); k++) box(x - w / 2 + k * w / Math.round(w / 0.9), 0.1, s, 0.1, h - 0.15, d + 0.07, m, { ghost: true, r: 0.03 });
    for (let k = 1; k < Math.round(d / 0.9); k++) box(x, 0.1, s - d / 2 + k * d / Math.round(d / 0.9), w + 0.07, h - 0.15, 0.1, m, { ghost: true, r: 0.03 });
    glow(x, h * 0.8, s, w + 0.02, 0.035, d + 0.02);
  };
  const barrier = (x, s, w, d = 0.9) => {
    box(x, 0, s, w, 1.3, d, 'panel', { r: 0.1 }); box(x, 0, s, w + 0.16, 0.26, d + 0.16, 'metal', { ghost: true, r: 0.05 }); box(x, 1.27, s, w + 0.12, 0.1, d + 0.12, 'metal', { ghost: true, r: 0.03 }); box(x, 1.02, s, w + 0.03, 0.16, d + 0.03, 'hazard', { ghost: true, r: 0.03 });
  };

  // --- A. Plage de sel
  barrier(-9, 19, 6); barrier(8, 24, 5); crate(0, 33, 3, 2.4, 3); crate(-17, 37, 6, 2.6, 2.6, 'teal'); crate(16, 40, 2.6, 2.6, 7, 'teal');
  barrier(-6, 46, 5); barrier(9, 50, 5); crate(-20, 24, 2.4, 1.4, 2.4); crate(21, 28, 2.4, 1.4, 2.4); barrier(18, 14, 4);
  const pod = new THREE.Group(); // capsule de descente, échouée
  const hull = new THREE.Mesh(new THREE.CapsuleGeometry(1.7, 3.2, 6, 18), new THREE.MeshStandardMaterial({ color: 0xc9cfcb, roughness: 0.5, metalness: 0.3 }));
  hull.rotation.z = 1.25; hull.position.y = 1.1; const band = new THREE.Mesh(new THREE.TorusGeometry(1.74, 0.12, 8, 28), mats.cyanGlow); band.rotation.set(0, 1.57, 0.32); band.position.y = 1.1;
  pod.add(hull, band); pod.position.set(-7, 0, -5); pod.traverse((o) => { o.castShadow = true; }); scene.add(pod); phys.add(-7, 0, -5, 5.6, 2.8, 3.4);

  // --- B. Cour des antennes
  box(0, 0, 101, 14, 1.6, 14, 'metal'); stairs(0, 90, 1, 6, 1.6); stairs(0, 112, -1, 6, 1.6); stairsX(-11, 101, 1, 4, 1.6); stairsX(11, 101, -1, 4, 1.6);
  for (const [x, s] of [[-6.2, 95], [6.2, 95], [-6.2, 107], [6.2, 107]]) box(x, 1.6, s, 1.2, 1.3, 1.2, 'panel');
  crate(-16, 74, 6, 2.6, 2.6); crate(15, 72, 2.6, 2.6, 6, 'teal'); crate(-22, 94, 2.6, 2.6, 7, 'teal'); crate(23, 97, 7, 2.6, 2.6); crate(-14, 122, 7, 2.6, 2.6);
  crate(12, 126, 2.6, 2.6, 6, 'teal'); crate(-30, 112, 2.6, 1.4, 2.6); crate(31, 84, 2.6, 1.4, 2.6);
  barrier(-27, 86, 5); barrier(26, 115, 5); barrier(-20, 80, 0.9, 5); barrier(20, 122, 0.9, 5); barrier(0, 82, 6); barrier(0, 121, 6); barrier(-32, 126, 4); barrier(30, 70, 4);
  const masts = [];
  const mast = (x, s, h) => {
    box(x, 0, s, 1.4, 1.4, 1.4, 'panel'); const at = (y) => 0.42 - y / h * 0.3;
    for (let k = 0; k < 3; k++) { const a = k * 2.094; push('metal', new THREE.CylinderGeometry(0.04, 0.07, h, 6).rotateX(0.018).rotateY(-a).translate(x + Math.cos(a) * 0.27, 1.4 + h / 2, -s + Math.sin(a) * 0.27)); }
    for (let y = 1.6; y < h; y += 0.9) push('metal', new THREE.TorusGeometry(at(y), 0.022, 4, 3).rotateX(Math.PI / 2).translate(x, 1.4 + y, -s));
    for (let y = 4; y < h; y += 3) push('metal', boxGeometry(x, y, -s, 2.6 - y * 0.08, 0.08, 0.08, 0.02));
    glow(x, h + 1.5, s, 0.22, 0.4, 0.22, 'amberGlow'); masts.push({ x, z: -s, h });
  };
  mast(-34, 72, 15); mast(34, 104, 18); mast(-34, 132, 13); mast(10, 134, 16); mast(-9, 66, 12);

  // --- C. Galerie 9 (intérieur en S)
  for (const x of [-13.6, 13.6]) { box(x, 0, 172, 1.2, 7, 64, 'panel'); glow(x - Math.sign(x) * 0.63, 0.5, 172, 0.06, 0.08, 63); }
  box(0, 6, 172, 28, 0.6, 64, 'metal', { nav: false });
  box(3.2, 0, 161, 19.6, 6, 1, 'panel'); box(-3.2, 0, 183, 19.6, 6, 1, 'panel');
  for (const s of [148, 155, 167, 172, 177, 190, 197]) for (const x of [-6.5, 6.5]) { box(x, 0, s, 1.1, 6, 1.1, 'metal'); glow(x, 3.6, s, 1.16, 0.08, 1.16, 'amberGlow'); }
  for (let s = 146; s < 204; s += 7) glow(0, 5.95, s, 5, 0.06, 0.35);
  crate(1, 152, 2.4, 1.4, 2.4); crate(-1, 170, 3, 1.4, 2); crate(10, 174, 2.4, 1.4, 2.4); crate(-10, 178, 2, 2.4, 2, 'teal'); crate(0, 193, 3, 1.4, 1.6); crate(-10, 196, 2.4, 1.4, 2.4);

  // --- D. Bassin de saumure
  box(0, 0, 240, 10, 1.2, 10, 'metal'); stairs(0, 232, 1, 4, 1.2); stairs(0, 248, -1, 4, 1.2); stairsX(-8, 240, 1, 4, 1.2); stairsX(8, 240, -1, 4, 1.2);
  for (const [x, s] of [[-4.2, 235.8], [4.2, 235.8], [-4.2, 244.2], [4.2, 244.2]]) box(x, 1.2, s, 1.1, 1.3, 1.1, 'panel');
  barrier(-14, 226, 6); barrier(14, 226, 6); barrier(-14, 254, 6); barrier(14, 254, 6); barrier(-20, 240, 0.9, 6); barrier(20, 240, 0.9, 6);
  crate(-26, 220, 3, 2.6, 6, 'teal'); crate(26, 220, 3, 2.6, 6); crate(-26, 260, 3, 2.6, 6); crate(26, 260, 3, 2.6, 6, 'teal');
  // --- E. Le Beffroi
  const pillars = [];
  for (let i = 0; i < 8; i++) { const a = (i + 0.5) * Math.PI / 4; const x = Math.cos(a) * 17; const s = 314 + Math.sin(a) * 17; const h = 7 + (i % 3) * 2; pillars.push({ x, z: -s, h }); box(x, 0, s, 2, h, 2, 'basalt'); for (const y of [0, 2.05, h - 0.35]) box(x, y, s, 2.14, y ? 0.32 : 0.5, 2.14, 'brass', { ghost: true, r: 0.05 }); glow(x, 2.21, s, 2.18, 0.05, 2.18, 'amberGlow'); }
  barrier(-9, 288, 5); barrier(9, 288, 5); barrier(-28, 314, 0.9, 6); barrier(28, 314, 0.9, 6); barrier(-10, 340, 5); barrier(10, 340, 5);

  const decor = decorate({ scene, mats, batch, box, glow, zones: ZONES, masts, pillars });
  dressGallery({ scene, mats, batch });
  scene.add(batch.build(mats));
  const far = horizon(); scene.add(far.group); const dome = sky(); scene.add(dome);
  const nav = new NavField(phys, -44, -360, 88, 366);
  const galleryLights = [[0, 152], [0, 172], [0, 193]].map(([x, s]) => { const l = new THREE.PointLight(0x9fe8f0, 95, 30, 1.7); l.position.set(x, 5, -s); scene.add(l); return l; });

  // Présente dès le départ : le nombre de lumières reste constant, donc aucun shader n'est recompilé en combat.
  const bossLight = new THREE.PointLight(0xff8a3c, 0, 34, 1.7); bossLight.position.set(0, 4, -314); scene.add(bossLight);

  return {
    bossLight, mats, phys, nav, doors, dome, decor, galleryLights,
    relays: [[-27, 81], [0, 101], [27, 120]].map(([x, s], i) => new THREE.Vector3(x, i === 1 ? 1.6 : 0, -s)),
    beacon: new THREE.Vector3(0, 1.2, -240), arena: new THREE.Vector3(0, 0, -314),
    stations: [[12, 8], [-10, 64], [0, 128], [32, 132], [8, 144], [9, 187], [-30, 209], [30, 270], [-30, 279], [30, 345]].map(([x, s]) => new THREE.Vector3(x, 0, -s)),
    openDoor(i, now = false) { const d = doors[i]; d.open = true; d.col.on = false; d.lampMat.color.setRGB(0.4, 2, 2); if (now) d.mesh.position.y = -5; },
    closeDoor(i) { const d = doors[i]; d.open = false; d.col.on = true; d.lampMat.color.set(0xff4a22); },
    update(dt, t) { far.update(t); for (const d of doors) d.mesh.position.y += ((d.open ? -5.05 : 0) - d.mesh.position.y) * Math.min(1, dt * 3); },
  };
}
