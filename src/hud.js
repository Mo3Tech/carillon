import * as THREE from 'three';
import { ZONES } from './world.js';
import { PLAYER, WEAPONS } from './config.js';

const $ = (id) => document.getElementById(id); const V = new THREE.Vector3();
const set = (el, k, v) => { if (el[`_${k}`] !== v) { el[`_${k}`] = v; if (k === 'text') el.textContent = v; else el.style.setProperty(k, v); } };

export class Hud {
  constructor() { this.toasts = []; this.hitT = 0; this.warnT = 0; this.subT = 0; this.zoneT = 0; const c = $('ticks'); for (let a = 0; a < 360; a += 15) { const i = document.createElement('i'); i.textContent = { 0: 'N', 90: 'E', 180: 'S', 270: 'O' }[a] ?? '·'; i.dataset.a = a; c.append(i); } this.ticks = [...c.children]; }

  objective(t) { $('goal').textContent = t; $('goal').animate([{ opacity: 0, transform: 'translateX(-14px)' }, { opacity: 1, transform: 'none' }], 350); }
  subtitle(who, t, d) { $('sub').innerHTML = ''; const b = document.createElement('b'); b.textContent = who; $('sub').append(b, t); $('sub').classList.add('on'); this.subT = d; }
  zone(i) { $('zone-n').textContent = `${i + 1} / ${ZONES.length}`; $('zone-t').textContent = ZONES[i].name; $('zone').classList.add('on'); this.zoneT = 3.5; }
  toast(t) { const e = document.createElement('div'); e.textContent = t; $('toasts').prepend(e); setTimeout(() => e.remove(), 2600); while ($('toasts').children.length > 5) $('toasts').lastChild.remove(); }
  hit(crit, kill) { const h = $('hit'); h.className = kill ? 'kill' : crit ? 'crit' : ''; this.hitT = kill ? 0.28 : 0.13; }
  warn(t) { $('warn').textContent = t; this.warnT = 1.1; }
  boss(n) { $('boss').hidden = !n; if (n) $('boss-n').textContent = n; }
  bossHp(v, s, r) { set($('boss-f'), 'width', `${(v * 100).toFixed(1)}%`); set($('boss-s'), 'text', r ? `${s} (${r})` : s); }
  dead(on) { $('dead').hidden = !on; }
  damage(from, p, shielded, broke) {
    if (shielded) $('aegis').animate([{ opacity: broke ? 0.9 : 0.35 }, { opacity: 0 }], broke ? 800 : 300); if (!shielded || broke) $('vig').animate([{ opacity: 0.9 }, { opacity: 0 }], 450); if (!from) return; const a = Math.atan2(from.x - p.pos.x, -(from.z - p.pos.z)) + p.yaw; const e = document.createElement('i'); e.style.transform = `rotate(${a}rad)`; $('dirs').append(e); setTimeout(() => e.remove(), 800);
  }

  update(dt, G) {
    const P = G.player; const M = G.mission; const w = P.weapon; const a = P.ammo[P.id];
    const level = P.shield / PLAYER.shield; set($('shield-f'), 'width', `${(level * 100).toFixed(1)}%`); const bar = $('vitals').classList; bar.toggle('weak', level <= 0.25 && !P.charging); bar.toggle('empty', level <= 0 && !P.dead); bar.toggle('charging', P.charging && level < 1); $('low').style.opacity = P.shield <= 0 && !P.dead ? 0.5 + Math.sin(G.time * 8) * 0.2 : 0;
    set($('mag'), 'text', String(a.mag)); set($('res'), 'text', String(a.reserve)); set($('gun'), 'text', w.name); $('mag').classList.toggle('low', a.mag <= w.mag * 0.25); set($('nades'), 'text', '●'.repeat(P.grenades) + '○'.repeat(Math.max(0, 4 - P.grenades))); set($('slots'), 'text', P.owned.map((k, i) => `${i + 1} ${WEAPONS[k].name}`).join('   '));
    const gap = 5 + (w.spread + P.bloom) * 420 * (1 - P.zoom * 0.5) + (P.sprinting ? 10 : 0); set($('cross'), '--g', `${gap.toFixed(1)}px`); $('cross').classList.toggle('foe', G.aimFoe); $('scope').classList.toggle('on', P.zoom > 0.8 && P.id === 'percuteur'); $('cross').style.opacity = P.dead || (P.zoom > 0.8 && P.id === 'percuteur') ? 0 : 1;
    this.hitT -= dt; $('hit').style.opacity = this.hitT > 0 ? 1 : 0; this.warnT -= dt; $('warn').style.opacity = this.warnT > 0 ? 1 : 0; this.subT -= dt; if (this.subT < 0) $('sub').classList.remove('on'); this.zoneT -= dt; if (this.zoneT < 0) $('zone').classList.remove('on');
    const p = M.prompt(); $('prompt').hidden = !p || P.dead; if (p) set($('prompt-t'), 'text', p.text); const g = M.progress; $('prog').hidden = !g; if (g) { set($('prog-f'), 'width', `${Math.min(100, g.v * 100).toFixed(1)}%`); set($('prog-t'), 'text', g.label); $('prog').classList.toggle('bad', g.bad); }
    const yaw = -P.yaw * 180 / Math.PI; for (const t of this.ticks) { const d = ((t.dataset.a - yaw + 540) % 360 + 360) % 360 - 180; t.style.transform = `translateX(${d * 3.2}px)`; t.style.opacity = Math.abs(d) < 60 ? 1 - Math.abs(d) / 60 : 0; }
    const m = $('mark'); m.hidden = !M.marker || P.dead; if (M.marker) {
      const dist = M.marker.distanceTo(P.pos); V.copy(M.marker).project(G.camera); let x = V.x; let y = V.y; if (V.z > 1) { x = -x; y = -Math.abs(y) - 0.3; } const k = Math.max(Math.abs(x) / 0.88, Math.abs(y) / 0.72, 1); x /= k; y /= k;
      m.style.transform = `translate(${((x + 1) / 2 * innerWidth).toFixed(1)}px, ${((1 - y) / 2 * innerHeight).toFixed(1)}px)`; m.style.opacity = P.zoom > 0.5 ? 0.35 : 1; set($('mark-d'), 'text', `${Math.round(dist)} m`);
    }
  }
}
