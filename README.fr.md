<p align="center">
  <img src="docs/hero.jpg" alt="Le Bourdon, machine-cloche géante en porcelaine, flotte au-dessus d'un anneau de lumière entre des piliers sombres.">
</p>

<p align="center">
  <b>Un FPS de science-fiction complet dans un seul fichier HTML. Textures, modèles et sons sont générés par le code.</b>
</p>

<h3 align="center"><a href="https://mo3tech.github.io/carillon/">▶ Jouer dans le navigateur</a></h3>

<p align="center"><a href="README.md">English</a></p>

Tu es une plongeuse de maintenance, échouée sur une lune de sel. Les cloches de la colonie se sont réveillées, et il leur a poussé des pattes. Traverse cinq zones, brise les machines de porcelaine et arrête le **Bourdon** avant sa dernière sonnerie.

Une partie dure environ dix minutes.

<p align="center">
  <img src="docs/gameplay.webp" width="800" alt="Séquences de jeu : la plage de sel, la cour des antennes et le combat contre le Bourdon.">
  <br><sub>Vraies images du jeu, jouées par le robot de test du projet.</sub>
</p>

## Jouer

**[Jouer en ligne](https://mo3tech.github.io/carillon/)** avec Chrome ou Edge, sur un ordinateur muni d'une souris.

Pour garder une copie hors ligne :

1. Télécharge [`dist/carillon.html`](dist/carillon.html) (bouton *Download raw file*).
2. Double-clique dessus. Aucune installation.

| Touche | Action |
|---|---|
| W A S D (ZQSD en AZERTY) | Se déplacer |
| Souris, clic gauche, clic droit | Regarder, tirer, viser |
| Espace, Maj, C | Sauter, courir, s'accroupir |
| F, G ou Q | Corps à corps, grenade |
| R, E | Recharger, interagir |
| 1 2 3 ou molette | Changer d'arme |
| Échap ou P | Pause |

Le bouclier suit les règles de *Halo 3* : après 5 secondes sans dégât, il se recharge en 2 secondes. La santé est cachée et remonte à part, après 10 secondes.

## Les machines

| Nom | Comportement | Réponse |
|---|---|---|
| **Grelot** | Roule puis bondit | Tirer avant le bond |
| **Timbre** | Tire en rafales, bouclier rechargeable | Briser le bouclier et enchaîner |
| **Gong** | Disque qui bloque les tirs | Fente du haut, grenade, corps à corps ou dos |
| **Diapason** | Rayon de précision en vol | Bouger quand le rayon épaissit |
| **Bourdon** | Boss en trois phases | Casser les résonateurs, viser le battant, sauter les ondes |

## Développer

```bash
npm install
npm run build
npm test
```

- `src/config.js` : tout l'équilibrage (dégâts, vitesses, difficulté, boss)
- `src/mission.js` : objectifs, vagues, dialogues, points de reprise
- `src/world.js`, `src/textures.js`, `src/geometry.js` : niveaux, matières et volumes
- `src/decor.js`, `src/gallery.js`, `src/horizon.js` : habillage sans collision, Galerie 9, ciel et lointains
- `src/shading.js` : soleil, brume, usure, boucliers, rayons de lumière
- `src/enemies.js` : comportements, puis animation (`animate` et `show`, sans effet sur les règles)
- `src/models.js`, `src/porcelain.js`, `src/guns.js` : machines, porcelaine, armes et mains
- `src/vitals.js` : règles du bouclier et de la santé
- `src/player.js`, `src/physics.js` : déplacements, armes, collisions, navigation
- `src/fx.js`, `src/audio.js` : effets, sons et musique synthétisés

Contrôles : `node tests/play.mjs normal complet` fait jouer le robot du début à la fin, `node tests/human.mjs` vérifie clavier et souris, `node tests/views.mjs` capture 25 vues fixes et l'empreinte des collisions (`bdebc2b0` tant que le terrain n'a pas changé), `node tests/perf.mjs 1920 1080` mesure la fluidité. Lancer les mesures une à la fois : plusieurs navigateurs saturent une carte de 3 Go. `node tests/media.mjs` refait les images de cette page.

## Crédits

Créé par [Mo3Tech](https://github.com/Mo3Tech) avec [Claude Code](https://claude.com/claude-code), sur [Three.js](https://threejs.org) (licence MIT).

Le rythme de combat s'inspire de *Halo 3*. L'univers, les machines et le code sont originaux ; ce projet n'a aucun lien avec Microsoft ni Halo Studios.

## Licence

[MIT](LICENSE). Le code est réutilisable librement, à condition de conserver la mention de droit d'auteur.
