// Règles du bouclier : valeurs et délais de Halo 3.
import test from 'node:test'; import assert from 'node:assert/strict'; import { absorb, recover } from '../src/vitals.js';
const near = (a, b, e = 0.05) => assert.ok(Math.abs(a - b) <= e, `${a} au lieu de ${b}`);
// Temps nécessaire pour qu'une condition soit vraie, depuis le dernier dégât.
const wait = (v, done) => { let t = 0; while (!done(v) && t < 60) { t += 1 / 120; recover(v, t, 1 / 120); } return t; };
test('le bouclier encaisse avant la santé, le surplus passe', () => { const v = { shield: 70, health: 45 }; assert.equal(absorb(v, 50), false); assert.deepEqual(v, { shield: 20, health: 45 }); assert.equal(absorb(v, 30), true); assert.deepEqual(v, { shield: 0, health: 35 }); });
test('115 points de dégâts tuent', () => { const v = { shield: 70, health: 45 }; absorb(v, 114); assert.equal(v.health, 1); absorb(v, 1); assert.equal(v.health, 0); });
test('la recharge attend 5 s, puis dure 2 s', () => { near(wait({ shield: 0, health: 45 }, (v) => v.shield > 0), 5); near(wait({ shield: 0, health: 45 }, (v) => v.shield >= 70), 7); near(wait({ shield: 35, health: 45 }, (v) => v.shield >= 70), 6); });
test('un dégât pendant la recharge relance le délai', () => { const v = { shield: 0, health: 45 }; for (let t = 5; t < 6; t += 1 / 120) recover(v, t, 1 / 120); near(v.shield, 35, 0.5); absorb(v, 10); near(wait(v, (q) => q.shield > 26), 5); });
test('la santé remonte à part : 10 s, puis 9 points par seconde', () => { near(wait({ shield: 70, health: 1 }, (v) => v.health > 1), 10); near(wait({ shield: 70, health: 9 }, (v) => v.health >= 45), 14); });
