// Points de vue fixes, coût de rendu et empreinte des collisions.
// Usage : node tests/views.mjs [fichier.html] [dossier de sortie] [filtre de vue] [largeur] [hauteur]
import { chromium } from 'playwright';
import { mkdir } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const [html = 'dist/carillon.html', out = 'tests/output/vues', only = '', width = 1280, height = 720] = process.argv.slice(2);
// zone, x, s (distance vers le nord), y, lacet, tangage, machines [type, x, s]
const VIEWS = {
  plage: [0, 4, 6, 0, 0.12, 0.02, [['grelot', -3, 17], ['timbre', 3, 16], ['grelot', 6, 20]]],
  plageOuest: [0, 12, 26, 0, 0.75, 0.08, []],
  cour: [1, -4, 68, 0, -0.1, 0.03, [['timbre', -7, 77], ['gong', 1, 78], ['diapason', 3, 80]]],
  plateforme: [1, 0, 101, 1.6, 0.6, 0.02, []],
  galerie: [2, -3, 146, 0, -0.1, 0.02, [['timbre', 0, 154]]],
  galerieFond: [2, 9, 170, 0, 0.9, 0.02, []],
  bassin: [3, 10, 212, 0, 0.35, 0.02, [['timbre', 3, 222]]],
  beffroi: [4, 0, 292, 0, 0, 0.2, 'boss'],
  beffroiSol: [4, 14, 290, 0, 0.45, -0.05, []],
  murOuest: [2, -8, 147, 0, 1.45, 0.08, []],
  murEst: [2, 5, 151, 0, -1.3, 0.05, []],
  murEstFond: [2, 6, 178, 0, -1.2, 0.05, []],
  murCloison: [2, 2, 155.5, 0, -0.1, 0.05, []],
  murCloisonNord: [2, 1, 168, 0, 2.9, 0.05, []],
  loinNord: [3, -8, 252, 0, -0.1, 0.2, []],
  loinOuest: [1, 12, 100, 0, 1.5, 0.2, []],
  loinEst: [1, -14, 100, 0, -1.5, 0.2, []],
  loinSud: [3, 0, 250, 0, 3.1, 0.2, []],
  // Vues rapprochées : [..., options d'arme ou de boss]
  visee: [0, 4, 6, 0, 0, 0, [['timbre', 4, 16]], { aim: true }],
  recharge: [1, 6, 68, 0, 0.1, 0, [], { reload: 0.45 }],
  percuteur: [1, 6, 68, 0, 0.1, 0, [], { gun: 'percuteur' }],
  fracas: [2, 0, 146, 0, 0, 0, [], { gun: 'fracas' }],
  machines: [0, 0, 22, 0, 0, 0.02, [['timbre', -1.6, 26], ['gong', 1.4, 26.5], ['grelot', 0, 25], ['diapason', 3.6, 30]]],
  resonateur: [4, -22, 293, 0, 0, 0.05, 'boss'],
  bossOuvert: [4, 0, 300, 0, 0, 0.3, 'boss', { open: true }],
};
await mkdir(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: Number(width), height: Number(height) } });
const errors = new Set();
page.on('pageerror', (e) => errors.add(e.stack));
page.on('console', (m) => ['error', 'warning'].includes(m.type()) && errors.add(m.text().slice(0, 1200)));
await page.goto(`${pathToFileURL(html)}?bot`);
await page.waitForTimeout(1200);

const print = await page.evaluate(() => JSON.stringify(Object.values(window.carillon.G.phys).filter(Array.isArray)));
let hash = 5381; for (const c of print) hash = (hash * 33 + c.charCodeAt(0)) >>> 0;
console.log('collisions', hash.toString(16), print.length);

for (const [name, view] of Object.entries(VIEWS)) {
  if (only && !name.includes(only)) continue;
  const cost = await page.evaluate(([zone, x, s, y, yaw, pitch, foes, opt = {}]) => {
    const c = window.carillon; const { G } = c; const p = G.player;
    c.start({}, zone); c.stopBot(); G.god = true;
    p.pos.set(x, y, -s); p.vel.set(0, 0, 0); p.smoothY = y; p.yaw = yaw; p.pitch = pitch;
    for (let i = 0; i < 90; i++) { c.step(1 / 60); }
    if (foes !== 'boss') G.mission.wave(foes); if (opt.gun) { if (!p.owned.includes(opt.gun)) p.owned.push(opt.gun); p.select(opt.gun); }
    for (let i = 0; i < (foes === 'boss' ? 420 : 62); i++) { p.pos.set(x, y, -s); p.vel.set(0, 0, 0); c.step(1 / 60); G.fx.update(1 / 60); }
    if (opt.open) { const b = G.mission.boss; b.phase = 1; for (const e of G.enemies) if (e.type === 'resonator') e.damage(9999); for (let i = 0; i < 150; i++) { p.pos.set(x, y, -s); c.step(1 / 60); G.fx.update(1 / 60); } }
    if (opt.aim) { p.zoom = 1; p.swap = 0; } if (opt.reload) { p.swap = 0; p.reloading = p.weapon.reload * (1 - opt.reload); }
    p.pos.set(x, y, -s); p.yaw = yaw; p.pitch = pitch; p.recoil = 0; p.updateEye(0);
    for (const k of ['hud', 'menu']) document.getElementById(k).hidden = true;
    const gl = document.getElementById('view').getContext('webgl2'); const px = new Uint8Array(4);
    const sync = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    for (let i = 0; i < 40; i++) c.draw(1 / 60); sync();
    const t = performance.now(); for (let i = 0; i < 60; i++) c.draw(1 / 60); sync();
    document.getElementById('hud').hidden = true;
    return (performance.now() - t) / 60;
  }, view);
  await page.screenshot({ path: `${out}/${name}.png` });
  console.log(name.padEnd(12), cost.toFixed(2), 'ms/image');
}
for (const e of errors) console.log('ERREUR', e);
await browser.close();
process.exit(errors.size ? 1 : 0);
