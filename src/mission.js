// Déroulé de la partie : cinq zones, objectifs, vagues, points de reprise.
import * as THREE from 'three';
import { Boss, spawn } from './enemies.js';
import { BOSS } from './config.js';

const g = 'grelot'; const t = 'timbre'; const o = 'gong'; const d = 'diapason';
// Vagues : [type, x, s]
const WAVES = {
  beach: [
    [[g, -8, 34], [g, 6, 36], [g, 12, 32]],
    [[t, -10, 46], [t, 10, 46], [g, 0, 50], [g, -18, 44]],
    [[t, 0, 54], [t, -14, 52], [t, 15, 52], [g, 6, 44], [g, -6, 40]],
  ],
  relays: [
    [[[t, -18, 88], [g, -30, 96], [g, -14, 82], [g, -24, 100]], [[t, -10, 90], [t, -32, 92], [d, -16, 100]], [[t, -16, 86], [g, -28, 98], [g, -20, 102]]],
    [[[t, 12, 112], [t, -12, 112], [d, 0, 124]], [[o, 0, 116], [g, 14, 92], [g, -14, 92]], [[t, 14, 90], [d, -14, 116], [g, 0, 86], [g, 5, 118]]],
    [[[o, 16, 112], [t, 30, 106]], [[d, 10, 132], [t, 18, 130], [g, 30, 130], [g, 16, 106]], [[t, 14, 118], [t, 32, 108], [o, 8, 112]]],
  ],
  gallery: [
    [150, [[t, -4, 156], [t, 5, 157], [g, 0, 158]]],
    [160, [[o, -8, 172], [g, 4, 170], [g, 8, 176], [t, 9, 178]]],
    [174, [[t, 9, 188], [t, 0, 190], [g, -8, 190], [g, -4, 188]]],
    [186, [[o, 0, 199], [t, -9, 200], [t, 8, 200], [g, 4, 195]]],
  ],
  basin: [
    [[t, -18, 262], [t, 18, 262], [g, -24, 236], [g, 24, 236]],
    [[g, -20, 222], [g, 20, 222], [g, -20, 258], [g, 20, 258], [d, 0, 264]],
    [[o, 0, 262], [t, -26, 244], [t, 26, 244]],
    [[d, -22, 256], [d, 22, 224], [t, 0, 216], [g, -26, 232], [g, 26, 250]],
    [[o, -16, 260], [o, 16, 220], [t, 24, 256], [g, -24, 224]],
    [[t, -20, 220], [t, 20, 260], [t, 0, 264], [d, 0, 218], [g, 24, 240], [g, -24, 240]],
  ],
};
const HOLD = { relay: 26, beacon: 105 };

export class Mission {
  constructor(G) { this.G = G; this.zone = 0; this.over = false; this.queue = []; this.enter(0); }

  say(text, who = 'Odile') { this.queue.push([who, text]); }
  goal(text, pos = null) { this.objective = text; this.marker = pos; this.G.hud.objective(text); }
  alive() { return this.G.enemies.filter((e) => e.alive && e.type !== 'boss' && e.type !== 'resonator').length; }
  wave(list) { for (const [type, x, s] of list) spawn(this.G, type, x, s); this.G.nextWaveAt = this.G.time; }
  pos(x, s, y = 1) { return new THREE.Vector3(x, y, -s); }

  start() { return [this.pos(0, 8, 0), this.pos(0, 65, 0), this.pos(0, 144.5, 0), this.pos(0, 208, 0), this.pos(0, 279, 0)][this.zone]; }

  enter(z) {
    const { G } = this; if (z !== this.zone || this.fails === undefined) { this.fails = 0; this.savedN = 0; this.bossPhase = 0; } this.zone = z; this.step = 0; this.n = 0; this.t = 0; this.hold = 0; this.active = -1; this.clear(); this.checkpoint = this.start(); G.hud.zone(z);
    if (z > 0) { G.world.closeDoor(z - 1); G.player.resupply(true); }
    if (z === 0) { this.say('Ici Odile, du contrôle. Tu me reçois ? Ta capsule est tombée à trois cents mètres du Beffroi.'); this.say('Les machines du Carillon se sont réveillées. À la prochaine sonnerie, la coupole de la colonie éclate.'); this.goal('Traverse la plage de sel', this.pos(0, 58, 2)); }
    if (z === 1) { if (!G.player.owned.includes('percuteur')) this.drop('percuteur', this.pos(0, 70, 0)); this.say('Trois relais brouillés. Rebranche-les et je pourrai suivre le Bourdon.'); this.nextRelay(); }
    if (z === 2) { if (!G.player.owned.includes('fracas')) this.drop('fracas', this.pos(0, 147, 0)); this.say('La galerie 9 mène au bassin. C\'est étroit : sors quelque chose qui fait du bruit.'); this.goal('Traverse la galerie 9', this.pos(0, 203, 2)); }
    if (z === 3) { this.say('Pose la balise sur la plateforme et tiens la position. Je dois trianguler le Bourdon.'); this.goal('Active la balise au centre du bassin', G.world.beacon.clone().setY(2.6)); }
    if (z === 4) { this.say('Le voilà. S\'il sonne encore une fois, c\'est fini pour nous tous.'); this.goal('Avance dans le Beffroi', this.pos(0, 296, 2)); }
  }

  clear() { const { G } = this; for (const e of G.enemies) { e.alive = false; e.model.removeFromParent(); e.beam?.removeFromParent(); e.dispose?.(); } G.enemies.length = 0; G.bolts.length = 0; G.tokens = 0; this.boss = null; G.hud.boss(null); }

  drop(id, p) { this.G.addPickup(id, p); }
  nextRelay() { this.active = -1; this.hold = 0; this.n = 0; const p = this.G.world.relays[this.step]; this.goal(`Rebranche le relais ${this.step + 1} sur 3`, p.clone().setY(p.y + 1.8)); }

  respawn() {
    const { G } = this; const z = this.zone; const { step, n, hold, savedN = 0 } = this; const phase = this.boss?.phase ?? 0; const c = this.checkpoint.clone();
    if (step === 99) { this.clear(); G.player.revive(c, 0); G.player.resupply(true); G.hud.dead(false); return; }
    this.enter(z); this.queue.length = 0; this.fails++;
    if (z === 1 && step > 0 && step < 3) { this.step = step; this.nextRelay(); G.setRelays(step); }
    // La progression acquise est conservée : vagues de la galerie, triangulation, phase du Bourdon.
    if (z === 2) { this.n = savedN; this.savedN = savedN; }
    if (z === 3 && step === 1) { this.step = 1; this.n = Math.max(0, n - 1); this.hold = Math.min(hold, Math.max(0, (n - 1) * 16)); this.goal('Défends la balise', this.marker); }
    if (z === 4) this.bossPhase = Math.min(2, phase);
    this.checkpoint = c; G.player.revive(c, 0); G.player.resupply(true); G.hud.dead(false);
  }

  openNext(text) { const { G } = this; const i = this.zone; G.world.openDoor(i); G.audio.play('door', this.pos(0, [60, 140, 204, 274][i])); G.audio.play('objective'); this.goal(text, this.pos(0, [60, 140, 204, 274][i] + 5, 2.5)); this.step = 99; }

  // Interaction possible : renvoie {text, run} ou null.
  prompt() {
    const { G } = this; const P = G.player.pos;
    if (this.zone === 1 && this.step < 3 && this.active < 0 && P.distanceTo(G.world.relays[this.step]) < 3) return { text: 'Rebrancher le relais', run: () => { this.active = this.step; this.hold = 0; this.n = 0; this.t = 0; G.audio.play('objective'); this.goal('Reste près du relais pendant la synchronisation', this.marker); if (this.step === 0) this.say('Synchronisation lancée. Ils vont l\'entendre, reste à portée.'); } };
    if (this.zone === 3 && this.step === 0 && P.distanceTo(G.world.beacon) < 3) return { text: 'Activer la balise', run: () => { this.step = 1; this.hold = 0; this.n = 0; this.t = 0; G.audio.play('objective'); this.say('Balise active. Ils arrivent de partout !'); this.goal('Défends la balise', this.marker); } };
    return null;
  }

  update(dt) {
    const { G } = this; const P = G.player; const s = -P.pos.z; this.t += dt; const n = this.alive();
    this.sayT = (this.sayT || 0) - dt; if (this.sayT <= 0 && this.queue.length) { const [w, m] = this.queue.shift(); this.sayT = 2.2 + m.length * 0.05; G.hud.subtitle(w, m, this.sayT - 0.3); G.audio.play('radio'); }
    this.progress = null; if (P.dead) return;
    G.audio.target = this.boss?.alive ? 2 : n > 0 ? 1.1 + Math.min(0.6, n * 0.07) : 0.15;
    if (this.zone === 0 && this.step < 99) {
      const W = WAVES.beach; if (this.n === 0 && s > 14) { this.wave(W[0]); this.n = 1; this.say('Des grelots. Ils foncent droit devant : tire avant qu\'ils sautent.'); this.goal('Élimine les machines'); } else if (this.n > 0 && this.n < 3 && n <= 1) { this.wave(W[this.n++]); if (this.n === 2) this.say('Ceux sur pattes sont des timbres. Leur bouclier se recharge, comme le tien.'); } else if (this.n === 3 && n === 0) { this.say('Plage dégagée. La porte est à toi.'); this.openNext('Entre dans la cour des antennes'); }
    }
    if (this.zone === 1 && this.step < 3 && this.active >= 0) {
      const near = P.pos.distanceTo(G.world.relays[this.active]) < 15; if (near) this.hold += dt; const W = WAVES.relays[this.active]; this.progress = { label: near ? 'Synchronisation' : 'Trop loin du relais', v: this.hold / HOLD.relay, bad: !near };
      if (this.n < 3 && (this.n === 0 || (this.hold > this.n * 8 && n < 5))) { this.wave(W[this.n++]); if (this.active === 0 && this.n === 2) this.say('Un diapason dans les airs ! Quand son rayon épaissit, bouge.'); if (this.active === 1 && this.n === 2) this.say('Un gong. Son disque arrête tout : grenade, corps à corps, ou passe derrière.'); }
      if (this.hold >= HOLD.relay && this.n >= 3 && n <= 1) { this.step++; G.setRelays(this.step); G.audio.play('objective'); this.checkpoint = P.pos.clone().setY(G.world.relays[this.active].y); this.checkpoint.copy(G.world.relays[this.active]).add(new THREE.Vector3(0, 0, 2.2)); P.resupply(); this.say(['Relais un en ligne. Le suivant est sur la plateforme.', 'Deux sur trois. Dernier relais au nord-est.', 'Signal rétabli. Je vois le Bourdon, au fond, derrière la galerie.'][this.step - 1]); if (this.step < 3) this.nextRelay(); else { this.active = -1; this.openNext('Entre dans la galerie 9'); } }
    }
    if (this.zone === 2 && this.step < 99) { const W = WAVES.gallery; if (this.n < W.length && s > W[this.n][0]) { this.wave(W[this.n++][1]); if (this.n > 1) { this.checkpoint = P.pos.clone(); this.savedN = this.n - 1; } } if (this.n === W.length && n === 0) { this.say('Galerie nettoyée. De l\'autre côté, tu seras à découvert.'); this.openNext('Rejoins le bassin de saumure'); } }
    if (this.zone === 3 && this.step === 1) {
      const near = P.pos.distanceTo(G.world.beacon) < 24; if (near) this.hold += dt; const W = WAVES.basin; this.progress = { label: near ? 'Triangulation' : 'Reviens vers la balise', v: this.hold / HOLD.beacon, bad: !near };
      if (this.n < W.length && (this.n === 0 || (this.hold > this.n * 16 && n < 6))) { this.wave(W[this.n++]); if (this.n === 4) this.say('Plus de la moitié. Il y a des munitions aux deux bouts du bassin.'); }
      if (this.hold >= HOLD.beacon && this.n >= W.length && n === 0) { this.say('Je le tiens ! Le Beffroi est ouvert. Prends des munitions avant d\'entrer.'); this.openNext('Entre dans le Beffroi'); }
    }
    if (this.zone === 4) {
      if (this.step === 0 && s > 290) { this.step = 1; this.boss = new Boss(G); this.boss.phase = this.bossPhase || 0; G.enemies.push(this.boss); G.hud.boss('Bourdon'); G.audio.play('toll'); this.say('Sa coque est intacte tant que ses résonateurs chantent. Casse-les, puis vise le battant.'); this.goal('Détruis le Bourdon'); }
      if (this.boss) { const b = this.boss; this.marker = b.state === 'open' ? b.pos.clone().setY(b.pos.y - 2.3 * BOSS.size) : null; G.hud.bossHp(b.ratio, b.state === 'open' ? 'Battant exposé' : b.state === 'closed' ? 'Brise les résonateurs' : '', (G.enemies.filter((e) => e.type === 'resonator' && e.alive)).length); if (!b.alive && b.t > 5.5 && !this.over) { this.over = true; const p = b.pos.clone(); G.fx.explosion(p, [2.6, 1.4, 0.6]); G.fx.shatter(p, 120, 3, 16); G.fx.ring(p, 40, [3, 1.6, 0.7], 1.4); G.shake(1); G.audio.play('boom'); G.audio.play('toll'); b.dispose(); G.hud.boss(null); G.win(); } }
    }
    // Passage de porte
    if (this.step === 99 && s > [60, 140, 204, 274][this.zone] + 3.5) this.enter(this.zone + 1);
  }
}
