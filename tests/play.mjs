// Fait jouer le robot en temps accéléré. Usage : node tests/play.mjs [difficulté] [zones|complet] [captures]
// « zones » lance les cinq zones en parallèle ; « complet » enchaîne toute la partie.
import { chromium } from 'playwright'; import { mkdir } from 'node:fs/promises'; import { pathToFileURL } from 'node:url';
const [diff = 'normal', mode = 'zones', shots, level = 'bon'] = process.argv.slice(2); const skill = level === 'faible' ? { turn: 2.2, error: 0.1, react: 0.75 } : {}; await mkdir('tests/output', { recursive: true });
const b = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] }); let bad = 0;
async function run(zone, only) {
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); const errors = new Set(); p.on('pageerror', (e) => errors.add(e.stack)); p.on('console', (m) => m.type() === 'error' && errors.add(m.text().slice(0, 1500)));
  await p.addInitScript((d) => localStorage.setItem('carillon.opts', JSON.stringify({ difficulty: d })), diff); await p.goto(`${pathToFileURL('dist/carillon.html')}?bot`); await p.waitForTimeout(800); if (shots === 'shots' && !zone) await p.screenshot({ path: 'tests/output/menu.png' });
  await p.evaluate((z) => window.carillon.start(...z), [skill, zone]); let i; let mark = 0; let key = ''; const log = [];
  for (let k = 0; k < 120; k++) {
    i = await p.evaluate(() => { const r = window.carillon.run(10); if (r.state === 'play') window.carillon.draw(1 / 60); return r; }); const n = `${i.zone}/${i.step}/${i.n}${i.boss != null ? `/${i.boss}` : ''}/${i.stats.deaths}`; if (n !== key) { key = n; mark = i.time; log.push(`${n}@${Math.round(i.time)}`); }
    if (shots === 'shots' && k % 2 === 0) await p.evaluate(() => window.carillon.watch(1.2)), await p.waitForTimeout(900), await p.screenshot({ path: `tests/output/z${zone}-${String(k).padStart(2, '0')}.png` }); if (i.state !== 'play' || (only && i.zone > zone) || i.time - mark > 180) break;
  }
  const done = i.state === 'end' || (only && i.zone > zone); if (!done || errors.size) bad++;
  console.log(`zone ${zone + 1} ${done ? 'TERMINÉE' : 'BLOQUÉE'} ${i.time}s reprises ${i.stats.deaths} précision ${Math.round(i.stats.hits / i.stats.shots * 100)}% | ${log.join(' ')}`); if (!done) console.log('  ', JSON.stringify(i)); for (const e of errors) console.log('  ERREUR', e);
}
if (mode === 'complet') await run(0, false); else await Promise.all([0, 1, 2, 3, 4].map((z) => run(z, true)));
await b.close(); process.exit(bad ? 1 : 0);
