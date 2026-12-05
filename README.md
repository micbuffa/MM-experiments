# Marbylon Madness 3D (`Remaster` Branch)

Standalone 3D homage to Atari's **Marble Madness (1984)** built with **TypeScript, BabylonJS 9.33.2, Havok Physics (WASM), custom WebGL GLSL shaders, and a WebAssembly AudioWorklet** — **no MAME and no Atari ROMs required at runtime**.

> Looking for the original MAME/EmulatorJS 3D arcade wrapper? See the `main` branch (live beta: https://micbuffa.github.io/MM-experiments/).

---

## Current Status (All 6 Original Courses Playable + 100% 3D Attract & Victory Modes)

The **`Remaster`** branch runs **all 6 original arcade courses standalone** with automatic course chaining (`1 → 2 → 3 → 4 → 5 → 6`) at **`http://127.0.0.1:5173/remaster.html`** (live demo: **https://micbuffa.github.io/MM-experiments/remaster/**):

1. **Level 1 — _Practice Race_**: opening flyover, start lift, jump ramps, gorge, `GOAL` flags & time-bonus fanfare.
2. **Level 2 — _Beginner Race_**: Black Marble AI (68010 patrol/chase/attack graph), 3 Green Worms, animated drawbridge, drop-pipe & Y-pipe traversals, and frictionless ROM ice basin.
3. **Level 3 — _Intermediate Race_**: animated sine-wave bridge, copper pipe launcher, 4 Green Worms, and 7 gelatinous Acid Amoebas with dissolve VFX/SFX.
4. **Level 4 — _Aerial Race_**: frictionless start ice beams (with 2P rail-steering assist), twin vacuums with suction VFX, rhythmic floor pistons with arcade upward marble launches, spring catapult launcher, rhythmic overhead hammers, Black Marble guardian, and 159-point native ROM respawn table (never respawning on pistons, hammers, or vacuums).
5. **Level 5 — _Silly Race_**: uphill inverted-gravity course, 9 squashable miniature enemies (`+3 SEC` / `+500 pts` + per-kind ROM squash SFX), curly red Y-pipe, 10 flying birds across 5 lanes (spiral 8-fragment bird death), and bidirectional zero-jump Escher `?` arch teleport.
6. **Level 6 — _Ultimate Race_**: floating amber sand plateau (`4×` drag), 2×2 golden pit → twin wedge tunnels, cyan ice strips & 4-pyramid ice diamond (with elastic pyramid deflection & stalled anti-softlock nudge), anisotropic ribbed worm slopes (`X: 5× / Z: 1×`), 10 Hz animated shimmering peach amoeba plateaus, Black Marble guardian (shatters on drop), 144-point native ROM respawn table, 4-phase disappearing-block maze (`41 frames` at `60 Hz`) + 3D `CONGRATULATIONS!` finish.

### 100% 3D WebGL + GLSL Attract & Victory Modes

- **4-Stage 3D Attract Mode** ([`src/remaster/rendering/createAttract3DScene.ts`](src/remaster/rendering/createAttract3DScene.ts), [`src/remaster/rendering/createAmigaDemo3DScene.ts`](src/remaster/rendering/createAmigaDemo3DScene.ts), [`src/remaster/engine/remasterAttract.ts`](src/remaster/engine/remasterAttract.ts)):
  1. **Live 3D Flyover**: real 3D courses scrolling live behind a floating holographic GLSL title & raycasted 3D `1 PLAYER` / `2 PLAYERS` buttons.
  2. **Live 3D AI Demo**: real-time Havok AI autopilot playing the course while cycling all 5 3D cameras.
  3. **Amiga 500 Demoscene Homage**: custom GLSL Copper bars, Boing-Ball sinusoidal checkerboard floor, periodic CRT glitches, 48 thin-instanced morphing 3D Vectorballs (`Cube → Torus → Helix → Sphere`), flat-stepped + wireframe sinusoidally deformed polyhedron, an **equatorial 3D orbital rainbow sinusoidal scrolltext** orbiting the Vectorballs plus a classic bottom sinusoidal scroller (both editable in [`src/remaster/engine/amigaScrollTexts.ts`](src/remaster/engine/amigaScrollTexts.ts) with automatic duration scaling).
  4. **3D Arcade Showcase**: custom GLSL neon horizon grid, Fresnel energy rings, stepped marble pedestal, orbiting glossy marbles, Hall of Fame, and tribute credits.
- **Stereo TFMX / Amiga Tracker Placeholder Soundtrack** ([`src/remaster/audio/createAmigaTrackerMusic.ts`](src/remaster/audio/createAmigaTrackerMusic.ts)): 3 original WebAudio chiptune themes (epic Turrican-inspired 130 BPM demo theme, cosmic 122 BPM showcase theme, uplifting 128 BPM victory theme) with stereo echo, resonant synth-brass lead, string pad & drums — cleanly isolated for Peter Salomonsen's upcoming WebAssembly Music compositions.
- **100% 3D Final Victory & Game Over Hall of Fame** ([`src/remaster/rendering/createVictory3DScene.ts`](src/remaster/rendering/createVictory3DScene.ts)): custom GLSL aurora sky & iridescent gold Trophy Marble, 96 thin-instanced 3D confetti shards, live keyboard 3-letter Hall of Fame initials entry (`localStorage`), scrolling credits, and raycasted 3D `PLAY AGAIN` / `TITLE 3D` buttons.
- **Authentic 1984 Atari System 1 8×8 Bitmap Font** ([`src/remaster/rendering/arcadeBitmapFont.ts`](src/remaster/rendering/arcadeBitmapFont.ts)): pixel-crisp 8×8 arcade glyphs across all 3D title, Amiga, and victory scenes.

### Engine Architecture

- **Own Fixed-Step Game Engine (`60 Hz`)** ([`src/remaster/engine/`](src/remaster/engine/), [`src/remaster/level2/`](src/remaster/level2/)–[`src/remaster/level6/`](src/remaster/level6/)): deterministic pure-TypeScript simulation covering opening flyover, countdown timer, **classic arcade Magic Wand (`+10 SEC` low-time rescue with 3D waving wand, marble squash-and-stretch & sparkling chime)**, automatic `1 → 6` course chaining with cumulative P1/P2 scores, progress & time-bonus scoring, 3-cell lethal shatter + broom sweep, `< 3`-cell dizzy stun (`1.67 s`), elevation-preserving safe respawn, `GOAL` arrival, and 1P/2P support.
- **Havok 3D Physics** ([`src/remaster/physics/`](src/remaster/physics/)): welded & slope-smoothed floor collision meshes (`restitution = 0`, `MULTIPLY`), elastic wall/cliff & marble-to-marble billiard bounces (`MAXIMUM`, `0.90–0.96`), static `PhysicsShapeMesh` phase swapping (`60 FPS`) for Level 6's disappearing maze, automatic colliders on landmarks & pyramids, terminal fall velocity cap, live **`Ball Sensitivity`** slider (`0.25×–2.00×`, default `1.15×`), and `Space` turbo boost.
- **Hybrid Level Format (`RemasterLevelV1`)** ([`src/remaster/levels/`](src/remaster/levels/)): combines height-grid layers (for the 6 original courses) with free-form 3D volumes (`volumes[]`) ready for future multi-tier _Hamsterball_-style levels and an in-browser level editor.
- **WebAssembly AudioWorklet** ([`native/audio/opm_pokey.cpp`](native/audio/opm_pokey.cpp), [`src/remaster/audio/`](src/remaster/audio/)): standalone WASM synth running in an `AudioWorkletProcessor` with independent **Music** / **SFX** mix sliders, rolling rumble, verified SFX in [`public/assets/audio/sfx-bank.json`](public/assets/audio/sfx-bank.json), and a live **`.vgm` / `.vgz`** player.
- **Full 3D Presentation**: BabylonJS 9.33.2 terrain, live cast shadows on all marbles, thin-instanced 3D marble motion trails ([`src/remaster/rendering/createMarbleTrail.ts`](src/remaster/rendering/createMarbleTrail.ts)), global Retina-crisp CRT scanlines (`S`, ON by default), animated `GOAL` flags, spiral respawn/shatter fragments, 5 cameras (`Arcade`, `Follow`, `Overhead`, `Chase`, `Chase High`), trackpad Pointer Lock, keyboard, and native **Gamepad API** support.

### Roadmap & Tracking

- **[REMASTER_OWN_ENGINE_SPEC.md](REMASTER_OWN_ENGINE_SPEC.md)**: full architecture specification, physics/audio design, and live phase-by-phase task tracker (Phase 0 → Phase 5).
- **[PETER_MUSIC_SFX_INFO.md](PETER_MUSIC_SFX_INFO.md)**: dedicated technical guide for **Peter Salomonsen** covering the YM2151/POKEY WASM synth, `.vgm` authoring (Furnace Tracker), WebAssembly Music / live-coding integration, WAM 2.0 plugins, and gameplay audio events.
- **[HANDOFF.md](HANDOFF.md)**: detailed session log and technical history.

---

## Quick Start

- **Node.js** `>= 24.0.0` (see `.nvmrc`) and **npm** (`package-lock.json` is authoritative).
- Optional: **Emscripten (`emcc`)** only if you edit `native/audio/opm_pokey.cpp` and rebuild `opm-pokey.wasm`.

```bash
npm ci
npm run dev
```

Open **`http://127.0.0.1:5173/remaster.html`** to play the standalone Remaster (no ROM setup needed).

---

## ChaChaBall : musique et mécanismes Hamsterball locaux

Les parcours ChaChaBall s'enchaînent automatiquement **Beginner → Cascade → Intermediate → Dizzy → Tower → Up → Neon** après
l'arrivée, en conservant les scores et le mode 1P/2P. Le délai est de 3,2 secondes ;
**Space** (ou un tap sur le terrain) permet de continuer immédiatement. Le dernier
parcours disponible ramène pour le moment à l'écran titre, sans saisie de high score. Une défaite ChaChaBall revient également à cet accueil, sans écran de victoire Marble Madness. Choisir directement un parcours
dans le menu commence une nouvelle session avec des scores à zéro.

**Tower Race est le cinquième niveau de la campagne, en 1P ou 2P**, également
accessible directement dans le menu et le sélecteur. Terrain, musique, catapulte, pont-levis avec chaînes, doubles
trappes, moulin, trois masses et Chomper sont raccordés. Quand la bille tombe
dans sa gueule, la caméra garde le cadrage sur Chomper jusqu'à la réapparition.
La bille se reconstruit progressivement au point sûr après une mort, même après
une longue partie et une chute dans le vide. Les sept tours fixes
actives du château sont importées avec leurs collisions. Checkpoints A/B, bonus
unique, trajectoire imposée, signal JUMP et passage secret sont raccordés. Le secret
Tower se sauvegarde séparément et débloque désormais **Tower Arena · 2P**. La traversée a été
validée par Michel. Après Tower, enchaînement automatique vers Up Race. [État du portage](docs/remaster/hamsterball-tower-audit.md).
Pour préparer uniquement sa musique originale localement :
`python3 scripts/prepare-hamsterball-music.py --song level5`.

**Up Race est le sixième niveau de la campagne**, après Tower, et reste accessible dans le menu ChaChaBall et le
sélecteur, en 1P ou en split screen vertical 2P. Ascenseurs, deux aspirateurs,
deux cylindres de lancement et cible de bonus **+5 secondes** sont raccordés.
La réception des deux lancements a été vérifiée dans Chrome à 30/60/120 Hz.
La pesanteur suit désormais la récurrence du Player original : elle diminue au
contact et remonte hors contact, avec les plafonds HELP/UNHELP près du GOAL.
Les commandes gardent le gain ordinaire ; les compensations de pente et le
couple moteur ajoutés sont retirés. Les raccords et huit familles de pentes sont
testés depuis l'arrêt, ainsi que les deux accès finaux jusqu'au GOAL, sans boost
ni recul pour prendre de l'élan. Les loopings sont testés depuis neuf approches,
avec freinage piloté à la réception. Le second cylindre franchit sa barre de
support depuis une approche au sol ; les contacts fugitifs réinitialisent le
compteur de chute, même s'ils se terminent avant la fin de l'image.
Havok reste une adaptation du solveur original.
Le survol est abaissé à 24 unités au-dessus du point visé, avec son
orientation retournée de 180° et une arrivée alignée sur le jeu.
La campagne conserve scores et temps de Tower vers Up, puis d’Up vers Neon.
Neon enchaîne sur Expert, puis retour à l’écran titre. La traversée complète et le confort des commandes
restent à tester par Michel. Son secret est
sauvegardé séparément ; Up Arena a désormais un premier raccord local.
Pour explorer sans limite de temps, utiliser **Timer: Frozen (T)**.
Musique locale : `python3 scripts/prepare-hamsterball-music.py --song level6`.

Les allocations vérifiées dans le code original sont les suivantes (secondes du
compteur, avant réserve de campagne) :

| Parcours     | Pipsqueak | Normal | Frenzied |
| ------------ | --------: | -----: | -------: |
| Beginner     |        70 |     65 |       60 |
| Cascade      |        60 |     55 |       50 |
| Intermediate |        55 |     50 |       45 |
| Dizzy        |        50 |     45 |       40 |
| Tower        |        45 |     40 |       35 |
| Up           |        40 |     35 |       30 |
| Neon         |        40 |     35 |       30 |
| Expert       |        40 |     35 |       30 |

Le temps restant est reporté de Cascade vers Intermediate, puis aux parcours
suivants. Une sélection directe au menu démarre sans réserve.
[Audit des durées et de la cadence native](docs/remaster/hamsterball-times-audit.md).
Les huit allocations et le report de temps font partie du build de test.

Le menu propose Pipsqueak, Normal et Frenzied, sauvegardés localement. Dans
Dizzy Race, le passage caché près du goudron mène à SECRETUNLOCK : après
« ARENA UNLOCKED! », **DIZZY ARENA · 2P** devient accessible depuis ce menu.
Le mode actuel est à deux joueurs, avec disque central tournant, gradins verts,
HUD d’arène et plateformes descendantes de réapparition. Le jeu à quatre
participants de l’original reste à ajouter.

La [version de test contributeur](https://micbuffa.github.io/MM-experiments/remaster/)
regroupe les six parcours de la campagne, Dizzy Arena et Tower Arena. Tower comprend ses
mécanismes, son secret sauvegardé, les corrections de collisions et la
reconstruction après mort. Le commit de la version servie est indiqué dans
[version.json](https://micbuffa.github.io/MM-experiments/remaster/version.json).
Pour lancer un parcours,
ouvrir le menu **ChaChaBall**, puis choisir **1P** ou **2P** à côté d'un parcours.
L'arène Dizzy se débloque par le passage secret de Dizzy Race. Tower Arena se débloque par celui de Tower Race. Elle dispose de quatre masses automatiques, de sa catapulte native et des plateformes descendantes de réapparition. Up Arena se débloque séparément par le secret d’Up Race. Neon Arena se débloque par le secret Neon. Expert Arena se débloque par le secret Expert. Les cinq arènes utilisent une caméra commune.
Neon reprend l’éclairage jaune et les cycles de mécanismes contrôlés dans le
programme local. Les décalques STARTSPOT/WARNING sont adaptés à la vidéo de
référence ; l’origine de leur différence de couleur entre cette vidéo et nos
matériaux locaux reste indéterminée.

Le build standard conserve les ressources Hamsterball en local. Pour construire
la variante de test avec ses niveaux, textures, sons et musiques préparées :

```bash
npm run build:remaster -- --with-chachaball
PLAYWRIGHT_CHANNEL=chrome npx playwright test --config=playwright.chachaball.config.ts
```

Cette commande produit `dist-remaster/` avec un dossier `chachaball/` statique.
Elle demande les ressources de l'installation `Hamsterball/` et les huit WAV
préparés ci-dessous. Elle échoue si un fichier requis manque. L'exécutable,
les archives d'installation et les sauvegardes ne sont pas inclus. Les données
originales restent attribuées à Raptisoft ; elles ne sont pas ajoutées à la branche
source. La variante de test est publiée sous `/remaster/` de `gh-pages`.

ChaCha et **Dédé** (joueur 2 brun, tee-shirt « Dédé ») font un petit saut bras
levés pendant le gros plan. Les drapeaux Hamsterball ont leurs propres proportions,
plus grandes que ceux de Marble Madness. Le pont et les drapeaux projettent des
ombres, et le brouillard de distance reprend la couleur de fond du parcours.
L'arrivée se valide dans la partie centrale de GOAL, qui devient verte ; le
message du secret reste visible quatre secondes, y compris lors d'une revisite.

Cascade occupe la deuxième place du menu ; les anciens identifiants locaux sont
conservés. Ses bumpers utilisent les décisions, le flash et le son analysés dans
le programme natif. La roue de Dizzy transporte la bille sans lui ajouter une
vitesse artificielle de collider ; BADBALL utilise le modèle original8Ball.MESH.

Les taches de goudron s'accumulent (jusqu'à 30), tournent avec la coque et
persistent après la sortie du goudron. Elles s'effacent après six passages en
partie basse de la bille ; à l'arrêt, leur durée n'est pas limitée. Les traces
au sol utilisent le modèle natif et durent environ 2,75 à 4,37 secondes.
Détails dans [l'analyse native](docs/remaster/hamsterball-native-mechanisms.md).

Les courses ChaChaBall à deux joueurs utilisent maintenant un écran divisé
verticalement : J1 à gauche, J2 à droite, avec suivi indépendant et sans mort
liée au scrolling de l'autre joueur. Le mode 1P reste plein écran ; les arènes
conservent leur caméra commune. Le futur éditeur décrit les deux modèles dans
[LEVEL_EDITOR.md](LEVEL_EDITOR.md).

Un seul parcours est chargé en géométrie et en physique à la fois. Les scènes,
textures GPU, corps Havok et données CPU d'un parcours sont libérés lors d'un
changement de jeu ou d'un retour au menu ; le cache réseau du navigateur peut
garder les fichiers compressés. Les ombres dynamiques se rafraîchissent à
demi-cadence, et ChaChaBall utilise une carte 2048² plutôt que 4096². Le soleil
reste fixe ; les bornes de projection couvrent tout le parcours, y compris
Tower et Up. La validation locale comprend 1032 tests unitaires, 152 tests
Chrome et 9 tests du paquet statique.

**Up Arena ·2P** reste un duel indépendant, débloqué par le secret Up. Son
ascenseur86unités, sa musique et sa caméra commune sont raccordés en local.
**Neon Race est la septième course**, après Up Race, et reste sélectionnable en
1P/2P. Quatre plateformes déclenchées, cinq planchers et treize électrodes
clignotants, lumières par joueur, sons et musique originaux sont raccordés.
Les scores et le temps sont conservés depuis Up ; Neon enchaîne sur Expert, qui revient à l’accueil.
Traversée et confort restent à tester
par Michel. [Audit du portage](docs/remaster/hamsterball-up-arena-neon-audit.md).
Musique Neon seule : `python3 scripts/prepare-hamsterball-music.py --song level7`.
Inventaire local : `node scripts/audit-hamsterball-next.mjs`.

**Expert Race est la huitième course** : terrain `Level5`, marteau poursuivant,
six ventilateurs escamotables, deux scies, quatre demi-ponts, cinq juges et
cloche (+5 secondes transférées progressivement). Le grand saut final conserve
l’élan de la descente et possède un test Chrome à30/60/120Hz, sans boost.
**Neon Arena ·2P** utilise son anneau clignotant/rebondissant et une lumière
jaune commune ; son déblocage reste indépendant des autres arènes.
**Expert Arena ·2P** reprend les quatre ventilateurs de la course, pilotés par
un cycle natif de sélection, arrêt et délai aléatoire. Le menu des courses
défile sur petit écran pour conserver tous ses boutons accessibles.
[Audit de l’arène et du vent](docs/remaster/hamsterball-expert-arena-audit.md).
Odd Race est en cours de portage : gravité individuelle NORMAL/X/Z et supports
physiques vérifiés en1P/2P ; les mécanismes et l'intégration du parcours restent
à raccorder. Le niveau n'est pas encore proposé au menu.
[Suivi du portage Odd](docs/remaster/hamsterball-odd-initial-audit.md).
Musique Expert : `python3 scripts/prepare-hamsterball-music.py --song level8`.
[Audit Neon Arena et Expert](docs/remaster/hamsterball-neon-arena-expert-audit.md).

Ces parcours proposent uniquement la caméra **ChaChaBall**. Le survol va de
l'arrivée au départ, puis présente le garçon et son tee-shirt avant le départ.
**Space** permet de le sauter. Les surfaces de chute interdites locales provoquent
maintenant la casse et le retour au point sûr, au lieu d'attendre uniquement le
plancher global du niveau. Le délai/les fragments restent une adaptation visuelle.

Les huit parcours (Beginner, Cascade, Intermediate, Dizzy, Tower, Up, Neon et Expert Race) utilisent les modèles et textures de l’installation
`Hamsterball/`, ainsi que ses effets `.ogg`. Pour préparer leurs vraies musiques
à partir du `Music.mo3` local : installer libopenmpt (`brew install libopenmpt`),
puis lancer `python3 scripts/prepare-hamsterball-music.py`. Les WAV générés restent locaux dans le build standard ; la variante explicite
`--with-chachaball` les inclut pour les essais du contributeur.

Les tapettes du niveau 2 utilisent le modèle original et son envol tournoyant ;
les décisions de poursuite de la boule ennemie sont extraites du code x86 et
adaptées aux corps Havok. Méthode, adresses, preuves et limites :
[analyse des mécanismes Hamsterball](docs/remaster/hamsterball-native-mechanisms.md)
et [audit du niveau 3](docs/remaster/hamsterball-level3-audit.md), avec leurs limites explicites.

---

## Controls (`remaster.html`)

- **Attract Mode**: click/tap 3D `1 PLAYER` / `2 PLAYERS` buttons (or press **`Space` / `Enter`** for 1P, **`2`** for 2P) · **`←` / `→`** (or **swipe left/right** on mobile) switch between the 4 3D attract modes and cycle Courses `1 → 6 → 1`
- **Mobile & Tablet (iPhone, Android, iPad)**: drag anywhere on the screen as a full-screen touch trackball, hold either the **left or right `BOOST` button** (or place a **2nd finger** anywhere on the playfield) for turbo boost, tap to skip flyover/post-goal, and use the compact **`⚙ Controls`** drawer for settings
- **Click canvas** (desktop): unlock WebAssembly audio & capture trackpad / mouse (Pointer Lock)
- **Player 1**: Trackpad / Mouse, **Arrows / WASD**, or **Gamepad 1** (left stick / D-pad)
- **Player 2** (2P mode): **IJKL** or **Gamepad 2**
- **`Space`** (or Gamepad A/B): skip opening flyover / **boost** for ramp jumps / skip post-goal countdown
- **`C`**: cycle 3D camera (`Arcade` → `Follow` → `Overhead` → `Chase` → `Chase High`) · **`+` / `-`**: adjust zoom / FOV
- **`T`**: toggle **Regular Timer / Infinite Time (`∞`)** · **`S`**: toggle CRT **Scanlines** (ON by default) · **`Q`**: quit to 3D Title/Attract Mode · **`R`**: restart level · **`M`**: mute/unmute audio · **`Shift+V`**: preview 3D Victory scene · **`Esc`**: release pointer lock
- **Toolbar**: **Level selector (`1 · Practice` → `6 · Ultimate`)**, **Ball Sensitivity** slider (`0.25×`–`2.00×`), **Music** & **SFX** mix sliders, **1P / 2P** toggle, **Load `.VGM`/`.VGZ`** music loader

---

## Commands

| Command                                              | Description                                                                                                  |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `npm run dev`                                        | Start Vite dev server (`http://127.0.0.1:5173/remaster.html`)                                                |
| `npm run build`                                      | Typecheck (`tsc --noEmit`) and build all entry points into `dist/`                                           |
| `npm run build:audio-wasm`                           | Compile `native/audio/opm_pokey.cpp` → `public/assets/audio/opm-pokey.wasm` via `emcc`                       |
| `npm test`                                           | Run Vitest unit test suite                                                                                   |
| `npm run test:coverage`                              | Run unit tests with V8 coverage (≥ 90% on `src/game/**`, `src/remaster/engine/**`, `src/remaster/levels/**`) |
| `npm run lint`                                       | Run ESLint (`--max-warnings 0`)                                                                              |
| `npm run typecheck`                                  | Strict TypeScript check (`exactOptionalPropertyTypes: true`)                                                 |
| `npm run check`                                      | Full verification chain (`format:check`, `lint`, `typecheck`, `test:coverage`, `build`)                      |
| `npx playwright test tests/browser/remaster.spec.ts` | Run Remaster Chromium WebGL + Havok browser test                                                             |

---

## Guide for Contributors & AI Assistants

- [REMASTER_OWN_ENGINE_SPEC.md](REMASTER_OWN_ENGINE_SPEC.md): master spec & task tracker for the `Remaster` branch.
- [PETER_MUSIC_SFX_INFO.md](PETER_MUSIC_SFX_INFO.md): music & sound design architecture guide.
- [AGENTS.md](AGENTS.md), [ARCHITECTURE.md](ARCHITECTURE.md), [BABYLONJS_BEST_PRACTICES.md](BABYLONJS_BEST_PRACTICES.md): engineering, testing, and BabylonJS guidelines.

---

## Credits

- **3D Engine, BabylonJS Renderer & Havok Remaster**: **Michel Buffa**
- **WebAssembly Music & Sound Design**: **Peter Salomonsen**
- **Inspiration**: _Marble Madness_ (Atari Games, 1984 — Mark Cerny, Bob Flanagan, Brad Fuller, Hal Canon, Sam Comstock), the 1986 Amiga port (Larry Reed, Will Harvey & Electronic Arts) & _Hamsterball_ (Raptisoft, 2004)
- **Temporary prototype meshes**: a few actor/mechanism models on the legacy paths originate from [_Rolling Madness 3D_](https://www.lucaelia.com/games.php) (2005) by **Luca Elia** (non-commercial research use, scheduled for replacement by 100% original procedural/glTF models in Phase 4).

Préparation du prochain parcours : `python3 scripts/prepare-hamsterball-music.py --song level6` extrait uniquement la musique locale d'**Up Race**. Ce parcours
reste en cours de portage et ne figure pas encore dans la campagne.

Le cycle des ascenseurs d'Up Race est maintenant porté et testé contre les
instructions x86 originales :185updates de11ms pour150unités source,
223updates pour225unités. Le transport des passagers, le rendu et les collisions des trois ascenseurs
sont raccordés et testés à30/60/120Hz sur le terrain original. La cible rouge
«5» est raccordée : bouton abaissé une seule fois, son original et cinq secondes
créditées progressivement au premier joueur, avec délai natif et protection
contre un timeout pendant le transfert. Les deux cylindres portent leurs cycles,
sons et lancements ; les deux aspirateurs transportent la bille jusqu'à leur
sortie, avec tremblement, disparition et taille de collision temporaire. Ces
mécanismes sont vérifiés sur les modèles natifs à30/60/120Hz. Les réglages
d'inertie, LIMIT locaux, secret et traversée complète restent à terminer :
Up Race n'est pas encore proposé dans le menu.

Vérification locale des ascenseurs, avec l'installation Hamsterball présente :
`PLAYWRIGHT_CHANNEL=chrome npx playwright test tests/browser/hamsterball.spec.ts --grep "Up Race native lifters"`.
La campagne et la version publique restent à cinq courses à ce stade.

Les cinq pages du projet partagent une favicon originale inspirée de Marble
Madness : billes bleue/rouge sur un damier isométrique. Sources dans
`public/favicon.svg`, avec secours `public/favicon.ico`.
