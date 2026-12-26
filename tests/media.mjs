// Images de documentation : clips joués par le robot et bannière. Usage : node tests/media.mjs [clips|stills]
import { chromium } from 'playwright';
import { mkdir } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const mode = process.argv[2] ?? 'clips'; const out = 'tests/output/media'; await mkdir(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const open = async (width, height) => { const p = await browser.newPage({ viewport: { width, height } }); await p.goto(`${pathToFileURL('dist/carillon.html')}?bot`); await p.waitForTimeout(800); return p; };

if (mode === 'clips') {
  // zone, secondes simulées avant la prise, images (15 par seconde)
  const page = await open(960, 540);
  for (const [name, zone, skip, frames] of [['plage', 0, 9, 45], ['cour', 1, 16, 45], ['beffroi', 4, 24, 60]]) {
    await page.evaluate(([z, s]) => { const c = window.carillon; c.start({}, z); c.G.god = true; for (const k of ['menu']) document.getElementById(k).hidden = true; for (let i = 0; i < s * 60; i++) { c.step(1 / 60); if (i % 2) c.G.fx.update(1 / 30); } c.G.hud.zoneT = c.G.hud.subT = 0; }, [zone, skip]);
    for (let f = 0; f < frames; f++) { await page.evaluate(() => { const c = window.carillon; for (let i = 0; i < 4; i++) { c.step(1 / 60); c.draw(1 / 60); } }); await page.screenshot({ path: `${out}/${name}-${String(f).padStart(3, '0')}.jpg`, type: 'jpeg', quality: 92 }); }
  }
} else {
  // zone, x, s, y, lacet, tangage, machines ; vues sans arme ni interface
  const page = await open(1600, 900);
  for (const [name, zone, x, s, y, yaw, pitch, foes] of [['hero', 4, 0, 291, 0, 0.3, 0.17, 'boss'], ['plage', 0, 2, 6, 0, 0.1, 0.05, [['grelot', -2, 13], ['timbre', 3.5, 14], ['grelot', 5, 18]]], ['cour', 1, -4, 68, 0, -0.1, 0.06, [['timbre', -6, 75], ['gong', -1, 75], ['diapason', 2, 78]]], ['galerie', 2, -3, 146, 0, -0.1, 0.02, [['timbre', 0, 154]]], ['bassin', 3, 10, 212, 0, 0.35, 0.05, [['timbre', 6, 220]]], ['fonderie', 2, -8, 147, 0, 1.45, 0.08, []]]) {
    await page.evaluate(([z, x, s, y, yaw, pitch, foes]) => {
      const c = window.carillon; const { G } = c; const p = G.player; c.start({}, z); c.stopBot(); G.god = true; const pin = () => { p.pos.set(x, y, -s); p.vel.set(0, 0, 0); p.yaw = yaw; p.pitch = pitch; };
      for (let i = 0; i < 90; i++) { pin(); c.step(1 / 60); } if (foes !== 'boss') G.mission.wave(foes); for (let i = 0; i < (foes === 'boss' ? 420 : 62); i++) { pin(); c.step(1 / 60); G.fx.update(1 / 60); }
      pin(); p.recoil = 0; p.updateEye(0); p.holder.visible = false; for (const k of ['hud', 'menu']) document.getElementById(k).hidden = true; for (let i = 0; i < 30; i++) c.draw(1 / 60);
    }, [zone, x, s, y, yaw, pitch, foes]);
    await page.evaluate(() => { document.getElementById('hud').style.visibility = 'hidden'; });
    if (name === 'hero') { await page.evaluate(() => { const d = document.createElement('div'); d.id = 'title'; d.innerHTML = '<b>Carillon</b><span>Silence the bells of a salt moon.</span>'; d.style.cssText = 'position:fixed;left:84px;top:300px;color:#fbeee2;font-family:Bahnschrift,sans-serif;display:grid;gap:6px;text-shadow:0 2px 24px #1d1420aa'; d.children[0].style.cssText = 'font-size:150px;line-height:1;font-weight:600'; d.children[1].style.cssText = 'font-size:34px'; document.body.append(d); }); await page.screenshot({ path: `${out}/hero.png`, clip: { x: 0, y: 60, width: 1600, height: 720 } }); await page.evaluate(() => document.getElementById('title').remove()); } else await page.screenshot({ path: `${out}/${name}.png` });
  }
}
await browser.close();
