// Textures générées par le code : aucun fichier image externe.
import * as THREE from 'three';
import { saltFlat, weathered, cloth } from './shading.js';

const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const mod = (a, n) => ((a % n) + n) % n;

function noise(x, y, p) {
  const i = Math.floor(x); const j = Math.floor(y);
  const u = x - i; const v = y - j;
  const a = u * u * (3 - 2 * u); const b = v * v * (3 - 2 * v);
  const g = (m, n) => hash(mod(m, p), mod(n, p));
  return (g(i, j) * (1 - a) + g(i + 1, j) * a) * (1 - b) + (g(i, j + 1) * (1 - a) + g(i + 1, j + 1) * a) * b;
}
const fbm = (x, y, p) => noise(x, y, p) * 0.5 + noise(x * 2, y * 2, p * 2) * 0.3 + noise(x * 4, y * 4, p * 4) * 0.2;

// Distance à l'arête la plus proche d'un pavage de Voronoï périodique.
function cracks(x, y, p) {
  const i = Math.floor(x); const j = Math.floor(y); let d1 = 9; let d2 = 9; let id = 0;
  for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
    const m = mod(i + a, p); const n = mod(j + b, p);
    const d = Math.hypot(i + a + 0.1 + hash(m, n) * 0.8 - x, j + b + 0.1 + hash(m + 50, n + 9) * 0.8 - y);
    if (d < d1) { d2 = d1; d1 = d; id = hash(m + 3, n + 7); } else if (d < d2) d2 = d;
  }
  return [d2 - d1, id];
}

// fn(u, v) -> [r, g, b, hauteur, rugosité], valeurs 0..1
function make(size, strength, fn) {
  const maps = [0, 1, 2].map(() => { const c = document.createElement('canvas'); c.width = c.height = size; return c; });
  const ctx = maps.map((c) => c.getContext('2d'));
  const img = ctx.map((c) => c.createImageData(size, size));
  const H = new Float32Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const k = y * size + x; const o = k * 4; const c = fn(x / size, y / size);
    for (let i = 0; i < 3; i++) img[0].data[o + i] = c[i] * 255;
    H[k] = c[3];
    img[2].data[o + 1] = c[4] * 255;
    for (const im of img) im.data[o + 3] = 255;
  }
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const o = (y * size + x) * 4;
    const dx = (H[y * size + mod(x + 1, size)] - H[y * size + mod(x - 1, size)]) * strength;
    const dy = (H[mod(y + 1, size) * size + x] - H[mod(y - 1, size) * size + x]) * strength;
    const n = 1 / Math.hypot(dx, dy, 1);
    img[1].data[o] = (-dx * n * 0.5 + 0.5) * 255; img[1].data[o + 1] = (dy * n * 0.5 + 0.5) * 255; img[1].data[o + 2] = (n * 0.5 + 0.5) * 255;
  }
  const [map, normalMap, roughnessMap] = maps.map((c, i) => {
    ctx[i].putImageData(img[i], 0, 0);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
    if (i === 0) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  });
  return { map, normalMap, roughnessMap };
}

const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const std = (tex, extra = {}) => new THREE.MeshStandardMaterial({ ...tex, roughness: 1, ...extra });

export function makeMaterials() {
  const salt = make(512, 5, (u, v) => {
    const [e, id] = cracks(u * 7 + fbm(u * 8, v * 8, 8) * 0.35, v * 7, 7);
    const ridge = Math.max(0, 1 - e * 9); const n = fbm(u * 16, v * 16, 16);
    const c = mix(mix([0.7, 0.64, 0.62], [0.88, 0.83, 0.79], id * 0.6 + n * 0.4), [0.98, 0.94, 0.9], ridge * 0.8);
    return [...c, ridge * 0.55 + n * 0.25, 0.75 + n * 0.2 - ridge * 0.3];
  });
  const panel = make(512, 6, (u, v) => {
    const gx = mod(u * 4, 1); const gy = mod(v * 4, 1);
    const seam = Math.min(gx, 1 - gx, gy, 1 - gy) < 0.012 ? 1 : 0;
    const bolt = Math.hypot(Math.min(gx, 1 - gx) - 0.07, Math.min(gy, 1 - gy) - 0.07) < 0.018 ? 1 : 0;
    const n = fbm(u * 12, v * 12, 12); const streak = Math.max(0, noise(u * 48, v * 3, 48) - 0.62) * n * 2.6;
    let c = mix([0.62, 0.67, 0.68], [0.74, 0.77, 0.76], hash(Math.floor(u * 4), Math.floor(v * 4)));
    c = mix(c, [0.5, 0.27, 0.17], Math.min(0.8, streak)); c = mix(c, [0.12, 0.14, 0.16], seam * 0.85);
    return [...c, 0.6 - seam * 0.5 + bolt * 0.35 + n * 0.05, 0.5 + n * 0.35 + streak * 0.3];
  });
  const metal = make(256, 5, (u, v) => {
    const a = mod(u * 8, 1); const b = mod(v * 8, 1); const odd = (Math.floor(u * 8) + Math.floor(v * 8)) % 2;
    const p = odd ? a : b; const q = odd ? b : a;
    const tread = Math.abs(p - 0.5) < 0.09 && Math.abs(q - 0.5) < 0.34 ? 1 : 0; const n = fbm(u * 10, v * 10, 10);
    return [...mix([0.17, 0.2, 0.23], [0.3, 0.33, 0.35], n * 0.6 + tread * 0.4), tread * 0.5 + n * 0.12, 0.45 + n * 0.4];
  });
  const basalt = make(256, 5, (u, v) => {
    const n = fbm(u * 9, v * 5, 9); const l = noise(u * 32, v * 4, 32);
    return [...mix([0.16, 0.14, 0.18], [0.34, 0.28, 0.31], n * 0.7 + l * 0.3), n * 0.7 + l * 0.3, 0.8 + n * 0.2];
  });
  // Dalles intérieures : grandes plaques, joints profonds, usure lustrée au centre.
  const slab = make(512, 5, (u, v) => {
    const gx = mod(u * 2, 1); const gy = mod(v * 2 + (Math.floor(u * 2) % 2) * 0.5, 1); const edge = Math.min(gx, 1 - gx, gy, 1 - gy);
    const seam = edge < 0.012 ? 1 : 0; const n = fbm(u * 10, v * 10, 10); const worn = fbm(u * 4 + 9, v * 4, 4); const groove = Math.abs(edge - 0.07) < 0.005 ? 1 : 0;
    return [...mix(mix([0.2, 0.23, 0.26], [0.36, 0.39, 0.4], n * 0.5 + worn * 0.5), [0.05, 0.06, 0.07], seam * 0.9 + groove * 0.5), 0.5 - seam * 0.5 - groove * 0.2 + n * 0.08, 0.2 + worn * 0.55 + seam * 0.3];
  });
  const hazard = make(128, 2, (u, v) => { const on = mod((u + v) * 4, 1) < 0.5; const n = fbm(u * 12, v * 12, 12); const chip = n > 0.66; return [...(chip ? [0.4, 0.33, 0.3] : on ? [0.86, 0.5, 0.16] : [0.13, 0.12, 0.13]), chip ? 0.2 : 0.4, 0.55 + n * 0.3]; });
  const fabric = (color) => { const m = cloth(new THREE.MeshStandardMaterial({ map: banner(color), roughness: 0.95, side: THREE.DoubleSide, alphaTest: 0.5 })); return m; };
  return {
    salt: saltFlat(std(salt)), panel: weathered(std(panel, { metalness: 0.25 })), metal: weathered(std(metal, { metalness: 0.6 }), 0.3), basalt: weathered(std(basalt), 1.15),
    orange: weathered(std(panel, { metalness: 0.2, color: 0xe0733a })), teal: weathered(std(panel, { metalness: 0.25, color: 0x3f7d86 })), hazard: weathered(std(hazard, { metalness: 0.1 }), 0.5),
    slab: std(slab, { metalness: 0.55, envMapIntensity: 1.6 }), brass: weathered(new THREE.MeshStandardMaterial({ color: 0xa9793a, roughness: 0.38, metalness: 0.85 }), 0.6),
    dish: new THREE.MeshStandardMaterial({ map: panel.map, normalMap: panel.normalMap, roughness: 0.55, metalness: 0.25, side: THREE.DoubleSide }),
    bannerOrange: fabric('#b9502a'), bannerTeal: fabric('#2c626c'),
    cyanGlow: new THREE.MeshBasicMaterial({ color: new THREE.Color(0.2, 1.35, 1.45) }),
    amberGlow: new THREE.MeshBasicMaterial({ color: new THREE.Color(2, 0.75, 0.14) }),
    contact: new THREE.MeshBasicMaterial({ color: 0x1a0d14, vertexColors: true, transparent: true, depthWrite: false }),
  };
}

const canvas = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };

// Emblème de la colonie : une cloche dans un cercle.
function bell(g, x, y, r) {
  g.lineWidth = r * 0.09; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); g.beginPath(); g.moveTo(x - r * 0.52, y + r * 0.36); g.quadraticCurveTo(x - r * 0.3, y + r * 0.1, x - r * 0.28, y - r * 0.16); g.quadraticCurveTo(x - r * 0.22, y - r * 0.55, x, y - r * 0.56); g.quadraticCurveTo(x + r * 0.22, y - r * 0.55, x + r * 0.28, y - r * 0.16); g.quadraticCurveTo(x + r * 0.3, y + r * 0.1, x + r * 0.52, y + r * 0.36); g.closePath(); g.fill(); g.beginPath(); g.arc(x, y + r * 0.5, r * 0.11, 0, 7); g.fill();
}

const banner = (color) => canvas(256, 768, (g, w, h) => {
  g.fillStyle = color; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(20,8,14,.35)'; for (let i = 0; i < 260; i++) g.fillRect(Math.random() * w, Math.random() * h, 1.5, 20 + Math.random() * 90);
  g.fillStyle = g.strokeStyle = '#eadfce'; g.fillRect(18, 0, 6, h); g.fillRect(w - 24, 0, 6, h); bell(g, w / 2, 210, 78); for (let i = 0; i < 5; i++) g.fillRect(w / 2 - 46 + i * 8, 340 + i * 34, 92 - i * 16, 10);
  // Bas effiloché
  g.globalCompositeOperation = 'destination-out'; for (let x = 0; x < w; x += 9) g.fillRect(x, h - 20 - Math.abs(x - w / 2) * 0.45 - Math.random() * 40, 9, 200);
});

export const sign = (text) => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, map: canvas(1024, 192, (g, w, h) => {
  g.fillStyle = g.strokeStyle = '#d9cfc0'; bell(g, 96, h / 2, 66); g.font = '700 104px Bahnschrift, "DIN Alternate", "Arial Narrow", sans-serif'; g.textBaseline = 'middle'; g.letterSpacing = '8px'; g.fillText(text.toUpperCase(), 200, h / 2 + 6, w - 220);
  g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 900; i++) { g.globalAlpha = Math.random() * 0.7; g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 7, 1 + Math.random() * 4); }
}) });
