// Robot joueur pour les tests : mêmes entrées qu'un humain, visée imparfaite et temps de réaction.
import * as THREE from 'three';
import { NavField } from './physics.js';

const V = new THREE.Vector3(); const D = { x: 0, z: 0 };
export class Bot {
  constructor(G, { turn = 4.5, error = 0.035, react = 0.3 } = {}) { Object.assign(this, { G, turn, error, react, seen: 0, navT: 0, side: 1, sideT: 0, ex: 0, ey: 0 }); const n = G.nav; this.nav = Object.assign(Object.create(NavField.prototype), n, { dist: new Uint16Array(n.dist.length), queue: new Int32Array(n.queue.length) }); }

  trace() { const P = this.G.player; const n = this.nav; const c = n.cell(P.pos.x, P.pos.z); return { ...this.last, input: { ...P.input }, vel: P.vel.toArray(), grounded: P.grounded, near: [-n.w - 1, -n.w, -n.w + 1, -1, 0, 1, n.w - 1, n.w, n.w + 1].map((k) => [n.dist[c + k], +n.h[c + k].toFixed(1)]) }; }

  update(dt) {
    const { G } = this; const P = G.player; const I = P.input; const M = G.mission; Object.assign(I, { f: 0, r: 0, fire: false, aim: false, sprint: false, jump: false }); if (P.dead) return;
    let foe = null; let best = 1e9; for (const e of G.enemies) { if (!e.alive || e.spawnT > 0) continue; if (e.type === 'boss' && e.state !== 'open') continue; e.eye(V); const d = V.distanceTo(P.eyePos) * (e.type === 'boss' ? 0.3 : 1); if (d < best && G.phys.clear(P.eyePos, V)) { best = d; foe = e; } }
    if (foe !== this.foe) { this.foe = foe; this.seen = 0; } this.seen += dt; this.sideT -= dt; if (this.sideT < 0) { this.side *= -1; this.sideT = 0.8 + Math.random(); this.ex = (Math.random() - 0.5) * 2 * this.error; this.ey = (Math.random() - 0.5) * 2 * this.error; }
    let goal = M.marker; const threat = G.enemies.find((e) => e.alive && e.type !== 'boss'); if (!goal && threat) goal = threat.pos; if (!goal && !threat && M.zone === 0) goal = V.set(0, 0, -40).clone(); if (M.zone === 4 && M.boss && !threat) goal = null; if (M.active >= 0) goal = G.world.relays[M.active]; const stray = threat && M.active < 0 && !(M.zone === 3 && M.step === 1) && !foe; if (stray) goal = threat.pos;
    const a = P.ammo; const poor = P.owned.every((k) => a[k].mag + a[k].reserve < 20) || P.health < 20; if (poor && !foe) { let bd = 60; for (const s of G.world.stations) { const d = s.distanceTo(P.pos); if (d < bd && s.z < P.pos.z + 40) { bd = d; goal = s; } } }
    let wx = 0; let wz = 0; const range = goal ? Math.hypot(goal.x - P.pos.x, goal.z - P.pos.z) : 0; if (goal && range > (M.active >= 0 ? 6 : poor || goal === M.marker ? 1.3 : 6)) { this.navT -= dt; if (this.navT < 0) { this.navT = 0.4; this.nav.compute(goal.x, goal.z, 200, goal === M.marker ? 0 : goal.y); } if (range > 2.2 && this.nav.dir(P.pos.x, P.pos.z, D, P.pos.y)) { wx = D.x; wz = D.z; } else { wx = (goal.x - P.pos.x) / range; wz = (goal.z - P.pos.z) / range; } }
    this.last = { goal: goal && [goal.x, goal.y, -goal.z].map((v) => +v.toFixed(1)), range, wx, wz, poor, foe: foe?.type };
    let yaw = P.yaw; let pitch = 0;
    if (foe) { foe.eye(V); if (foe.type === 'gong') V.y = foe.pos.y + 2.22 * foe.size; V.sub(P.eyePos); yaw = Math.atan2(-V.x, -V.z) + this.ex; pitch = Math.atan2(V.y, Math.hypot(V.x, V.z)) + this.ey; wx = wx * 0.5 + Math.cos(P.yaw) * this.side * 0.9; wz = wz * 0.5 - Math.sin(P.yaw) * this.side * 0.9; if (P.owned.includes('fracas') && best < 9 && a.fracas.mag + a.fracas.reserve) P.select('fracas'); else if (a.rivet.mag + a.rivet.reserve) P.select('rivet'); else if (P.owned.includes('percuteur')) P.select('percuteur'); if (best < 2.6 && foe.type !== 'boss') P.melee(); if (foe.type === 'gong' && best > 6 && best < 16 && P.grenades && this.seen > 0.8 && Math.random() < dt) P.grenade(); } else if (wx || wz) { yaw = Math.atan2(-wx, -wz); I.sprint = true; }
    const dy = Math.atan2(Math.sin(yaw - P.yaw), Math.cos(yaw - P.yaw)); const m = this.turn * dt; P.yaw += Math.max(-m, Math.min(m, dy)); P.pitch += Math.max(-m, Math.min(m, pitch - P.pitch)); if (foe && Math.abs(dy) < 0.12 && this.seen > this.react) { this.trig = !this.trig; I.fire = P.weapon.auto || this.trig; }
    const s = Math.sin(P.yaw); const c = Math.cos(P.yaw); I.f = -s * wx - c * wz; I.r = c * wx - s * wz; if (I.f <= 0) I.sprint = false; if (M.boss?.waves.some((w) => { const d = Math.hypot(P.pos.x - w.p.x, P.pos.z - w.p.z) - w.r; return d > 1 && d < 3; })) I.jump = true; M.prompt()?.run();
    // Débloque le robot s'il piétine contre un obstacle.
    if ((wx || wz) && Math.hypot(P.vel.x, P.vel.z) < 0.6) { this.stuck = (this.stuck || 0) + dt; if (this.stuck > 0.6) { I.jump = true; this.stuck = 0; } } else this.stuck = 0;
  }
}
