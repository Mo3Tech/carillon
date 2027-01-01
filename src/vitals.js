// Bouclier et santé du joueur, selon les règles de Halo 3 :
// le bouclier encaisse d'abord ; après un délai sans dégât, il se recharge entièrement à vitesse constante.
// La santé est cachée, et remonte à part, plus tard et plus lentement.
import { PLAYER as C } from './config.js';

export const SHIELD_RATE = C.shield / C.shieldRefill;

export function absorb(v, damage) {
  const taken = Math.min(v.shield, damage); const broke = v.shield > 0 && taken >= v.shield;
  v.shield -= taken; v.health = Math.max(0, v.health - (damage - taken)); return broke;
}

// quiet : secondes écoulées depuis le dernier dégât. Renvoie vrai pendant la recharge du bouclier.
export function recover(v, quiet, dt) {
  if (quiet >= C.healthDelay) v.health = Math.min(C.health, v.health + C.healthRate * dt);
  if (quiet < C.shieldDelay || v.shield >= C.shield) return false;
  v.shield = Math.min(C.shield, v.shield + SHIELD_RATE * dt); return true;
}
