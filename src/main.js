import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { DIFFICULTY } from './config.js';
import { buildWorld } from './world.js';
import { FX } from './fx.js';
import { Audio } from './audio.js';
import { Player } from './player.js';
import { Mission } from './mission.js';
import { Hud } from './hud.js';
import { makeGun, makeModel, makeBoss, makeResonator } from './models.js';
import { Bot } from './bot.js';
import { LensPass, time as shaderTime } from './shading.js';

const $ = (id) => document.getElementById(id); const V = new THREE.Vector3(); const D = new THREE.Vector3();
const params = new URLSearchParams(location.search); const testing = params.has('bot');
const store = { get: (k, d) => { try { return JSON.parse(localStorage.getItem(`carillon.${k}`)) ?? d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem(`carillon.${k}`, JSON.stringify(v)); } catch { /* stockage indisponible */ } } };

const opts = { sens: 1, fov: 78, volume: 0.7, music: 0.6, quality: 'haute', difficulty: 'normal', invert: false, ...store.get('opts', {}) };
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas: $('view'), powerPreference: 'high-performance' }); } catch { $('nogl').hidden = false; throw new Error('WebGL indisponible'); }
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.02; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene(); scene.fog = new THREE.FogExp2(0xb8705c, 0.0052);
const camera = new THREE.PerspectiveCamera(opts.fov, 1, 0.05, 1400); camera.rotation.order = 'YXZ'; camera.layers.enable(1); scene.add(camera);
const hemi = new THREE.HemisphereLight(0x8a90cc, 0x94747a, 0.85); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffcb9c, 3.7); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -42, right: 42, top: 42, bottom: -42, near: 1, far: 190 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.05; scene.add(sun, sun.target);
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 })); composer.addPass(new RenderPass(scene, camera)); const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.42, 0.5, 1.05); composer.addPass(bloom); composer.addPass(new LensPass(camera)); composer.addPass(new OutputPass());
// Seule la scène a besoin d'anticrénelage et de profondeur : l'autre tampon ne sert qu'aux passes plein écran (moitié moins de mémoire vidéo).
composer.renderTarget1.samples = 0; composer.renderTarget1.depthBuffer = false;

const world = buildWorld(scene); { const s = new THREE.Scene(); s.add(world.dome); const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(s, 0.02, 1, 1000).texture; scene.environmentIntensity = 0.55; pm.dispose(); scene.add(world.dome); } const fx = new FX(scene); const audio = new Audio(); const hud = new Hud(); audio.volume = opts.volume; audio.music = opts.music;
const emptyStats = () => ({ kills: 0, shots: 0, hits: 0, crits: 0, deaths: 0, score: 0, taken: 0, chain: 0, chainT: 0 });

const G = {
  scene, camera, world, phys: world.phys, nav: world.nav, fx, audio, hud, opts, enemies: [], bolts: [], nades: [], pickups: [], tokens: 0, time: 0, shakeT: 0, stats: emptyStats(), diff: DIFFICULTY[opts.difficulty], state: 'menu', aimFoe: false,
  shake(n) { this.shakeT = Math.min(1, this.shakeT + n); },
  bolt(pos, vel, o) { if (this.bolts.length < 140) this.bolts.push({ pos: pos.clone(), vel: vel.clone(), life: 5, long: o.splash ? 1 : 3.2, color: o.splash ? new THREE.Color(3, 0.8, 0.5) : new THREE.Color(3, 1.5, 0.5), ...o }); },
  shoot(o, d, w) {
    const wall = this.phys.ray(o, d, w.range); let t = wall ? wall.t : w.range; let foe = null; let info = null;
    for (const e of this.enemies) { if (!e.alive || e.spawnT > 0.3) continue; const h = e.hit(o, d); if (h && h.t < t) { t = h.t; foe = e; info = h; } }
    const point = o.clone().addScaledVector(d, t);
    if (foe) { D.copy(d).negate(); if (info.block) { fx.burst(point, 4, [1.8, 1.3, 0.6], { speed: 4, life: 0.25, dir: D }); if (Math.random() < 0.4) audio.play('block', point); return { point }; } const fall = w.pellets > 1 ? Math.max(0.35, 1 - t / 34) : 1; fx.burst(point, 3, foe.shield > 0 ? [2, 1, 0.4] : [1.4, 1.3, 1.1], { speed: 4, size: 0.08, life: 0.3, dir: D }); if (!(foe.shield > 0)) fx.shatter(point, 1, 0.05, 3); if (info.crit) this.stats.crits++; const killed = foe.damage(w.damage * fall * (info.crit ? w.crit : 1), { crit: info.crit, dir: d }); return { point, hit: true, crit: info.crit, killed }; }
    if (wall) { D.set(wall.nx, wall.ny, wall.nz); fx.decal(point, wall); fx.burst(point, 4, [0.9, 0.75, 0.6], { speed: 2.5, size: 0.07, life: 0.35, dir: D }); }
    return { point };
  },
  throwGrenade(pos, vel) { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.11, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.4, 1.9, 2) })); m.position.copy(pos); scene.add(m); this.nades.push({ m, pos, vel, radius: 0.12, height: 0.2, t: 0 }); },
  explode(p) { fx.explosion(p, [0.5, 1.9, 2]); audio.play('boom', p); this.shake(Math.max(0, 0.5 - p.distanceTo(player.pos) * 0.025)); for (const e of [...this.enemies]) { if (!e.alive || e.type === 'boss') continue; e.eye(V); const d = V.distanceTo(p); if (d < 6.5 && this.phys.clear(p, V)) { const k = e.damage(135 * (1 - d / 8), { stagger: 1.6 }); hud.hit(false, k); } } const d = player.pos.distanceTo(p); if (d < 4) player.hurt(50 * (1 - d / 5), p); },
  onKill(e, crit) {
    const s = this.stats; s.kills++; s.chain = s.chainT > 0 ? s.chain + 1 : 1; s.chainT = 3.5; const pts = Math.round(e.c.score * (crit ? 1.5 : 1) * (1 + (s.chain - 1) * 0.25)); s.score += pts; hud.toast(`${e.c.name} brisé  +${pts}${s.chain > 1 ? `  ×${s.chain}` : ''}`);
    if (e.type !== 'boss' && Math.random() < (e.type === 'resonator' ? 1 : 0.42)) this.addPickup('ammo', e.pos.clone().setY(e.c.fly ? 0 : e.pos.y));
  },
  addPickup(id, p) { const m = new THREE.Group(); if (id === 'ammo') { const b = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.22, 0.22), world.mats.cyanGlow); m.add(b); } else { const g = makeGun(id); g.getObjectByName('hands').removeFromParent(); g.scale.setScalar(1.5); m.add(g); for (const o of g.children) o.castShadow = true; const r = new THREE.Mesh(new THREE.TorusGeometry(0.8, 0.03, 6, 40).rotateX(Math.PI / 2), world.mats.cyanGlow); r.position.y = -0.85; m.add(r); } m.position.copy(p).setY(p.y + (id === 'ammo' ? 0.4 : 0.95)); scene.add(m); this.pickups.push({ id, m, p: m.position, t: 0 }); },
  setRelays(n) { relayMeshes.forEach((r, i) => r.color.setRGB(...(i < n ? [0.15, 1.2, 1.3] : [1.7, 0.22, 0.06]))); },
  win() { setTimeoutGame(3.2, () => finish()); },
};
// Relais, balise et caisses de ravitaillement
const relayMeshes = [...world.relays, world.beacon].map((p) => { const g = new THREE.Group(); const c = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.7, 0.22, 0.06) }); const base = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.7, 1, 8), new THREE.MeshStandardMaterial({ color: 0x4c5a60, metalness: 0.5, roughness: 0.4 })); base.position.y = 0.5; base.castShadow = true; const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.32), c); orb.position.y = 1.6; const r = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.05, 6, 30), c); r.position.y = 1.6; g.add(base, orb, r); g.position.copy(p); scene.add(g); G.phys.add(p.x, p.y, p.z, 1, 1.2, 1, { nav: false }); c.userData = { orb, r }; return c; });
const stations = world.stations.map((p) => { const lid = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 2.1, 2.2) }); const g = new THREE.Group(); const b = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.7, 0.8), world.mats.dish.clone()); b.position.y = 0.35; b.castShadow = true; const s = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.06, 0.6), lid); s.position.y = 0.73; g.add(b, s); g.position.copy(p); scene.add(g); return { p, lid, cool: 0 }; });

const player = G.player = new Player(G); const timers = []; const setTimeoutGame = (t, f) => timers.push({ t, f });
let bot = null;

function reset() {
  for (const p of G.pickups) p.m.removeFromParent(); for (const n of G.nades) n.m.removeFromParent(); G.pickups.length = G.nades.length = 0; timers.length = 0; G.mission?.clear(); G.time = 0; G.stats = emptyStats(); G.diff = DIFFICULTY[opts.difficulty]; G.setRelays(0); for (let i = 0; i < 4; i++) world.closeDoor(i);
  player.owned = ['rivet']; player.id = 'rivet'; player.grenades = 4; player.resupply(true); player.ammo.rivet.mag = 36; hud.dead(false); G.mission = new Mission(G); player.revive(G.mission.start(), 0);
}

function step(dt) {
  G.time += dt; G.shakeT = Math.max(0, G.shakeT - dt * 1.7); G.stats.chainT -= dt;
  for (const t of timers) t.t -= dt; for (let i = timers.length - 1; i >= 0; i--) if (timers[i].t <= 0) timers.splice(i, 1)[0].f();
  bot?.update(dt); player.update(dt); audio.listener = { x: player.pos.x, z: player.pos.z, yaw: player.yaw };
  G.navT = (G.navT || 0) - dt; if (G.navT < 0) { G.navT = 0.3; G.nav.compute(player.pos.x, player.pos.z, 90, player.pos.y); }
  for (const e of [...G.enemies]) if (e.alive || e.state === 'dying') e.update(dt); if (G.enemies.some((e) => !e.alive && e.type !== 'boss')) G.enemies = G.enemies.filter((e) => e.alive || e.type === 'boss');
  for (const b of G.bolts) {
    const l = b.vel.length() * dt; D.copy(b.vel).normalize(); const w = G.phys.ray(b.pos, D, l); b.life -= dt; const px = player.pos.x - b.pos.x; const pz = player.pos.z - b.pos.z; const k = Math.max(0, Math.min(l, px * D.x + pz * D.z)); const cx = px - D.x * k; const cz = pz - D.z * k; const y = b.pos.y + D.y * k; const near = Math.hypot(cx, cz) < player.radius + b.r + 0.05 && y > player.pos.y - b.r && y < player.pos.y + player.height + b.r;
    if (near && !player.dead && (!w || k <= w.t)) { b.life = 0; player.hurt(b.dmg, b.from); if (b.splash) { fx.explosion(b.pos, [2.6, 0.9, 0.4]); audio.play('boom', b.pos); player.vel.addScaledVector(D, 7); } } else if (w) { b.life = 0; b.pos.addScaledVector(D, w.t); fx.burst(b.pos, 5, [2.4, 1.1, 0.4], { speed: 3, life: 0.25, size: 0.08 }); if (b.splash) { fx.explosion(b.pos, [2.6, 0.9, 0.4]); audio.play('boom', b.pos); if (b.pos.distanceTo(player.eyePos) < b.splash) player.hurt(b.dmg * 0.5, b.from); } } else b.pos.addScaledVector(b.vel, dt);
  }
  G.bolts = G.bolts.filter((b) => b.life > 0);
  for (const n of G.nades) { n.t += dt; const vy = n.vel.y - 16 * dt; n.vel.y = vy; const vx = n.vel.x; const vz = n.vel.z; n.grounded = false; G.phys.move(n, dt); if (n.vel.x !== vx) n.vel.x = -vx * 0.4; if (n.vel.z !== vz) n.vel.z = -vz * 0.4; if (n.grounded) { if (vy < -2) { n.vel.y = -vy * 0.35; audio.play('bounce', n.pos); } n.vel.x *= 0.72; n.vel.z *= 0.72; } n.m.position.copy(n.pos); n.m.rotation.x += dt * 9; const touch = G.enemies.some((e) => e.alive && e.type !== 'boss' && Math.hypot(e.pos.x - n.pos.x, e.pos.z - n.pos.z) < e.radius + 0.25 && n.pos.y - e.pos.y < e.height && n.pos.y > e.pos.y - 1); if (n.t > 1.5 || touch) { n.dead = true; n.m.removeFromParent(); G.explode(n.pos.clone().setY(n.pos.y + 0.25)); } }
  G.nades = G.nades.filter((n) => !n.dead);
  for (const p of G.pickups) { p.t += dt; p.m.rotation.y += dt * 1.6; if (!player.dead && Math.hypot(p.p.x - player.pos.x, p.p.z - player.pos.z) < 1.5 && Math.abs(p.p.y - player.pos.y) < 2.2) { p.dead = true; audio.play('pickup'); if (p.id === 'ammo') { player.resupply(false); hud.toast('Munitions'); } else player.give(p.id); } if (p.dead || (p.id === 'ammo' && p.t > 40)) { p.dead = true; p.m.removeFromParent(); } }
  G.pickups = G.pickups.filter((p) => !p.dead);
  for (const s of stations) { s.cool -= dt; s.lid.color.setRGB(...(s.cool > 0 ? [0.12, 0.16, 0.18] : [0.2, 1.3, 1.4])); if (s.cool <= 0 && !player.dead && Math.hypot(s.p.x - player.pos.x, s.p.z - player.pos.z) < 1.7) { const need = player.health < 100 || player.grenades < 4 || player.owned.some((k) => player.ammo[k].reserve < 0.9 * { rivet: 216, percuteur: 60, fracas: 30 }[k]); if (need) { player.resupply(true); s.cool = 25; audio.play('pickup'); hud.toast('Ravitaillement complet'); } } }
  relayMeshes.forEach((c, i) => { c.userData.orb.rotation.y += dt * 2; c.userData.r.rotation.y += dt; if (i === 3) c.color.setRGB(...(G.mission.zone === 3 && G.mission.step ? [0.15, 1.2, 1.3] : [1.7, 0.22, 0.06])); });
  G.mission.update(dt); world.update(dt, G.time); if (player.dead && player.deadT > 3) G.mission.respawn();
}

function draw(dt) {
  player.view(dt); fx.setBolts(G.bolts); fx.update(dt); player.dir(D); const wall = G.phys.ray(player.eyePos, D, 90); const lim = wall ? wall.t : 90; G.aimFoe = G.enemies.some((e) => { if (!e.alive) return false; const h = e.hit(player.eyePos, D); return h && h.t < lim; });
  const s = -player.pos.z; const inside = s > 141 && s < 203; scene.environmentIntensity += ((inside ? 0.12 : 0.55) - scene.environmentIntensity) * Math.min(1, dt * 3); hemi.intensity += ((inside ? 0.42 : 0.85) - hemi.intensity) * Math.min(1, dt * 3); for (const l of world.galleryLights) l.visible = true;
  sun.target.position.set(Math.round(player.pos.x / 2) * 2, 0, Math.round(player.pos.z / 2) * 2 - 12); sun.position.copy(sun.target.position).add(V.set(-58, 44, 14)); world.dome.position.copy(camera.position); shaderTime.value += dt; world.decor.update(dt, shaderTime.value, camera); hud.update(dt, G); render();
}
function render() { if (opts.quality === 'basse') renderer.render(scene, camera); else composer.render(); }
function resize() { const q = { basse: 0.75, moyenne: 1, haute: Math.min(devicePixelRatio, 1.75) }[opts.quality]; renderer.setPixelRatio(q); renderer.setSize(innerWidth, innerHeight, false); composer.setPixelRatio(q); composer.setSize(innerWidth, innerHeight); world.decor.setQuality(opts.quality); world.decor.setScale(innerHeight * q); fx.setScale(innerHeight * q); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); const sh = opts.quality !== 'basse'; if (renderer.shadowMap.enabled !== sh) { renderer.shadowMap.enabled = sh; scene.traverse((o) => { if (o.material) o.material.needsUpdate = true; }); } }
addEventListener('resize', resize); resize();

// Compile d'avance les matières des machines : pas de saccade à la première apparition.
{ const set = new THREE.Group(); for (const t of ['grelot', 'timbre', 'gong', 'diapason']) set.add(makeModel(t)); set.add(makeBoss(), makeResonator()); set.position.set(0, 0, -30); scene.add(set); renderer.setRenderTarget(composer.renderTarget1); renderer.compile(scene, camera); renderer.setRenderTarget(null); set.removeFromParent(); }

// ---- États et menus
const show = (id) => { for (const s of ['menu', 'pause', 'end', 'settings', 'help']) $(s).hidden = s !== id; $('hud').hidden = !!id; const f = id && $(id).querySelector('button'); f?.focus({ preventScroll: true }); };
const fmt = (t) => `${Math.floor(t / 60)} min ${String(Math.floor(t % 60)).padStart(2, '0')} s`;
let lockFails = 0;
async function lock() { if (testing) return true; try { await $('view').requestPointerLock(); lockFails = 0; return true; } catch { lockFails++; return lockFails > 1; } }
async function play() { audio.start(); const ok = await lock(); if (!ok) { $('lock-msg').textContent = 'Le navigateur retient encore la souris. Attends une seconde et reprends.'; show('pause'); G.state = 'pause'; return; } $('lock-msg').textContent = ''; show(null); G.state = 'play'; }
function pause() { if (G.state !== 'play') return; G.state = 'pause'; Object.assign(player.input, { f: 0, r: 0, fire: false, aim: false, sprint: false, crouch: false, jump: false }); keys.clear(); document.exitPointerLock?.(); audio.suspend(); show('pause'); }
function finish() { G.state = 'end'; document.exitPointerLock?.(); audio.target = 0.15; const s = G.stats; const best = store.get(`best.${opts.difficulty}`, null); const rec = !best || G.time < best; if (rec) store.set(`best.${opts.difficulty}`, G.time); for (const [k, v] of Object.entries({ time: fmt(G.time), score: s.score.toLocaleString('fr-CA'), kills: s.kills, acc: `${Math.round(s.hits / Math.max(1, s.shots) * 100)} %`, deaths: s.deaths, best: fmt(rec ? G.time : best) })) $(`e-${k}`).textContent = v; $('e-diff').textContent = G.diff.label; show('end'); }
const begin = () => { reset(); play(); };
$('b-play').onclick = begin; $('b-again').onclick = begin; $('b-resume').onclick = play; $('b-restart').onclick = begin; $('b-check').onclick = () => { G.mission.respawn(); play(); }; const toMenu = () => { G.state = 'menu'; refreshBest(); show('menu'); }; $('b-quit').onclick = toMenu; $('b-menu').onclick = toMenu;
let from = 'menu'; for (const b of document.querySelectorAll('[data-open]')) b.onclick = () => { from = b.closest('section').id; show(b.dataset.open); }; for (const b of document.querySelectorAll('[data-back]')) b.onclick = () => show(from);
const refreshBest = () => { const b = store.get(`best.${opts.difficulty}`, null); $('best').textContent = b ? `Meilleur temps en ${DIFFICULTY[opts.difficulty].label.toLowerCase()} : ${fmt(b)}` : ''; };
for (const r of document.querySelectorAll('[name=diff]')) { r.checked = r.value === opts.difficulty; r.onchange = () => { opts.difficulty = r.value; store.set('opts', opts); refreshBest(); }; }
for (const k of ['sens', 'fov', 'volume', 'music', 'quality', 'invert']) { const e = $(`o-${k}`); const out = $(`v-${k}`); if (e.type === 'checkbox') e.checked = opts[k]; else e.value = opts[k]; const lab = () => { if (out) out.textContent = k === 'fov' ? `${opts[k]}°` : k === 'sens' ? opts[k].toFixed(2) : `${Math.round(opts[k] * 100)} %`; }; lab(); e.oninput = () => { opts[k] = e.type === 'checkbox' ? e.checked : k === 'quality' ? e.value : Number(e.value); store.set('opts', opts); lab(); audio.setVolume(opts.volume); audio.setMusic(opts.music); if (k === 'quality') resize(); }; }
refreshBest();

// ---- Entrées (codes physiques : WASD en QWERTY, ZQSD en AZERTY)
const keys = new Set(); const I = player.input;
const sync = () => { I.f = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0); I.r = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0); I.sprint = keys.has('ShiftLeft') || keys.has('ShiftRight'); I.crouch = keys.has('KeyC'); };
addEventListener('keydown', (e) => {
  if (G.state !== 'play') return; if (e.code === 'Escape' || e.code === 'KeyP') { pause(); return; } if (e.ctrlKey || e.metaKey) return; e.preventDefault(); if (e.repeat) return; keys.add(e.code); sync();
  const i = { Digit1: 0, Digit2: 1, Digit3: 2 }[e.code]; if (i !== undefined && player.owned[i]) player.select(player.owned[i]); if (player.dead) return; if (e.code === 'Space') I.jump = true; if (e.code === 'KeyR') player.reload(); if (e.code === 'KeyF') player.melee(); if (e.code === 'KeyG' || e.code === 'KeyQ') player.grenade(); if (e.code === 'KeyE') G.mission.prompt()?.run();
});
addEventListener('keyup', (e) => { keys.delete(e.code); if (e.code === 'Space') I.jump = false; sync(); });
addEventListener('mousemove', (e) => { if (G.state !== 'play' || player.dead || bot) return; const k = 0.0021 * opts.sens * (1 - player.zoom * (1 - player.weapon.zoom)); const mx = Math.max(-250, Math.min(250, e.movementX)); const my = Math.max(-250, Math.min(250, e.movementY)) * (opts.invert ? -1 : 1); player.yaw -= mx * k; player.pitch = Math.max(-1.5, Math.min(1.5, player.pitch - my * k)); player.sway.x = Math.max(-0.03, Math.min(0.03, player.sway.x - mx * 0.00012)); player.sway.y = Math.max(-0.03, Math.min(0.03, player.sway.y + my * 0.00012)); });
$('view').addEventListener('mousedown', (e) => { if (G.state !== 'play') return; if (e.button === 0) I.fire = true; if (e.button === 2) I.aim = true; if (e.button === 1) { e.preventDefault(); player.melee(); } });
addEventListener('mouseup', (e) => { if (e.button === 0) I.fire = false; if (e.button === 2) I.aim = false; }); addEventListener('contextmenu', (e) => e.preventDefault()); addEventListener('wheel', (e) => { if (G.state === 'play') player.cycle(Math.sign(e.deltaY)); }, { passive: true });
document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && G.state === 'play') pause(); }); addEventListener('blur', () => { if (!testing) pause(); });

// ---- Boucle
let last = performance.now(); let slow = 0; reset(); show('menu');
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(0.1, (now - last) / 1000); last = now; if (G.manual) return;
  if (G.state === 'play') { const n = Math.ceil(dt / 0.02); for (let i = 0; i < n && G.state === 'play'; i++) step(dt / n); draw(dt); slow = dt > 0.034 ? slow + dt : Math.max(0, slow - dt * 2); if (slow > 5 && opts.quality !== 'basse' && !testing) { opts.quality = opts.quality === 'haute' ? 'moyenne' : 'basse'; $('o-quality').value = opts.quality; resize(); hud.toast(`Qualité réduite : ${opts.quality}`); slow = 0; } } else if (G.state === 'menu') { const t = now / 1000; shaderTime.value += dt; world.decor.update(dt, shaderTime.value, camera); camera.position.set(Math.sin(t * 0.06) * 12, 5.2, -14); camera.rotation.set(0.05, Math.sin(t * 0.05) * 0.16, 0); camera.fov = 58; camera.updateProjectionMatrix(); for (const m of Object.values(player.guns)) m.visible = false; sun.target.position.set(0, 0, -44); sun.position.set(-58, 44, -30); world.dome.position.copy(camera.position); render(); } else if (G.state === 'end') { world.update(dt); shaderTime.value += dt; world.decor.update(dt, shaderTime.value, camera); fx.update(dt); render(); }
}
requestAnimationFrame(frame);

// Accès de test : partie jouée par un robot en temps accéléré (?bot).
if (testing) window.carillon = { G, composer, renderer, get bot() { return bot; }, reset, step, draw, start(skill, zone = 0) { G.manual = true; reset(); if (zone) { for (let i = 0; i < zone - 1; i++) world.openDoor(i, true); if (zone > 1) player.owned.push('percuteur'); if (zone > 2) player.owned.push('fracas'); G.mission.enter(zone); player.revive(G.mission.start(), 0); } bot = new Bot(G, skill); G.state = 'play'; show(null); }, watch(sec) { for (let i = 0; i < sec * 60 && G.state === 'play'; i++) { step(1 / 60); fx.update(1 / 60); } draw(1 / 60); }, run(sec) { for (let i = 0; i < sec * 60 && G.state === 'play'; i++) step(1 / 60); return this.info(); }, stopBot() { bot = null; }, info() { const p = player; return { state: G.state, time: +G.time.toFixed(1), zone: G.mission.zone, step: G.mission.step, n: G.mission.n, enemies: G.enemies.filter((e) => e.alive).map((e) => `${e.type}@${e.pos.x.toFixed(0)},${(-e.pos.z).toFixed(0)}`), boss: G.mission.boss && +G.mission.boss.ratio.toFixed(2), bot: bot && bot.trace?.(), pos: [p.pos.x, p.pos.y, -p.pos.z].map((v) => +v.toFixed(1)), hp: [Math.round(p.shield), Math.round(p.health)], ammo: p.ammo, stats: { ...G.stats } }; } };
