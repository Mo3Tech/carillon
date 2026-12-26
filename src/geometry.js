// Volumes biseautés et regroupement par matière : un seul appel de rendu par matériau.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const UV = 4; // mètres par répétition de texture

export function boxGeometry(x, y, z, w, h, d, r = 0.06) {
  const g = new RoundedBoxGeometry(w, h, d, 1, Math.min(r, w * 0.3, h * 0.3, d * 0.3)).translate(x, y + h / 2, z);
  const p = g.attributes.position; const n = g.attributes.normal; const uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const nx = Math.abs(n.getX(i)); const ny = Math.abs(n.getY(i)); const nz = Math.abs(n.getZ(i));
    if (ny > nx && ny > nz) uv.setXY(i, p.getX(i) / UV, p.getZ(i) / UV); else uv.setXY(i, (nx > nz ? p.getZ(i) : p.getX(i)) / UV, p.getY(i) / UV);
  }
  return g;
}

export class Batch {
  constructor() { this.lists = {}; }

  add(material, geometry) { (this.lists[material] ??= []).push(geometry.index ? geometry.toNonIndexed() : geometry); }

  // Ombre de contact : couronne sombre qui s'efface autour d'une base rectangulaire.
  contact(x, y, z, w, d, reach = 0.75) {
    const ring = (e) => [[-w / 2 - e, -d / 2 - e], [w / 2 + e, -d / 2 - e], [w / 2 + e, d / 2 + e], [-w / 2 - e, d / 2 + e]];
    const [a, m, b] = [ring(-0.1), ring(reach * 0.3), ring(reach)]; const pos = []; const col = [];
    const quad = (p, q, i, j, cp, cq) => { for (const [v, c] of [[p[i], cp], [q[j], cq], [q[i], cq], [p[i], cp], [p[j], cp], [q[j], cq]]) { pos.push(x + v[0], y + 0.036, z + v[1]); col.push(1, 1, 1, c); } };
    for (let i = 0; i < 4; i++) { quad(a, m, i, (i + 1) % 4, 0.7, 0.24); quad(m, b, i, (i + 1) % 4, 0.24, 0); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); this.add('contact', g);
  }

  build(mats) {
    const group = new THREE.Group();
    for (const [name, list] of Object.entries(this.lists)) {
      const mesh = new THREE.Mesh(mergeGeometries(list), mats[name]); const light = name.endsWith('Glow') || name === 'contact';
      mesh.castShadow = !light && name !== 'salt' && name !== 'slab'; mesh.receiveShadow = !light; if (name === 'contact') mesh.renderOrder = 1; group.add(mesh);
    }
    return group;
  }
}
