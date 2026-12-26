// Fluidité réelle : images par seconde, seconde par seconde, pendant un combat affiché en temps réel.
// Usage : node tests/perf.mjs [largeur] [hauteur] [secondes] [zone] [fichier.html]
import { chromium } from 'playwright';
import { pathToFileURL } from 'node:url';

const [w = 1920, h = 1080, seconds = 12, zone = 1, html = 'dist/carillon.html'] = process.argv.slice(2);
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: Number(w), height: Number(h) } });
await page.goto(`${pathToFileURL(html)}?bot`);
await page.waitForTimeout(500);
const r = await page.evaluate(([sec, z]) => new Promise((done) => {
  const c = window.carillon; c.start({}, z); c.G.god = true;
  const times = []; const hitches = []; let programs = 0; let last = performance.now(); const t0 = last;
  const tick = (now) => {
    const dt = Math.min(0.1, Math.max(0.001, (now - last) / 1000)); times.push([now - t0, now - last]); last = now;
    const n = Math.ceil(dt / 0.02); for (let i = 0; i < n; i++) c.step(dt / n); c.draw(dt); const pn = c.renderer?.info.programs.length; if (dt > 0.04 || pn !== programs) hitches.push(`${((now - t0) / 1000).toFixed(1)}s:${(dt * 1000).toFixed(0)}ms/${pn}prog`); programs = pn;
    if (now - t0 < sec * 1000) requestAnimationFrame(tick);
    else { const per = Array.from({ length: sec }, (_, k) => times.filter(([t]) => t >= k * 1000 && t < (k + 1) * 1000).length); const d = times.slice(5).map((t) => t[1]).sort((a, b) => a - b); done({ per, p50: d[Math.floor(d.length * 0.5)], p99: d[Math.floor(d.length * 0.99)], max: d.at(-1), hitches, last: c.renderer?.info.programs.map((p) => p.name).join(' ') }); }
  };
  requestAnimationFrame(tick);
}), [Number(seconds), Number(zone)]);
console.log(`${html} ${w}x${h} zone ${Number(zone) + 1} | img/s ${r.per.join(' ')} | médiane ${r.p50.toFixed(1)} ms, 99e centile ${r.p99.toFixed(1)} ms, max ${r.max.toFixed(0)} ms`);
console.log('  à-coups et nouveaux shaders :', r.hitches.join(' '));
await browser.close();
