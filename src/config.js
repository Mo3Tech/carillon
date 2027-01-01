// Tous les réglages d'équilibrage sont ici.
export const PLAYER = {
  radius: 0.4, height: 1.8, eye: 1.62, crouchEye: 1.05,
  walk: 6.2, sprint: 9, crouch: 3.2, jump: 7.3, gravity: 16,
  // Valeurs de Halo 3 : 70 points de bouclier, rechargés en 2 s après 5 s sans dégât ;
  // 45 points de santé, qui remontent de 9 par seconde après 10 s.
  shield: 70, shieldDelay: 5, shieldRefill: 2, health: 45, healthDelay: 10, healthRate: 9,
  damageScale: 0.51, // dégâts des machines ramenés à ces 115 points, à résistance totale égale
  grenades: 4,
};

export const WEAPONS = {
  rivet: { name: 'Rivet', kind: 'Carabine automatique', damage: 9, crit: 1.6, rate: 10, mag: 36, reserve: 216, spread: 0.011, bloom: 0.0035, maxBloom: 0.03, reload: 1.6, pellets: 1, auto: true, kick: 0.009, zoom: 0.8, range: 120 },
  percuteur: { name: 'Percuteur', kind: 'Fusil de précision', damage: 36, crit: 2.4, rate: 2.7, mag: 12, reserve: 60, spread: 0.001, bloom: 0.012, maxBloom: 0.03, reload: 2, pellets: 1, auto: false, kick: 0.028, zoom: 0.36, range: 200 },
  fracas: { name: 'Fracas', kind: 'Fusil à dispersion', damage: 13, crit: 1.3, rate: 1.25, mag: 6, reserve: 30, spread: 0.05, bloom: 0, maxBloom: 0, reload: 2.1, pellets: 10, auto: false, kick: 0.06, zoom: 0.85, range: 32 },
};

// size : échelle du modèle et de ses volumes d'impact. L'encombrement au sol grandit moins, pour garder les passages.
export const ENEMIES = {
  grelot: { name: 'Grelot', hp: 32, shield: 0, speed: 6.6, radius: 0.45, height: 0.95, score: 50, size: 1.35 },
  timbre: { name: 'Timbre', hp: 60, shield: 40, speed: 4.2, radius: 0.5, height: 2, score: 100, size: 1.35 },
  gong: { name: 'Gong', hp: 190, shield: 0, speed: 2.5, radius: 0.8, height: 2.5, score: 250, size: 1.35 },
  diapason: { name: 'Diapason', hp: 60, shield: 0, speed: 3.6, radius: 0.6, height: 1.6, score: 150, fly: true, size: 1.35 },
};

export const DIFFICULTY = {
  facile: { label: 'Facile', damage: 0.5, tokens: 2, hp: 0.85 },
  normal: { label: 'Normal', damage: 1, tokens: 3, hp: 1 },
  difficile: { label: 'Difficile', damage: 1.55, tokens: 5, hp: 1.2 },
};

export const BOSS = { phases: 3, phaseHp: 780, resonatorHp: 170, openTime: 17, size: 1.25, resonatorSize: 1.2 };
