import * as THREE from 'three';
import { PLAYER as C, WEAPONS } from './config.js';
import { makeGun } from './models.js';
import { armor } from './guns.js';
import { absorb, recover } from './vitals.js';

const CY = [0.4, 1.9, 2.1]; const V = new THREE.Vector3(); const F = new THREE.Vector3(); const R = new THREE.Vector3(); const U = new THREE.Vector3();
const lerp = (a, b, t) => a + (b - a) * t;

const GUN = 0.9; // échelle des armes en main ; la largeur est encore accentuée

export class Player {
  constructor(G) {
    this.G = G; this.pos = new THREE.Vector3(0, 0, -8); this.vel = new THREE.Vector3(); this.eyePos = new THREE.Vector3(0, C.eye, -8); this.radius = C.radius; this.height = C.height; this.yaw = 0; this.pitch = 0;
    this.input = { f: 0, r: 0, jump: false, sprint: false, crouch: false, fire: false, aim: false }; this.eyeH = C.eye; this.smoothY = 0; this.bob = 0; this.kick = 0; this.recoil = 0; this.sway = { x: 0, y: 0 }; this.zoom = 0; this.drop = 0;
    this.owned = ['rivet']; this.ammo = {}; for (const [k, w] of Object.entries(WEAPONS)) this.ammo[k] = { mag: w.mag, reserve: w.reserve }; this.id = 'rivet';
    this.holder = new THREE.Group(); G.camera.add(this.holder); this.guns = {}; for (const k of Object.keys(WEAPONS)) { const m = makeGun(k); m.scale.set(GUN * 1.2, GUN, GUN); m.visible = false; m.traverse((o) => o.layers.set(1)); this.holder.add(m); this.guns[k] = m; }
    this.muzzle = new THREE.Mesh(new THREE.OctahedronGeometry(0.05), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 2.4, 1.2), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); this.muzzle.layers.set(1); this.holder.add(this.muzzle); this.revive(this.pos, 0);
  }

  get weapon() { return WEAPONS[this.id]; }

  revive(p, yaw) {
    this.pos.copy(p); this.vel.set(0, 0, 0); this.yaw = yaw; this.pitch = 0; this.shield = C.shield; this.health = C.health; this.dead = false; this.lastHurt = -99; this.surge = 0; this.charging = false; this.G.audio.stopCharge(); this.cool = 0; this.reloading = 0; this.swap = 0.4; this.meleeT = 0; this.throwT = 0; this.bloom = 0; this.grounded = true; this.smoothY = p.y; this.grenades = Math.max(this.grenades ?? C.grenades, 2); this.airT = 0; this.updateEye(0);
  }

  give(id) { if (!this.owned.includes(id)) this.owned.push(id); this.ammo[id] = { mag: WEAPONS[id].mag, reserve: WEAPONS[id].reserve }; this.select(id); this.G.hud.toast(`${WEAPONS[id].name}, ${WEAPONS[id].kind.toLowerCase()}`); }
  select(id) { if (id === this.id || !this.owned.includes(id)) return; this.id = id; this.swap = 0.4; this.reloading = 0; this.bloom = 0; this.G.audio.play('swap'); }
  cycle(d) { const i = this.owned.indexOf(this.id); this.select(this.owned[(i + d + this.owned.length) % this.owned.length]); }

  resupply(full) {
    for (const k of this.owned) { const a = this.ammo[k]; const w = WEAPONS[k]; a.reserve = Math.min(w.reserve, a.reserve + Math.ceil(w.reserve * (full ? 1 : 0.14))); }
    if (full) { this.grenades = C.grenades; } else if (Math.random() < 0.35) this.grenades = Math.min(C.grenades, this.grenades + 1);
  }

  hurt(n, from) {
    const { G } = this; if (this.dead || G.mission.over || G.god) return; n *= C.damageScale * G.diff.damage * Math.max(0.55, 1 - 0.12 * G.mission.fails); this.lastHurt = G.time; const had = this.shield > 0; const broke = absorb(this, n); G.stats.taken += n; this.surge = broke ? 1.1 : had ? Math.max(this.surge, 0.4) : this.surge; G.audio.stopCharge();
    G.audio.play(broke ? 'shieldDown' : had ? 'shieldHit' : 'hurt'); G.shake(Math.min(0.4, n * 0.016)); G.hud.damage(from, this, had, broke);
    if (this.health <= 0) { this.health = 0; this.dead = true; this.deadT = 0; G.stats.deaths++; G.audio.play('death'); G.hud.dead(true); }
  }

  reload() { const a = this.ammo[this.id]; if (this.reloading > 0 || a.mag >= this.weapon.mag || !a.reserve || this.swap > 0) return; this.reloading = this.weapon.reload; this.G.audio.play('reload'); }

  dir(out) { return out.set(-Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), -Math.cos(this.yaw) * Math.cos(this.pitch)); }

  fire() {
    const { G } = this; const w = this.weapon; const a = this.ammo[this.id]; if (this.cool > 0 || this.swap > 0 || this.reloading > 0 || this.meleeT > 0) return;
    if (a.mag <= 0) { if (a.reserve) this.reload(); else { this.cool = 0.3; G.audio.play('empty'); const o = this.owned.find((k) => this.ammo[k].mag + this.ammo[k].reserve > 0); if (o) this.select(o); } return; }
    a.mag--; this.cool = 1 / w.rate; G.stats.shots++; G.audio.play(this.id); G.shake({ rivet: 0.06, percuteur: 0.24, fracas: 0.36 }[this.id]); this.dir(F); R.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw)); U.crossVectors(R, F);
    const g = this.guns[this.id]; const muz = g.localToWorld(g.userData.muzzle.clone()); const spread = (w.spread + this.bloom) * lerp(1, 0.45, this.zoom) * (this.grounded ? 1 : 1.4); let hitAny = false; let crit = false; let killed = false;
    for (let i = 0; i < w.pellets; i++) {
      const q = Math.sqrt(Math.random()) * spread; const th = Math.random() * 6.283; const d = F.clone().addScaledVector(R, Math.cos(th) * q).addScaledVector(U, Math.sin(th) * q).normalize();
      const r = G.shoot(this.eyePos, d, w); if (r.hit) hitAny = true; crit ||= r.crit; killed ||= r.killed; if (i % 2 === 0) G.fx.tracer(muz, r.point, [1.1, 1.5, 1.5], 1, 0.06);
    }
    if (hitAny) { G.stats.hits++; G.hud.hit(crit, killed); G.audio.play(crit ? 'crit' : 'hit'); }
    this.bloom = Math.min(w.maxBloom, this.bloom + w.bloom); this.kick = 1; this.pitch = Math.min(1.5, this.pitch + w.kick * (1 - this.zoom * 0.4)); this.recoil += w.kick * 0.6; this.yaw += (Math.random() - 0.5) * w.kick * 0.5;
    this.muzzleT = 0.045;
    // La lumière naît devant le canon : collée à l'arme, elle la surexposerait.
    const clear = 1 - (this.wall || 0); G.fx.flash(muz.clone().addScaledVector(F, 1.3 * clear), [1.6, 1.3, 0.8], (this.id === 'rivet' ? 9 : 20) * (0.25 + 0.75 * clear)); G.fx.burst(muz, 3, [1.6, 1.2, 0.6], { speed: 2, size: 0.05, life: 0.12, dir: F });
    if (this.id === 'rivet') this.eject(1);
  }

  // Douille éjectée par la droite (visuel).
  eject(big) { const g = this.guns[this.id]; const p = g.localToWorld(g.userData.eject.clone()); const c = Math.cos(this.yaw); const s = Math.sin(this.yaw); const out = 1.6 + Math.random(); this.G.fx.casing(p, V.set(this.vel.x + c * out + s * 0.4, 1.7 + Math.random(), this.vel.z - s * out + c * 0.4), big); }

  melee() {
    if (this.meleeT > 0 || this.dead) return; const { G } = this; this.meleeT = 0.5; this.reloading = 0; G.audio.play('melee'); this.dir(F); let best = null; let bd = 3.3;
    for (const e of G.enemies) { if (!e.alive || e.type === 'boss') continue; e.eye(V).sub(this.eyePos); const d = V.length() - e.radius * 0.6; if (d < bd && V.normalize().dot(F) > 0.6) { best = e; bd = d; } }
    if (!best) return; this.vel.x += F.x * 5; this.vel.z += F.z * 5; const back = -Math.sin(best.yaw) * F.x - Math.cos(best.yaw) * F.z > 0.5; const k = best.damage(back ? 400 : 75, { stagger: 1.1, dir: F }); G.audio.play('thud'); G.hud.hit(back, k); G.shake(0.12);
  }

  grenade() { if (this.grenades <= 0 || this.throwT > 0 || this.dead) return; this.grenades--; this.throwT = 0.7; this.dir(F); const v = F.clone().multiplyScalar(17); v.y += 3.2; v.x += this.vel.x * 0.4; v.z += this.vel.z * 0.4; this.G.throwGrenade(this.eyePos.clone().addScaledVector(F, 0.4), v); this.G.audio.play('throw'); }

  updateEye(dt) { this.smoothY = this.grounded ? lerp(this.smoothY, this.pos.y, Math.min(1, dt * 16)) : this.pos.y; if (Math.abs(this.smoothY - this.pos.y) > 1) this.smoothY = this.pos.y; this.eyePos.set(this.pos.x, this.smoothY + this.eyeH, this.pos.z); }

  update(dt) {
    const { G, input: I } = this; for (const k of ['cool', 'swap', 'meleeT', 'throwT', 'muzzleT']) this[k] = Math.max(0, (this[k] || 0) - dt);
    if (this.dead) { this.deadT += dt; this.eyeH = lerp(this.eyeH, 0.35, dt * 4); this.vel.x *= 0.9; this.vel.z *= 0.9; this.vel.y -= C.gravity * dt; G.phys.move(this, dt); this.updateEye(dt); return; }
    // Bouclier
    const charging = recover(this, G.time - this.lastHurt, dt); if (charging && !this.charging) G.audio.charge((1 - this.shield / C.shield) * C.shieldRefill); this.charging = charging;
    // Alarme : lente quand le bouclier faiblit, rapide une fois vide ; elle se tait dès que la recharge commence.
    const level = this.shield / C.shield; this.beep = Math.max(0, (this.beep || 0) - dt); if (!charging && level <= 0.25 && this.beep <= 0) { this.beep = level > 0 ? 0.6 : 0.3; G.audio.play('low'); }
    // Lueur du bouclier sur la combinaison.
    this.surge *= Math.exp(-dt * 5); const shine = this.surge * (0.75 + Math.random() * 0.25) + (charging ? 0.22 + 0.14 * Math.sin(G.time * 22) : 0); for (const m of armor) m.emissiveIntensity = shine;
    // Filet de sécurité : la carabine se recharge lentement à sec.
    const rv = this.ammo.rivet; if (rv.reserve + rv.mag < 36) { this.trickle = (this.trickle || 0) + dt * 5; if (this.trickle >= 1) { this.trickle--; rv.reserve++; } }
    // Déplacement
    const wantCrouch = I.crouch || (this.height < C.height && G.phys.blocked(this.pos, this.radius, C.height)); this.height = wantCrouch ? 1.2 : C.height; this.eyeH = lerp(this.eyeH, wantCrouch ? C.crouchEye : C.eye, Math.min(1, dt * 12));
    const sprint = I.sprint && I.f > 0 && !I.aim && !I.fire && !wantCrouch && this.reloading <= 0; this.sprinting = sprint; const sp = (wantCrouch ? C.crouch : sprint ? C.sprint : C.walk) * (I.aim ? 0.72 : 1); const l = Math.hypot(I.f, I.r) || 1; const f = I.f / l; const r = I.r / l; const s = Math.sin(this.yaw); const c = Math.cos(this.yaw);
    const wx = (-s * f + c * r) * sp; const wz = (-c * f - s * r) * sp; const k = Math.min(1, dt * (this.grounded ? 13 : 2.6)); this.vel.x += (wx - this.vel.x) * k; this.vel.z += (wz - this.vel.z) * k;
    this.airT = this.grounded ? 0 : this.airT + dt; if (I.jump && this.airT < 0.1 && this.vel.y <= 0.01) { this.vel.y = C.jump; this.grounded = false; this.airT = 1; I.jump = false; }
    this.vel.y -= C.gravity * dt; const vy = this.vel.y; const air = !this.grounded; G.phys.move(this, dt); if (air && this.grounded && vy < -4) { G.audio.play('land'); this.drop = Math.min(0.16, -vy * 0.014); if (vy < -5) G.fx.dust(this.pos, 5, 1.6, 0.6); } this.drop *= Math.exp(-dt * 9); this.updateEye(dt);
    const v = Math.hypot(this.vel.x, this.vel.z); if (this.grounded && v > 1) { const o = this.bob; this.bob += v * dt * 1.25; if (Math.floor(o / Math.PI) !== Math.floor(this.bob / Math.PI)) G.audio.play('step'); }
    // Arme
    if (this.reloading > 0) { this.reloading -= dt; if (this.reloading <= 0) { const a = this.ammo[this.id]; const n = Math.min(this.weapon.mag - a.mag, a.reserve); a.mag += n; a.reserve -= n; } }
    if (I.fire && (this.weapon.auto || !this.fired)) { this.fire(); this.fired = true; } if (!I.fire) this.fired = false; if (this.ammo[this.id].mag === 0 && this.cool <= 0) this.reload();
    this.bloom *= Math.exp(-dt * 6); this.kick *= Math.exp(-dt * 16); const back = this.recoil * Math.min(1, dt * 7); this.recoil -= back; this.pitch -= back; this.zoom = lerp(this.zoom, I.aim && this.swap <= 0 && this.reloading <= 0 ? 1 : 0, Math.min(1, dt * 14));
  }

  // Pose de l'arme : balancement, inertie, course, recul, corps à corps et rechargement par étapes.
  pose(dt, mv, b, z) {
    const { G, holder: h, weapon: w } = this; const g = this.guns[this.id]; const u = g.userData; const hip = 1 - z; const soft = (a, c, t) => THREE.MathUtils.smoothstep(t, a, c); const arc = (a, c, t) => Math.sin(Math.PI * Math.max(0, Math.min(1, (t - a) / (c - a)))); const ease = (k) => Math.min(1, dt * k);
    this.sway.x *= Math.exp(-dt * 9); this.sway.y *= Math.exp(-dt * 9); this.runT = lerp(this.runT || 0, this.sprinting ? 1 : 0, ease(9)); this.tilt = lerp(this.tilt || 0, this.input.r, ease(7)); this.lift = lerp(this.lift || 0, this.grounded ? 0 : Math.max(-1, Math.min(1, this.vel.y / 8)), ease(8));
    const run = this.runT; const breath = Math.sin(G.time * 1.5) * hip; const ml = this.meleeT > 0.2 ? Math.sin((0.5 - this.meleeT) / 0.3 * Math.PI) : 0; const swap = (this.swap / 0.4) ** 2 * 0.4;
    // t : avancement du rechargement. Inclinaison, chargeur retiré, chargeur neuf, culasse.
    const t = this.reloading > 0 ? 1 - this.reloading / w.reload : 0; const tilt = this.reloading > 0 ? soft(0, 0.16, t) * (1 - soft(0.86, 1, t)) : 0; const bolt = arc(0.76, 0.92, t); const click = arc(0.58, 0.68, t);
    // Arme longue : elle recule et s'abaisse devant un obstacle au lieu de le traverser.
    const ahead = G.phys.ray(this.eyePos, this.dir(F), 1.7); this.wall = lerp(this.wall || 0, ahead ? 1 - ahead.t / 1.7 : 0, ease(14));
    h.position.set(lerp(0.27, 0, z) + Math.cos(b) * (0.01 + run * 0.022) * mv * hip + this.sway.x - ml * 0.12 - tilt * 0.035, lerp(-0.165, -0.142 * GUN, z) - Math.abs(Math.sin(b)) * (0.01 + run * 0.014) * mv * hip + breath * 0.0022 + this.sway.y - swap * 0.6 - run * 0.035 - this.throwT * 0.12 - this.lift * 0.022 * hip - this.drop * 0.25 + tilt * 0.03 + click * 0.012, lerp(-0.56, -0.42, z) + this.kick * (this.id === 'rivet' ? 0.06 : 0.11) - ml * 0.25 + bolt * 0.012);
    h.position.z += this.wall * lerp(0.75, 0.35, z); h.position.y -= this.wall * 0.1 * hip; h.rotation.set(this.kick * (this.id === 'rivet' ? 0.07 : 0.13) - swap * 1.3 + tilt * 0.24 - run * 0.25 + this.sway.y * 1.6 + this.lift * 0.06 * hip + breath * 0.003 + click * 0.05, lerp(0.05, 0, z) + run * 0.55 + ml * 0.9 - this.sway.x * 2.2 + tilt * 0.2, -0.2 * hip * (1 - run) + tilt * -0.35 + ml * 0.5 - this.tilt * 0.035 * hip + Math.cos(b) * 0.014 * mv * hip + this.kick * (this.id === 'fracas' ? 0.03 : 0.008));
    // Main gauche : quitte le fût, descend chercher le chargeur, le remet, revient.
    const left = u.left; const rest = left.userData.rest; left.position.copy(rest); const reach = this.reloading > 0 ? soft(0.08, 0.2, t) * (1 - soft(0.7, 0.86, t)) : 0;
    if (u.mag) { const away = this.reloading > 0 ? soft(0.2, 0.36, t) * (1 - soft(0.44, 0.6, t)) : 0; u.mag.position.set(-away * 0.08, -away * 0.34, away * 0.07); u.mag.rotation.x = away * 0.5; left.position.x -= reach * 0.01 + away * 0.08; left.position.y = lerp(rest.y, -0.2, reach) - away * 0.34; left.position.z = lerp(rest.z, -0.05, reach) + away * 0.07; } else { const load = Math.abs(Math.sin(t * Math.PI * 4)); left.position.y = lerp(rest.y, -0.11, reach) - reach * load * 0.13; left.position.z = lerp(rest.z, -0.06, reach); }
    const since = w.rate ? 1 - this.cool * w.rate : 1; const cycle = this.cool > 0 ? arc(0, w.auto ? 0.8 : 0.9, since) : 0; if (u.bolt) u.bolt.position.z = u.boltRest + Math.max(cycle * (w.auto ? 0.05 : 0.075), bolt * 0.08);
    if (u.pump) { const slide = Math.max(this.cool > 0 ? arc(0.2, 0.75, since) : 0, bolt) * 0.13; u.pump.position.z = -0.45 + slide; if (!reach) left.position.z = rest.z + slide; }
    // Armes à répétition : la douille part quand la culasse recule.
    if (this.id !== 'rivet' && this.cool > 0) { if (since > 0.4 && !this.ejected) { this.ejected = true; this.eject(this.id === 'fracas' ? 2 : 1.5); } else if (since < 0.3) this.ejected = false; }
  }

  view(dt) {
    const { G } = this; const cam = G.camera; const mv = Math.min(1, Math.hypot(this.vel.x, this.vel.z) / 6) * (this.grounded ? 1 : 0.2); const b = this.bob; const z = this.zoom; const sh = G.shakeT * G.shakeT * 0.12;
    cam.position.copy(this.eyePos); cam.position.y += Math.sin(b * 2) * 0.022 * mv * (1 - z) - this.drop; cam.rotation.set(this.pitch + (Math.random() - 0.5) * sh, this.yaw + (Math.random() - 0.5) * sh, (this.dead ? 0.5 * Math.min(1, this.deadT * 2) : 0) - this.input.r * 0.008 + (Math.random() - 0.5) * sh);
    const fov = lerp(G.opts.fov + (this.sprinting ? 5 : 0), G.opts.fov * this.weapon.zoom, z); if (Math.abs(cam.fov - fov) > 0.05) { cam.fov = lerp(cam.fov, fov, Math.min(1, dt * 18)); cam.updateProjectionMatrix(); }
    for (const [k, m] of Object.entries(this.guns)) m.visible = k === this.id && !(z > 0.8 && k === 'percuteur') && !this.dead;
    this.pose(dt, mv, b, z);
    const g = this.guns[this.id]; this.muzzle.visible = this.muzzleT > 0 && g.visible; if (this.muzzle.visible) { this.muzzle.position.copy(g.userData.muzzle).multiplyScalar(GUN); this.muzzle.scale.setScalar((this.id === 'rivet' ? 1 : 1.4) * (1 + Math.random() * 0.7)); this.muzzle.rotation.z = Math.random() * 3; }
  }
}
export { CY };
