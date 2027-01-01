import * as THREE from 'three';
import { ENEMIES, BOSS } from './config.js';
import { makeModel, makeBoss, makeResonator } from './models.js';

const V = new THREE.Vector3(); const D = { x: 0, z: 0 };
const rand = (a, b) => a + Math.random() * (b - a);
const AMBER = [2.6, 1.1, 0.35]; const PORCELAIN = [1.3, 1.2, 1.05];
const turn = (a, b, m) => { const d = Math.atan2(Math.sin(b - a), Math.cos(b - a)); return a + Math.max(-m, Math.min(m, d)); };

// Volumes d'impact : [hauteur, rayon, critique]
const PARTS = {
  grelot: [[0.46, 0.52, false]], timbre: [[1.8, 0.24, true], [1.2, 0.56, false], [0.45, 0.32, false]],
  gong: [[2.22, 0.24, true], [1.45, 0.82, false], [0.55, 0.5, false]], diapason: [[0.1, 0.24, true], [0.3, 0.55, false], [-0.5, 0.3, false]],
  resonator: [[1.6, 0.85, false], [0.6, 0.8, false]],
};

export function raySphere(o, d, cx, cy, cz, r) {
  const x = o.x - cx; const y = o.y - cy; const z = o.z - cz; const b = x * d.x + y * d.y + z * d.z; const c = x * x + y * y + z * z - r * r;
  if (c < 0) return 0; const q = b * b - c; if (q < 0 || b > 0) return -1; return -b - Math.sqrt(q);
}

class Enemy {
  constructor(G, type, x, z) {
    const c = type === 'resonator' ? { name: 'Résonateur', hp: BOSS.resonatorHp, shield: 0, speed: 0, radius: 0.9, height: 2.6, score: 150, size: BOSS.resonatorSize } : ENEMIES[type];
    Object.assign(this, { G, type, c, size: c.size, radius: c.radius * (1 + (c.size - 1) * 0.4), height: c.height * c.size, hp: c.hp * G.diff.hp, shield: c.shield * G.diff.hp, alive: true, grounded: false });
    this.maxShield = this.shield; this.pos = new THREE.Vector3(x, 0, z); this.vel = new THREE.Vector3(); this.yaw = Math.random() * 6; this.age = 0;
    this.model = type === 'resonator' ? makeResonator() : makeModel(type); G.scene.add(this.model);
    this.think = Math.random() * 0.2; this.strafe = Math.random() < 0.5 ? 1 : -1; this.strafeT = rand(1, 2.5); this.cool = rand(1.2, 2.6); this.state = 'idle'; this.t = 0; this.flash = 0; this.stagger = 0; this.los = false; this.lastHit = -9; this.phase = Math.random() * 6;
    this.spawnT = type === 'resonator' ? 0 : 0.8; this.alt = rand(4.2, 6);
    if (c.fly) this.pos.y = this.alt;
    if (this.spawnT) { G.audio.play('spawn', this.pos); G.fx.ring(V.set(x, 0.1, z), 2, AMBER, 0.7); for (let i = 0; i < 16; i++) G.fx.spark(x + rand(-0.5, 0.5), rand(0, 5), z + rand(-0.5, 0.5), 0, -4, 0, AMBER, 0.12, 0.7); }
  }

  eye(out) { return out.set(this.pos.x, this.pos.y + (this.c.fly ? 0.1 * this.size : this.height * 0.65), this.pos.z); }

  // Renvoie {t, crit, block} pour un rayon.
  hit(o, d) {
    let best = null;
    for (const [y, r, crit] of PARTS[this.type]) { const t = raySphere(o, d, this.pos.x, this.pos.y + y * this.size, this.pos.z, r * this.size); if (t >= 0 && (!best || t < best.t - (crit ? 0.35 : 0))) best = { t, crit }; }
    if (best && this.type === 'gong' && !best.crit) {
      const front = d.x * -Math.sin(this.yaw) + d.z * -Math.cos(this.yaw);
      if (front < -0.3 && this.stagger <= 0) best.block = true; else if (front > 0.4) best.crit = true;
    }
    return best;
  }

  damage(n, { crit = false, stagger = 0, dir = null } = {}) {
    if (!this.alive) return false;
    this.flash = 1; this.lastHit = this.G.time;
    if (this.shield > 0) {
      this.shield -= n;
      if (this.shield > 0) return false;
      n = -this.shield * 0.5; this.shield = 0; this.stagger = 0.6; this.G.audio.play('crack', this.pos); this.G.fx.burst(this.eye(V), 24, AMBER, { speed: 6 });
    }
    this.hp -= n; if (stagger) { this.stagger = Math.max(this.stagger, stagger); this.release(); this.state = 'idle'; }
    if (dir && !this.c.fly && this.c.speed && this.type !== 'gong') { this.vel.x += dir.x * n * 0.05; this.vel.z += dir.z * n * 0.05; }
    if (this.hp <= 0) { this.die(crit); return true; }
    return false;
  }

  release() { if (this.token) { this.token = false; this.G.tokens--; } }

  die(crit) {
    const { G } = this; this.alive = false; this.release(); G.scene.remove(this.model); this.beam?.removeFromParent();
    const p = this.eye(V).clone(); const big = this.type === 'gong' || this.type === 'resonator';
    G.fx.shatter(p, big ? 40 : this.type === 'grelot' ? 12 : 22, this.radius * 0.8, big ? 8 : 6); G.fx.burst(p, big ? 60 : 26, AMBER, { speed: big ? 9 : 6, size: 0.16 }); G.fx.flash(p, AMBER, big ? 120 : 50); if (big) G.fx.ring(p, 4, AMBER);
    for (let i = 0; i < (big ? 9 : 4); i++) G.fx.smoke(p.x + rand(-0.3, 0.3), p.y + rand(-0.3, 0.3), p.z + rand(-0.3, 0.3), rand(-1, 1), rand(0.3, 1.2), rand(-1, 1), [0.5, 0.38, 0.38], big ? 1.9 : 1.1, rand(0.8, 1.5), 0.42);
    G.audio.play(big ? 'bigcrack' : 'crack', p); G.onKill(this, crit);
  }

  update(dt) {
    const { G } = this; const P = G.player; this.age += dt; this.t += dt; this.flash = Math.max(0, this.flash - dt * 7);
    if (this.type === 'resonator') { this.animate(dt); return; }
    if (this.spawnT > 0) { this.spawnT -= dt; this.animate(dt); return; }
    this.stagger -= dt; this.cool -= dt; this.strafeT -= dt; this.think -= dt;
    if (this.strafeT < 0) { this.strafe *= -1; this.strafeT = rand(1, 2.8); }
    const dx = P.pos.x - this.pos.x; const dz = P.pos.z - this.pos.z; const dist = Math.hypot(dx, dz); const want = Math.atan2(-dx, -dz);
    if (this.think < 0) { this.think = 0.18 + Math.random() * 0.1; this.los = !P.dead && dist < 60 && G.phys.clear(this.eye(V), P.eyePos); }
    if (this.maxShield && G.time - this.lastHit > 6 && this.shield < this.maxShield) this.shield = Math.min(this.maxShield, this.shield + dt * 14);
    let mx = 0; let mz = 0; let sp = this.c.speed; const nx = dx / (dist || 1); const nz = dz / (dist || 1);
    const follow = () => { const d = G.nav.dir(this.pos.x, this.pos.z, D, this.pos.y); if (d) { mx = d.x; mz = d.z; } else { mx = nx; mz = nz; } };
    if (P.dead || this.stagger > 0) sp = 0; else this[this.type](dt, dist, { nx, nz, follow, set: (x, z, k = 1) => { mx = x; mz = z; sp *= k; } });
    if (this.stagger <= 0 && !this.lock) { const face = this.los || !(mx || mz) ? want : Math.atan2(-mx, -mz); this.yaw = turn(this.yaw, face, dt * (this.type === 'gong' ? 1.5 : 6)); }
    // Séparation entre machines
    for (const e of G.enemies) { if (e === this || !e.alive) continue; const ax = this.pos.x - e.pos.x; const az = this.pos.z - e.pos.z; const l = Math.hypot(ax, az); const m = this.radius + e.radius + 0.35; if (l < m && l > 0.001) { mx += ax / l * 0.9; mz += az / l * 0.9; } }
    const l = Math.hypot(mx, mz); if (l > 1) { mx /= l; mz /= l; }
    const k = Math.min(1, dt * (this.grounded || this.c.fly ? 7 : 0.6)); this.vel.x += (mx * sp - this.vel.x) * k; this.vel.z += (mz * sp - this.vel.z) * k;
    if (this.c.fly) {
      const roof = this.pos.z < -140 && this.pos.z > -204 ? 3.4 : 99; this.vel.y = (Math.min(this.alt, roof) + Math.sin(this.age * 1.6 + this.phase) * 0.5 - this.pos.y) * 1.5;
      const y = this.pos.y; this.pos.y -= 0.7; G.phys.move(this, dt); if (this.pos.y < y - 2.5) this.pos.y = y; this.pos.y += 0.7;
    } else { this.vel.y -= 16 * dt; G.phys.move(this, dt); }
    // Filet de sécurité : une machine coincée hors de vue est replacée à côté.
    if (this.los || P.dead || !this.anchor || Math.hypot(this.pos.x - this.anchor.x, this.pos.z - this.anchor.z) > 1.5) { this.anchor = { x: this.pos.x, z: this.pos.z }; this.stuck = 0; } else this.stuck += dt;
    if (this.stuck > 5) { this.stuck = 0; const p = G.nav.free(this.pos.x + rand(-5, 5), this.pos.z + rand(-5, 5)); const c = G.nav.cell(p.x, p.z); if (G.nav.dist[c] < 65535) { this.pos.set(p.x, this.c.fly ? this.alt : 0, p.z); this.vel.set(0, 0, 0); this.release(); this.state = 'idle'; } }
    this.animate(dt);
  }

  grelot(dt, dist, m) {
    const { G } = this; const P = G.player;
    if (this.state === 'wind') { m.set(0, 0); if (this.t > 0.45) { this.state = 'leap'; this.t = 0; const k = Math.min(11, 5 + dist * 1.1); this.vel.set(m.nx * k, 4.6, m.nz * k); this.grounded = false; G.audio.play('lunge', this.pos); } return; }
    if (this.state === 'leap') {
      m.set(m.nx, m.nz); if (dist < 1.15 && Math.abs(P.pos.y + 0.8 - this.pos.y - 0.4) < 1.3) { P.hurt(17, this.pos); this.state = 'idle'; this.cool = 1.6; this.vel.x = -m.nx * 6; this.vel.z = -m.nz * 6; } else if (this.grounded && this.t > 0.2) { this.state = 'idle'; this.cool = 1.2; }
      return;
    }
    if (this.los && dist < 6 && this.cool < 0 && this.grounded) { this.state = 'wind'; this.t = 0; } else if (this.cool > 0.4 && dist < 5) m.set(-m.nx * 0.4 - m.nz * this.strafe, -m.nz * 0.4 + m.nx * this.strafe, 0.8); else m.follow();
  }

  timbre(dt, dist, m) {
    const { G } = this; const shaken = this.shield <= 0 && G.time - this.lastHit < 2.5;
    if (!this.los) m.follow(); else if (shaken || dist < 7) m.set(-m.nx * 0.8 - m.nz * this.strafe * 0.6, -m.nz * 0.8 + m.nx * this.strafe * 0.6); else m.set(-m.nz * this.strafe + (dist > 18 ? m.nx : 0), m.nx * this.strafe + (dist > 18 ? m.nz : 0), 0.75);
    if (this.state === 'aim') { if (this.t > 0.4) { this.state = 'burst'; this.t = 0; this.shots = 0; } } else if (this.state === 'burst') {
      if (this.t > this.shots * 0.15) { this.shots++; if (this.los) { this.shootAt(17, 9, 0.045, 0.09); G.audio.play('bolt', this.pos); } }
      if (this.shots >= 3) { this.state = 'idle'; this.cool = rand(1.3, 2.4); this.release(); }
    } else if (this.los && this.cool < 0 && this.take()) { this.state = 'aim'; this.t = 0; }
  }

  gong(dt, dist, m) {
    const { G } = this;
    if (this.state === 'aim') { m.set(0, 0); if (this.t > 0.9) { this.state = 'idle'; this.cool = rand(2.2, 3.2); this.release(); if (this.los) { this.shootAt(12, 34, 0.02, 0.3, 2.6); G.audio.play('heavy', this.pos); } } return; }
    if (dist < 2.4 && this.cool < 1.4) { this.cool = 2.4; G.player.hurt(38, this.pos); G.player.vel.x += m.nx * 11; G.player.vel.z += m.nz * 11; G.audio.play('heavy', this.pos); G.fx.ring(V.copy(this.pos).setY(0.3), 3, AMBER, 0.3); }
    if (!this.los || dist > 6) m.follow(); else m.set(m.nx, m.nz, 0.7);
    if (this.los && this.cool < 0 && dist > 4 && this.take()) { this.state = 'aim'; this.t = 0; G.audio.play('charge', this.pos); }
  }

  diapason(dt, dist, m) {
    const { G } = this; const P = G.player;
    if (!this.beam) { this.beam = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1, 5).rotateX(Math.PI / 2).translate(0, 0, 0.5), new THREE.MeshBasicMaterial({ fog: false, color: new THREE.Color(3, 0.7, 0.3), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); G.scene.add(this.beam); this.aim = new THREE.Vector3(); }
    this.lock = false; this.beam.visible = false;
    if (this.state === 'aim') {
      m.set(0, 0); this.eye(V); if (this.t < 1.25) this.aim.copy(P.eyePos).setY(P.eyePos.y - 0.35).sub(V).normalize(); else this.lock = true;
      const h = G.phys.ray(V, this.aim, 80); const len = h ? h.t : 80; this.beam.visible = true; this.beam.position.copy(V); this.beam.lookAt(V.x + this.aim.x, V.y + this.aim.y, V.z + this.aim.z); this.beam.scale.set(this.lock ? 2.6 : 1, this.lock ? 2.6 : 1, len); this.beam.material.opacity = this.lock ? 0.9 : 0.25 + 0.3 * this.t;
      if (this.t > 1.6) {
        this.state = 'idle'; this.cool = rand(2.4, 3.6); this.release(); this.lock = false; G.audio.play('sniper', this.pos); G.fx.tracer(V.clone(), V.clone().addScaledVector(this.aim, len), [3, 1, 0.4], 4, 0.18);
        const t = Math.min(...[1.45, 0.8, 0.3].map((y) => { const q = raySphere(V, this.aim, P.pos.x, P.pos.y + y, P.pos.z, 0.42); return q < 0 ? 999 : q; })); if (t < len) P.hurt(42, this.pos);
      }
      return;
    }
    if (!this.los) m.follow(); else m.set(-m.nz * this.strafe + (dist > 24 ? m.nx : dist < 11 ? -m.nx : 0), m.nx * this.strafe + (dist > 24 ? m.nz : dist < 11 ? -m.nz : 0), 0.8);
    if (this.los && this.cool < 0 && this.take()) { this.state = 'aim'; this.t = 0; G.audio.play('charge', this.pos); }
  }

  // Jeton d'attaque : limite le nombre de tireurs simultanés.
  take() { if (this.G.tokens >= this.G.diff.tokens) return false; this.G.tokens++; this.token = true; return true; }

  shootAt(speed, dmg, spread, r, splash = 0) {
    const { G } = this; const P = G.player; const o = this.eye(new THREE.Vector3()); const f = this.c.radius * this.size + 0.25; o.x -= Math.sin(this.yaw) * f; o.z -= Math.cos(this.yaw) * f;
    const t = o.distanceTo(P.eyePos) / speed; const v = P.eyePos.clone().setY(P.eyePos.y - 0.4).add(V.set(P.vel.x, 0, P.vel.z).multiplyScalar(t * 0.45)).sub(o).normalize();
    v.x += rand(-spread, spread); v.y += rand(-spread, spread); v.z += rand(-spread, spread); G.bolt(o, v.normalize().multiplyScalar(speed), { dmg, r, splash, from: this.pos.clone() }); G.fx.burst(o, 5, AMBER, { speed: 2, life: 0.15 }); this.recoil = splash ? 1.6 : 1;
  }

  // Présentation seule : aucune valeur de jeu n'est modifiée ici.
  animate(dt) {
    const u = this.model.userData; const m = this.model; const { G } = this; const ease = (k) => Math.min(1, dt * k);
    m.position.copy(this.pos); m.rotation.y = this.yaw; const s = this.spawnT > 0 ? 1 - this.spawnT / 0.8 : 1; const pop = s < 1 ? 1 - (1 - s) ** 3 + Math.sin(s * Math.PI) * 0.14 : 1; m.scale.set(pop, Math.max(0.01, pop * (1 + (1 - s) * 0.9)), pop).multiplyScalar(this.size);
    const winding = this.state === 'aim' || this.state === 'wind'; const heat = this.flash * 3 + (winding ? 1.5 + this.t * 3 : 0); u.core.color.setRGB(3 + heat, 1.15 + heat * 0.7, 0.3 + heat * 0.5);
    if (u.aura) { const k = Math.min(2.4, 0.8 + heat * 0.32 + Math.sin(this.age * 5 + this.phase) * 0.06); u.aura.material.color.setRGB(0.75 * k, 0.28 * k, 0.07 * k); u.aura.scale.setScalar(u.aura.userData.size * (0.9 + k * 0.16)); }
    const sin = Math.sin(this.yaw); const cos = Math.cos(this.yaw); const fwd = -(this.vel.x * sin + this.vel.z * cos); const side = this.vel.x * cos - this.vel.z * sin; const sp = Math.hypot(this.vel.x, this.vel.z); const before = this.phase; this.phase += sp * dt * 2.4;
    this.lean = (this.lean || 0) + (fwd - (this.lean || 0)) * ease(6); this.roll = (this.roll || 0) + (side - (this.roll || 0)) * ease(6); this.recoil = (this.recoil || 0) * Math.exp(-dt * 9); const jolt = this.flash * 0.07;

    if (u.roll) { // grelot : se tasse avant le bond, s'étire en l'air
      const wind = this.state === 'wind' ? Math.min(1, this.t / 0.45) : 0; const leap = this.state === 'leap' && !this.grounded ? 1 : 0; this.squash = (this.squash || 0) + ((leap ? 0.22 : -wind * 0.26) - (this.squash || 0)) * ease(16);
      u.roll.rotation.x -= sp * dt * 2.1 + wind * dt * 26; u.roll.position.y = 0.46 + this.squash * 0.3 + (wind ? Math.sin(this.age * 60) * 0.02 : 0); m.scale.y *= 1 + this.squash; m.scale.x *= 1 - this.squash * 0.45 + jolt; m.scale.z *= 1 - this.squash * 0.45 + jolt; m.rotation.z = -this.roll * 0.05;
      this.puff = (this.puff || 0) - dt * (sp * 0.6 + wind * 14); if (this.puff < 0 && this.grounded) { this.puff = 1; G.fx.dust(this.pos, 1, 0.5, 0.55); } if (leap) G.fx.spark(this.pos.x, this.pos.y + 0.45, this.pos.z, rand(-0.4, 0.4), rand(-0.4, 0.4), rand(-0.4, 0.4), AMBER, 0.12, 0.35);
    }
    if (u.body && !this.c.fly) {
      const heavy = this.type === 'gong'; const stun = this.stagger > 0; u.body.rotation.x += ((stun ? 0.42 : -this.lean * (heavy ? 0.055 : 0.04)) + this.recoil * 0.16 + jolt * 2 - u.body.rotation.x) * ease(12); u.body.rotation.z = Math.sin(this.phase) * (heavy ? 0.085 : 0.05) - this.roll * 0.035 + (stun ? Math.sin(this.age * 38) * 0.05 : 0); u.body.rotation.y = heavy ? Math.sin(this.phase) * 0.09 : Math.sin(this.age * 1.3 + this.strafe) * 0.07 * (this.state === 'idle' ? 1 : 0);
      u.body.position.y = (heavy ? 1.3 : 1.02) + Math.abs(Math.sin(this.phase)) * (heavy ? 0.09 : 0.06) + Math.sin(this.age * 2.2) * 0.012; u.body.position.z = this.recoil * 0.12;
      if (heavy && Math.floor(before / Math.PI) !== Math.floor(this.phase / Math.PI) && this.grounded) { G.fx.dust(this.pos, 8, 1.7, 1.2); const near = this.pos.distanceTo(G.player.pos); if (near < 16) { G.shake(0.1 * (1 - near / 16)); G.audio.play('stomp', this.pos); } }
    }
    if (u.gun) { u.gun.position.z = -0.05 + this.recoil * 0.16; u.gun.rotation.x = this.state === 'aim' ? -0.05 : Math.sin(this.age * 1.7) * 0.05; }
    if (this.c.fly) {
      u.body.rotation.x += (-this.lean * 0.07 + this.recoil * 0.3 - u.body.rotation.x) * ease(8); u.body.rotation.z = Math.sin(this.age * 2) * 0.1 - this.roll * 0.07; u.body.rotation.y = this.state === 'aim' ? 0 : Math.sin(this.age) * 0.5; const buzz = this.state === 'aim' ? 0.05 + this.t * 0.03 : 0.012; u.tines.forEach((t, i) => { t.rotation.z = Math.sin(this.age * 70) * buzz * (i ? 1 : -1); });
      u.gyro.rotation.y += dt * (this.state === 'aim' ? 14 : 2.5); u.gyro.rotation.x = Math.sin(this.age * 1.1) * 0.35; if (Math.random() < dt * 14) G.fx.spark(this.pos.x, this.pos.y - 1.05 * this.size, this.pos.z, rand(-0.3, 0.3), -1.2, rand(-0.3, 0.3), AMBER, 0.09, 0.6);
    }
    // Pas : la patte levée avance, celle au sol pousse vers l'arrière.
    u.legs?.forEach((l, i) => { const k = Math.min(1, sp / 1.5); if (this.type === 'gong') { l.rotation.x = Math.sin(this.phase + i * Math.PI) * 0.45 * k; l.position.y = 1 + Math.max(0, Math.cos(this.phase + i * Math.PI)) * 0.13 * k; } else { const q = this.phase * 1.4 + i * 2.094; l.rotation.z = Math.sin(q) * 0.16 * k; l.position.y = 1.02 + Math.max(0, Math.cos(q)) * 0.2 * k; l.position.x = l.userData.x ??= l.position.x; } });
    if (u.shield) { u.shield.visible = this.shield > 0; u.shield.material.uniforms.power.value = 0.28 + this.flash * 1.6; }
    if (u.disc) { u.disc.rotation.z += dt * (this.state === 'aim' ? 9 : 0.5); u.disc.position.z = -0.75 - (this.state === 'aim' ? Math.min(0.14, this.t * 0.2) : 0) + this.flash * 0.05; }
    if (u.ring) { u.ring.position.y = 1.7 + Math.sin(this.age * 1.8) * 0.75; u.ring.rotation.z += dt; m.rotation.y = this.age * 0.35; u.pipes.forEach((p, i) => { p.position.y = 0.4 + Math.max(0, Math.sin(this.age * 5 - i * 1.05)) * 0.12 + this.flash * 0.05; }); if (Math.random() < dt * 10) G.fx.spark(this.pos.x + rand(-0.4, 0.4), 2.9, this.pos.z + rand(-0.4, 0.4), 0, 2.2, 0, AMBER, 0.12, 0.9); }
  }
}

export class Boss {
  constructor(G) {
    this.G = G; this.type = 'boss'; this.c = { name: 'Bourdon', score: 3000 }; this.model = makeBoss(); G.scene.add(this.model); this.center = G.world.arena.clone(); this.pos = this.center.clone().setY(22); this.height = 6 * BOSS.size; this.radius = 3.4 * BOSS.size; this.model.scale.setScalar(BOSS.size); this.vel = new THREE.Vector3();
    this.phase = 0; this.max = BOSS.phaseHp * G.diff.hp; this.hp = this.max; this.alive = true; this.state = 'arrive'; this.t = 0; this.attack = 3; this.kind = 0; this.flash = 0; this.waves = []; this.yaw = 0; this.age = 0; this.bloom = 0;
  }

  get ratio() { return Math.max(0, (BOSS.phases - 1 - this.phase + this.hp / this.max) / BOSS.phases); }
  eye(out) { return out.copy(this.pos).setY(this.pos.y - 2.2 * BOSS.size); }

  hit(o, d) {
    const c = raySphere(o, d, this.pos.x, this.pos.y - 2.3 * BOSS.size, this.pos.z, 1.35 * BOSS.size); const b = raySphere(o, d, this.pos.x, this.pos.y + 0.6 * BOSS.size, this.pos.z, 3 * BOSS.size); const open = this.state === 'open';
    if (open && c >= 0 && (b < 0 || c < b + 1)) return { t: c, crit: true }; const t = b >= 0 ? b : c; return t >= 0 ? { t, crit: false, block: !open } : null;
  }

  damage(n) {
    if (this.state !== 'open') return false; this.hp -= n; this.flash = 1;
    if (this.hp > 0) return false;
    this.phase++; this.G.fx.shatter(this.pos, 60, 3, 11); this.G.audio.play('bigcrack');
    if (this.phase >= BOSS.phases) { this.alive = false; this.state = 'dying'; this.t = 0; for (const e of this.G.enemies) if (e !== this && e.alive) e.damage(9999); this.G.bolts.length = 0; return true; }
    this.hp = this.max; this.G.mission.say(this.phase === 1 ? 'La coque se fend ! Il reconstruit ses résonateurs.' : 'Encore une volée et il cède. Tiens bon.'); for (let i = 0; i < 14; i++) this.G.fx.smoke(this.pos.x + rand(-3, 3), this.pos.y + rand(-2, 3), this.pos.z + rand(-3, 3), rand(-3, 3), rand(0, 2), rand(-3, 3), [0.5, 0.36, 0.34], 3, rand(1.2, 2.2), 0.45); this.close(); return false;
  }

  close() {
    this.state = 'closed'; this.t = 0; this.attack = 2.5; const { G } = this; const spots = [[-22, 300], [22, 300], [0, 336], [-24, 328], [24, 328]].sort(() => Math.random() - 0.5).slice(0, 3);
    for (const [x, s] of spots) { const p = G.nav.free(x, -s); G.enemies.push(new Enemy(G, 'resonator', p.x, p.z)); G.fx.ring(new THREE.Vector3(p.x, 0.2, p.z), 3, AMBER, 0.8); }
  }

  update(dt) {
    const { G } = this; const P = G.player; this.t += dt; this.age += dt; this.flash = Math.max(0, this.flash - dt * 6); const u = this.model.userData; const open = this.state === 'open';
    if (this.state === 'arrive' && this.t > 4) this.close();
    if (this.state === 'closed' && !G.enemies.some((e) => e.type === 'resonator' && e.alive)) { this.state = 'open'; this.t = 0; this.attack = 2.4; G.audio.play('bigcrack'); G.mission.say('Il est exposé. Vise le battant !'); }
    if (open && this.t > BOSS.openTime) { G.mission.say('Il se referme. Brise les nouveaux résonateurs.'); this.close(); }
    const y = this.state === 'dying' ? 5.5 - Math.min(2, this.t * 0.4) : open ? 5.8 : 9.6; this.pos.y += (y - this.pos.y) * Math.min(1, dt * 1.6);
    this.pos.x = this.center.x + Math.sin(this.age * 0.35) * 5; this.pos.z = this.center.z + Math.cos(this.age * 0.27) * 4;
    if (this.state === 'open' || this.state === 'closed') { this.attack -= dt; if (this.attack < 0 && !P.dead) this.strike(); }
    // Ondes de choc au sol : on les saute.
    for (const w of this.waves) {
      w.r += dt * 13; w.mesh.scale.set(w.r, 1, w.r); w.mesh.material.opacity = Math.max(0, 1 - w.r / 40);
      const d = Math.hypot(P.pos.x - w.p.x, P.pos.z - w.p.z); if (!w.done && Math.abs(d - w.r) < 0.7 && P.pos.y < 0.55) { w.done = true; P.hurt(30, w.p); P.vel.y = 4; P.grounded = false; }
      if (w.r > 40) { w.mesh.removeFromParent(); w.dead = true; }
    }
    this.waves = this.waves.filter((w) => !w.dead);
    if (this.volley > 0) { this.vt -= dt; if (this.vt < 0) { this.vt = 0.13; this.volley--; const o = this.eye(new THREE.Vector3()); const v = P.eyePos.clone().setY(P.eyePos.y - 0.4).sub(o).normalize(); v.x += rand(-0.09, 0.09); v.z += rand(-0.09, 0.09); G.bolt(o, v.normalize().multiplyScalar(19), { dmg: 11, r: 0.16, splash: 0, from: this.pos.clone() }); G.audio.play('bolt', this.pos); } }
    if (this.toll > 0) { this.toll -= dt; if (this.toll <= 0) this.wave(); }
    if (this.state === 'dying' && Math.random() < dt * 9) { V.set(this.pos.x + rand(-3, 3), this.pos.y + rand(-2, 4), this.pos.z + rand(-3, 3)); G.fx.explosion(V, AMBER); G.fx.shatter(V, 14, 1, 9); G.audio.play('boom', V); }
    this.model.position.copy(this.pos); this.model.rotation.set(Math.sin(this.age) * 0.04 + (this.state === 'dying' ? this.t * 0.06 : 0), this.age * 0.25, (this.toll > 0 ? Math.sin(this.toll * 9) * 0.16 : Math.sin(this.age * 0.7) * 0.04));
    this.show(dt, u, open);
  }

  // Présentation seule : anneau, pétales, fissures, battant et lumière sous la cloche.
  show(dt, u, open) {
    const { G } = this; const dying = this.state === 'dying'; this.bloom += ((open || dying ? 1 : 0) - this.bloom) * Math.min(1, dt * 2.6); const pulse = Math.sin(this.age * 8);
    u.halo.rotation.z += dt * (open ? 0.3 : 1.2) * (1 + this.phase * 0.35); u.halo.rotation.x = Math.PI / 2 + Math.sin(this.age * 0.8) * 0.12 + this.bloom * 0.32;
    const h = this.flash * 3 + (open ? 1.5 + pulse : 0); u.core.color.setRGB(2.6 + h, 1 + h * 0.6, 0.3 + h * 0.4); const glow = 0.7 + this.bloom * 0.55 + this.flash * 0.6 + (open ? pulse * 0.12 : 0); u.aura.material.color.setRGB(0.95 * glow, 0.36 * glow, 0.09 * glow);
    u.petals.forEach((p, i) => { p.rotation.z = -0.12 + this.bloom * 1.75 + Math.sin(this.age * 1.6 + i) * 0.05; }); u.cage.rotation.y += dt * (open ? 0.4 : 2.2); u.cage.scale.setScalar(1 + this.bloom * 0.28);
    u.glaze.emissiveIntensity += (this.phase * 1.1 + (dying ? 3 + pulse : 0) + this.flash * 0.4 - u.glaze.emissiveIntensity) * Math.min(1, dt * 3);
    u.veil.visible = this.state === 'closed' || this.state === 'arrive'; u.veil.material.uniforms.power.value = 0.42 + this.flash * 0.6 + Math.sin(this.age * 3) * 0.06;
    const lamp = G.world.bossLight; lamp.position.set(this.pos.x, Math.max(1.6, this.pos.y - 4.6), this.pos.z); lamp.intensity = 90 + this.bloom * 120 + pulse * 12 * this.bloom;
    if (this.phase && Math.random() < dt * 14 * this.phase) G.fx.spark(this.pos.x + rand(-2.5, 2.5), this.pos.y + rand(-1, 3), this.pos.z + rand(-2.5, 2.5), rand(-1, 1), rand(0, 1.5), rand(-1, 1), AMBER, 0.16, 1.1, 2);
  }

  strike() {
    const { G } = this; this.kind = (this.kind + 1) % 3; this.attack = rand(3.6, 4.8) - this.phase * 0.5;
    if (this.kind === 1) { this.toll = 1.1; G.audio.play('toll'); G.hud.warn('SAUTE'); } else if (this.kind === 2) { this.volley = 6 + this.phase * 2; this.vt = 0.4; G.audio.play('charge', this.pos); } else if (G.enemies.filter((e) => e.alive).length < 6) { const n = 2 + this.phase; for (let i = 0; i < n; i++) { const a = Math.random() * 6.28; const p = G.nav.free(Math.cos(a) * 20, this.center.z + Math.sin(a) * 20); G.enemies.push(new Enemy(G, i === 0 && this.phase ? 'timbre' : 'grelot', p.x, p.z)); } }
  }

  wave() {
    const p = this.pos.clone().setY(0.25); const mesh = new THREE.Mesh(new THREE.TorusGeometry(1, 0.012, 6, 90).rotateX(Math.PI / 2).scale(1, 18, 1), new THREE.MeshBasicMaterial({ fog: false, color: new THREE.Color(3, 1.2, 0.4), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    mesh.position.copy(p); this.G.scene.add(mesh); this.waves.push({ p, r: 0.5, mesh }); this.G.shake(0.35); this.G.audio.play('boom', p); for (let i = 0; i < 22; i++) { const a = i / 22 * 6.283; this.G.fx.smoke(p.x + Math.cos(a) * 2, 0.35, p.z + Math.sin(a) * 2, Math.cos(a) * 11, 0.5, Math.sin(a) * 11, [0.82, 0.62, 0.52], 1.9, 1.3, 0.34); }
  }

  dispose() { this.model.removeFromParent(); this.G.world.bossLight.intensity = 0; for (const w of this.waves) w.mesh.removeFromParent(); }
}

export function spawn(G, type, x, s) { const p = ENEMIES[type].fly ? { x, z: -s } : G.nav.free(x, -s); const e = new Enemy(G, type, p.x, p.z); G.enemies.push(e); return e; }
export { PORCELAIN, AMBER };
