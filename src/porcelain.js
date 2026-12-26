// Matières des machines : porcelaine peinte au cobalt, fêlures d'or, fissures incandescentes.
import * as THREE from 'three';

const texture = (w, h, draw, srgb = true) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };

function veins(g, w, h, count, width, color, seed = 1) {
  let s = seed; const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; g.strokeStyle = color; g.lineCap = 'round';
  const walk = (x, y, a, n, t) => { g.lineWidth = t; g.beginPath(); g.moveTo(x, y); for (let i = 0; i < n; i++) { a += (rnd() - 0.5) * 1.3; x += Math.cos(a) * w * 0.018; y += Math.sin(a) * h * 0.03; g.lineTo(x, y); if (n > 5 && rnd() < 0.16) { const [px, py] = [x, y]; g.stroke(); walk(px, py, a + (rnd() < 0.5 ? 1 : -1), Math.floor(n / 2), t * 0.6); g.beginPath(); g.moveTo(px, py); g.lineWidth = t; } } g.stroke(); };
  for (let i = 0; i < count; i++) walk(rnd() * w, rnd() * h, rnd() * 6.3, 13, width);
}

// Frise florale répétée : pétales, points et filets, comme sur une faïence.
function frieze(g, w, y, k, n, color) {
  g.strokeStyle = g.fillStyle = color; for (const [dy, t] of [[-1.25, 0.1], [-1.05, 0.04], [1.05, 0.04], [1.25, 0.1]]) { g.lineWidth = k * t; g.beginPath(); g.moveTo(0, y + dy * k); g.lineTo(w, y + dy * k); g.stroke(); }
  const step = w / n; for (let i = 0; i < n; i++) { const x = (i + 0.5) * step; for (let p = 0; p < 6; p++) { const a = p * Math.PI / 3; g.beginPath(); g.ellipse(x + Math.cos(a) * k * 0.42, y + Math.sin(a) * k * 0.42, k * 0.32, k * 0.14, a, 0, 7); g.fill(); } g.beginPath(); g.arc(i * step, y, k * 0.13, 0, 7); g.fill(); g.lineWidth = k * 0.06; g.beginPath(); g.arc(i * step, y, k * 0.36, 0.6, 2.5); g.stroke(); g.beginPath(); g.arc(i * step, y, k * 0.36, 3.7, 5.7); g.stroke(); }
}

export const glaze = (n, cracks, seed) => texture(1024, 512, (g, w, h) => {
  g.fillStyle = '#f0e6d9'; g.fillRect(0, 0, w, h); for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(150,120,110,${Math.random() * 0.05})`; g.beginPath(); g.arc(Math.random() * w, Math.random() * h, 20 + Math.random() * 70, 0, 7); g.fill(); }
  // L'image est retournée à l'usage : v = 0 en bas du dessin.
  frieze(g, w, h * (1 - 0.45), 32, n, '#24497c'); g.fillStyle = '#24497c'; g.fillRect(0, h * (1 - 0.63), w, 7); g.fillRect(0, h * (1 - 0.27), w, 4); for (let i = 0; i < n; i++) { g.beginPath(); g.ellipse((i + 0.5) * w / n, h * (1 - 0.18), w / n * 0.2, 24, 0, 0, 7); g.fill(); }
  veins(g, w, h, cracks, 3.6, '#c08a35', seed);
});

const physical = (o) => new THREE.MeshPhysicalMaterial({ clearcoat: 0.8, clearcoatRoughness: 0.15, side: THREE.DoubleSide, ...o });
const fissures = texture(1024, 512, (g, w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.shadowColor = '#ff6a20'; g.shadowBlur = 16; veins(g, w, h, 15, 6, '#ff7a28', 77); veins(g, w, h, 15, 2.5, '#ffe0a0', 77); });

export const ivory = physical({ color: 0xf0e6d8, roughness: 0.22 });
export const painted = physical({ map: glaze(16, 5, 12), roughness: 0.2 });
export const bossGlaze = physical({ map: glaze(28, 9, 5), roughness: 0.2, emissive: 0xffffff, emissiveMap: fissures, emissiveIntensity: 0 });
export const blue = physical({ color: 0x24497c, roughness: 0.2 });
export const brass = new THREE.MeshStandardMaterial({ color: 0xc0903f, roughness: 0.28, metalness: 0.9 });
export const dark = new THREE.MeshStandardMaterial({ color: 0x2a2226, roughness: 0.55, metalness: 0.6 });
