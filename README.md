<p align="center">
  <a href="https://mo3tech.github.io/carillon/"><img src="docs/hero.jpg" alt="The Bourdon, a giant porcelain bell machine, hovers over a ring of light between dark stone pillars. Title: Carillon, silence the bells of a salt moon."></a>
</p>

<p align="center">
  <b>A complete sci-fi FPS in one HTML file. Every texture, model and sound is made by code.</b>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Three.js-0.188-1d1420?logo=threedotjs&logoColor=white" alt="Three.js 0.188">
  <img src="https://img.shields.io/badge/single_file-797_KB-ff7a45" alt="Single file, 797 KB">
  <img src="https://img.shields.io/badge/asset_files-0-2f8f96" alt="Zero asset files">
</p>

<h3 align="center"><a href="https://mo3tech.github.io/carillon/">▶ Play in your browser</a></h3>

<p align="center">
  <a href="#play">Controls</a> ·
  <a href="#the-machines">Machines</a> ·
  <a href="#how-its-made">How it's made</a> ·
  <a href="#development">Development</a> ·
  <a href="README.fr.md">Français</a>
</p>

You are a maintenance diver, stranded on a moon made of salt. The colony's bells have woken up, and they have grown legs. Cross five zones, break the porcelain machines, and stop the **Bourdon** before it rings one last time.

One run takes about ten minutes.

<p align="center">
  <img src="docs/gameplay.webp" width="800" alt="Gameplay: fighting on the salt flats, holding a relay in the antenna yard, then the boss fight at the belfry.">
  <br><sub>Real game footage, played by the project's test bot. The in-game text is in French.</sub>
</p>

## Play

**[Play online](https://mo3tech.github.io/carillon/)** in Chrome or Edge, on a computer with a mouse.

To keep a copy that works offline:

1. Download [`dist/carillon.html`](dist/carillon.html) (use the *Download raw file* button).
2. Double-click it. There is nothing to install.

| Key | Action |
|---|---|
| <kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> (ZQSD on AZERTY) | Move |
| Mouse, left click, right click | Look, fire, aim |
| <kbd>Space</kbd> <kbd>Shift</kbd> <kbd>C</kbd> | Jump, sprint, crouch |
| <kbd>F</kbd>, <kbd>G</kbd> or <kbd>Q</kbd> | Melee, grenade |
| <kbd>R</kbd> <kbd>E</kbd> | Reload, interact |
| <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> or wheel | Switch weapon |
| <kbd>Esc</kbd> or <kbd>P</kbd> | Pause |

Your shield follows the *Halo 3* rules: stay unhurt for 5 seconds and it refills in 2. Health is hidden and comes back later, on its own. Cover matters. Three difficulty levels change the damage you take, enemy toughness and how many machines attack at once.

## The machines

| | What it does | How to break it |
|---|---|---|
| **Grelot** | Rolls in, then leaps | Shoot before the jump |
| **Timbre** | Fires bursts behind a recharging shield | Break the shield, then don't let go |
| **Gong** | Walks behind a disc that stops bullets | Aim for the top slit, use a grenade, or get behind it |
| **Diapason** | Flies and charges a precision beam | Move when the beam thickens |
| **Bourdon** | The boss, in three phases | Smash its resonators, hit the clapper, jump the shockwaves |

You carry three weapons: the **Rivet** automatic carbine, the **Percuteur** precision rifle and the **Fracas** shotgun.

## Five zones

| | |
|---|---|
| ![Salt flats with two machines under a setting sun](docs/plage.jpg)<br>**1. Plage de sel**, the crash site | ![Antenna yard with pennants, a shielded machine and a ringed planet](docs/cour.jpg)<br>**2. Cour des antennes**, three relays to hold |
| ![Dark gallery lit by cold lamps, with control screens on the walls](docs/galerie.jpg)<br>**3. Galerie 9**, close quarters | ![Flooded basin reflecting the sun, with a giant cracked bell on the horizon](docs/bassin.jpg)<br>**4. Bassin de saumure**, open water |
| ![The Bourdon opens its petals and exposes its burning clapper](docs/beffroi.jpg)<br>**5. Le Beffroi**, the boss arena | ![A window onto a foundry full of hanging bells, beside pipes and gauges](docs/fonderie.jpg)<br>*A window in Galerie 9* |

## How it's made

The repository holds no image, model or audio file that the game loads. Three.js is the only runtime dependency.

- **A foundry that isn't there.** The room behind the glass in Galerie 9 is a flat pane. Its shader traces a ray into an imaginary hall for each pixel, so the hanging bells shift as you walk past.
- **One atmosphere.** The fog in Three.js is replaced with a directional haze: gold toward the sun, mauve away from it, thicker near the ground.
- **Painted porcelain.** Cobalt friezes and gold-filled cracks are drawn on a canvas, then wrapped around the machines.
- **Synthesized sound.** Weapons, bells and music all come from the Web Audio API.
- **No shader stalls.** Materials compile during loading and the number of lights never changes, which keeps new enemies from freezing the frame.
- **A bot that finishes the game.** It plays full runs at every difficulty, with good aim or poor aim, and reports deaths, accuracy and time.

On a GTX 1060 3 GB, combat holds about 60 frames per second at 1920 × 1080.

```mermaid
flowchart LR
  config[config.js<br>all balancing] --> mission & enemies & player
  mission[mission.js<br>waves, goals, dialogue] --> enemies[enemies.js<br>AI, then animation]
  physics[physics.js<br>collisions, navigation] --> enemies & player[player.js<br>movement, weapons]
  world[world.js<br>five zones] --> physics
  decor[decor · gallery · horizon<br>scenery, no collision] --> world
  shading[shading.js<br>sun, haze, wear] --> decor
```

## Development

You need Node.js.

```bash
git clone https://github.com/Mo3Tech/carillon.git
cd carillon
npm install
npm run build
```

The build writes everything into `dist/carillon.html`. To change the difficulty, weapons or enemies, start with [`src/config.js`](src/config.js).

| Command | What it checks |
|---|---|
| `npm test` | Build, physics, then each zone played by the bot |
| `node tests/play.mjs normal complet` | A full run by the bot |
| `node tests/human.mjs` | Real keyboard and mouse input, menus, frame rate |
| `node tests/views.mjs` | 25 fixed views, render cost and a collision fingerprint |
| `node tests/perf.mjs 1920 1080` | Frame rate during live combat |

The browser tests use Playwright (`npx playwright install chromium`) and were written on Windows with a dedicated GPU. Run the performance tests one at a time.

## Known limits

- Keyboard and mouse only: no touch or gamepad support.
- Menus, dialogue and code comments are in French.
- A graphics card with little free memory may need a lower quality setting.

## Credits

Built by [Mo3Tech](https://github.com/Mo3Tech) with [Claude Code](https://claude.com/claude-code), on [Three.js](https://threejs.org) (MIT license).

The combat rhythm (recharging shield, grenades, melee, a few well-matched weapons) is inspired by *Halo 3*. The world, characters, machines and code are original. This project has no link with Microsoft or Halo Studios.

## License

[MIT](LICENSE). Reuse the code freely, and keep the copyright notice.
