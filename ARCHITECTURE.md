# Marble Madness Web — Architecture

## ChaChaBall : caméra et chutes locales — 30 novembre 2026

`hamsterballCamera` calcule un chemin pur et une pose réutilisable. Il oriente le
CameraLocus de l'arrivée vers le départ, coupe le dépassement du départ, puis
utilise les safespots pour les altitudes de visée. Introduction de dix secondes :
survol six secondes, rapprochement, pause sur le garçon, retour au cadrage de jeu.
La simulation garde commandes et chronomètre suspendus ; Space saute l'introduction.
La scène possède les vecteurs et applique la pose ; aucune nouvelle boucle ou animation.

`createChomperCameraHold`, dans ce même module pur, conserve le point de cadrage
lorsque les pieds du joueur suivi franchissent vers le bas le rectangle E:BITE,
avec un marqueur CHOMPER présent. Test du segment entre deux positions pour
couvrir les chutes rapides ; marge verticale0,05 pour les erreurs de repos Havok.
Le point reste au bord de la bouche même si la bille dérive ensuite en contrebas.
Le suivi reprend au respawn, à GOAL, au changement de joueur ou si la bille
remonte au-dessus du seuil ; l'introduction remet aussi le tracker à zéro.
`createHamsterballScene` possède ce tracker et un vecteur de focus réutilisable,
puis amortit la caméra comme avant et ramène le look-ahead à zéro pendant le
maintien. Pas de timer, observer ou ressource GPU supplémentaire. Les états de
chute, leur durée et la physique ne dépendent pas de ce cadrage. C'est une
adaptation de présentation demandée par Michel, pas une caméra native mesurée.
Le menu/les raccourcis conservent uniquement ChaChaBall pour ces parcours et
restaurent les choix Marble Madness au retour. Le tee-shirt corrige son UV miroir.

`hamsterballFall` teste le segment parcouru par le centre physique contre les
triangles d'événement LIMIT/BREAK. La simulation possède l'état shattered et
son retour au dernier point sûr, la scène possède le matériau de verre et les
fragments réutilisés (nettoyés avec la scène), le contrôleur audio possède BallBreak.
Le solveur reste Havok ; le détail des sous-états natifs et des écarts est dans
`docs/remaster/hamsterball-native-mechanisms.md`.

## ChaChaBall : reconstruction après mort — 1er décembre 2026

`hamsterballRespawn` porte le calcul pur du facteur natif de réapparition :
+0,01float32 par update11ms, saturation à1 à la101eupdate, soit1,111s.
La simulation possède ce facteur par joueur, le remet à zéro au respawn puis
le publie dans `hamsterballRespawnScale`. Les commandes restent suspendues
pendant la croissance ; reset et réapparitions d'arène gardent leurs chemins
propres. La durée de chute et le délai avant retour au point sûr sont inchangés.
`createChaChaBall` applique le facteur à sa racine au lieu de masquer tout le
respawn. La scène fournit aussi au reconstructeur de fragments existant un
compteur45→0 dérivé de cette progression, et non le temps global du niveau.
Leur ownership/dispose reste celui de la scène, sans nouvelle ressource GPU.

## ChaChaBall : mécanismes et audio natifs — 30 novembre 2026

`hamsterballMechanics` contient les poses de tapettes en comptes natifs de 11 ms,
la distance entière approchée, la sélection de cible et le retour/patrouille
BADBALL. La simulation conserve un pas de 1/60 s, injecte son aléatoire et publie
les événements de contact des groupes DROPIN/PIPEBONK/POPOUT. Les contacts des
tapettes utilisent les triangles collidables du modèle local et la rotation Y
des marqueurs, conservée par `parseMeshWorld`.

`createHamsterballPhysics` possède les corps Havok des boules ennemies et les
nettoie avec la scène. Le rendu possède les modèles de tapettes, matériaux
partagés et transformations ; aucune boucle ou observer supplémentaire.
Les corps ennemis utilisent désormais collisions et gravité ; la dynamique
Havok reste une adaptation, pas une émulation complète du solveur original.

`createHamsterballMusic` possède une unique source WebAudio et invalide les
chargements obsolètes par génération. Les WAV locaux viennent du MO3 original
via `scripts/prepare-hamsterball-music.py` (libopenmpt), avec intro et points de
boucle conservés. Le contrôleur audio possède le bus et détruit le lecteur.
Vite sert ces données uniquement sur le loopback en développement ; les assets
racine restent interdits en accès direct et exclus du build. Les preuves de
rétro-ingénierie sont détaillées dans `docs/remaster/hamsterball-native-mechanisms.md`.

## Shared Native Palette for the First Four Races

`emulation/terrainPalette` (formerly `level4Palette`) checks the memory map
of the pinned core and reads 64 words of terrain RAM and 16 words from the wave sprite bank. `practicePose`
exposes them across all four levels; the adapter reuses the unchanged
array and the renderer only updates uniforms when a change occurs.
`TerrainPalettePaint` owns the colors and their material binding,
with no observer, extra texture, or GPU readback. Materials and
plugins are disposed with the scene.

`ArcadeTerrainPaint` selects the native tints for levels 1 through 3:
floors lit by their normals and the sun, walls by orientation,
level 3 tower patterns, second green bank, and cyan ice atlas.
Existing grain and patterns are preserved; the shader avoids the
over-brightening added by the old vertex colors. Ice has
lighting already baked into the atlas and no longer adds a white highlight.
Indices 0–63 of the readout correspond to the playfield; 64–79 correspond
to motion object colors 80–95. Reading remains bounded to these two
graphics RAM regions. `IntermediatePipePaint` selects the purples from
bank 3; the waves use flat playfield green 63 and the
crest tints from the sprite bank. Wave normals point
upward, their amplitude matches the arcade profile, and their surfaces
do not receive shadows. Unchanged values do not rewrite buffers.
The two niches in level 2 are seven tiles wide and three tiles deep.
The two ledges remain entirely behind the facade plane.
`refineIntermediatePipe` subdivides the closed Y surface while preserving the
lips and material boundaries, then `fitIntermediatePipeHoods` applies
a continuous deformation without splitting or flattening distinct skins.
The extracted file and the separate J are preserved. Normals are recomputed
on coincident vertices to smooth interior, exterior, and joints.
Copies and buffers remain owned by the scene meshes; no
per-frame updates or extra GPU readbacks. The local audit
`node scripts/audit-intermediate-pipe.mjs` checks the Y edges and triangles
and scans for non-coplanar intersections between non-adjacent faces.
`practiceDisplayTerrain` also fixes the three SW corners of the paving in front
of the central tower that inherit its collision profile; the visible terrain
remains flat there, without altering the core's collision data.
The level 4 vacuums are procedural: a 90-degree bent ribbon,
parented to the mount, connects the stem to the head. Only the head receives
native wobble; the connector recesses into its back to avoid a gap.
The level 1 wall material explicitly includes the texture alpha
in BabylonJS's final alpha test, including with vertex colors.

`Level4PalettePaint` shares the uniform binding while keeping the
level 4-specific swatches and wall mask.

## Level 3 Corridor Floor Reconstruction

In the initial maze, `level3DisplayTerrain` fixes SW samples
taken on the plateau at 16384 when the other three corners belong
to the lower corridor and define a consistent plane. The local fix
precedes `terrainMesh` and `terrainCliffs` generation: it eliminates
false ramps and enables vertical walls joined to the true floor.
It modifies neither the simulation nor the source data and preserves
gradual slopes and separately defined ramps.

## Level 3 Pipe and Procedural Vacuums

`widenLevel3Pipe` prepares a copy of the imported duct's positions/normals,
with diameter increased only on the vertical section and transitions at the
ends. `createLevel3Pipe` shares this copy between outer shell and interior.
`level3DisplayTerrain` places the three paving rows on Z=76..78 and
the opening on Z=79..82. `createLevel3Pipe` translates shell and liner by one
tile along +Z; their Z=83 edge meets the existing platform. The edge of the
large platform thus spans seven tiles before this block.

`createLevel4Vacuums` owns the six procedural mechanisms and their shared
materials, disposed with the scene. `readLevel4VacuumMouthFrames` forwards the
two active native frames via `PracticePose.vacuumMouthFrames` and
`setLevel4VacuumExtensions`. The setter deforms the head and its fragment target,
without moving the duct and without an extra observer or clock. Retraction
and reset restore the neutral pose. `public/assets/README.md` lists the
Rolling Madness models actually selected versus those only available.

## Local Catapult Axle Adjustment

`fitCatapultAxle` prepares a copy of the imported poses for
`createRollingCatapult`. The axle end vertices are identified
on the rest pose and adjusted across all poses. The source model,
cup, arm, and arcade synchronization remain unchanged.
The copies are owned by the scene renderer, with no new GPU resource.

## Level 4 Mechanism and Wall Refinements

`level4Hammers` reads the last-emitted frame pointer (+0x42), distinct from the
next-interpretation pointer (+0x3e). Its sprite ordinal table
preserves native repeats for both hammer representations.
`level4CliffColors` encodes per-face entirely yellow low walls;
`Level4CliffPaint` preserves the high-wall frieze and the lighting treatment
of the inner faces of both arch pairs. The latter receive and cast
shadows from the existing sun. `createCatapultMasonry` owns an extra
untextured gray material, shared by all six tops and disposed with
the scene. No observer or new shadow map is added.

## Level 4 Arcade Palette

`emulation/terrainPalette` reads 64 terrain palette words and 16 wave palette words from RAM
B00400 of the pinned core, after checking tables and memory bounds.
`practicePose` publishes them; the adapter keeps the last array and
reuses its identity if unchanged. `createLivePracticeView` forwards
changes to `level4PalettePaint`. Wall and track uniforms are
updated without new resources or GPU readbacks. The study fallback is
measured in the same checkpoint. The full PNG's palette is different:
that file remains an architectural reference, not the colorimetric truth.

`Level4CliffPaint` retains height-based paint zones, gray joints,
and light/shadow blending via `key`. The tall outer wall X=90, Z=72..90
additionally has a shadow boundary derived from the original tiles,
baked in wall coordinates, because no geometric obstacle occludes
the sun on that facade. This local mask combines with 3D shadows,
with no new light and without touching the arch piers.
`Level4GoldPaint` also shifts track tint by orientation
(brown, beige, pink), then applies existing grain and shadow.
Materials remain owned by the scene. No simulation depends
on the palette or shaders.

## Level 4 Lighting and Local Joints

`level4LandingNormals` prepares per-tile normals for the landing, without changing
geometry in other zones. `level4DisplayTerrain` gives the slope joint
a shared edge with the flat section.

The cliff material lights both visible faces. The first sector
does not receive a yellow frieze. A localized palette fix keeps the
left facade uniform, without false self-shadowing at the ramp joint.
The deep crossing walls receive the full `key` sun
map, with the tall cliffs and ramps as casters.
There is no longer a dedicated light or shadow map for the crossing. Scene
resources and arcade timing remain unchanged.

## Level 4 Joints and Contours

`createLevel4ArchBridge` builds three-tile sinusoidal profiles,
sampled separately for both pairs. Depths below the bank are
9/15 arcade units (crown/ends) for the first pair and 10/16 for
the second; horizontal banks are painted gray.
It builds the horizontal tops of the second passage
at 16272. `level4DisplayTerrain` joins the two central tiles at 16260,
the two side slopes, and the adjacent large inclined plane. The passage
paint uses a constant local red/yellow boundary.
`openLevel4Bridge` keeps the end walls of banks X=87/90, which
receive the curved shadow of the piers. `splitLevel4LandingWalls` distributes
faces between cliffs and landing while preserving the four vertices of each quad
for painting. Both meshes cast and receive the global map.
`createLevel4RampEndJoints` owns the mesh and mortar material of the
suspended end cubes. They are disposed with the scene; no new
observer or asset load is added.

## Level 4 Presentation — November 21, 2026

The gold ramps have fascias and undersides without solid support.
Both undersides share the crossing without overlap. The X-oriented
bridge reverses its indices to keep normals pointing outward;
the neighboring landing retains both bevels. Level 4 uses PCF filtering
on its shadow map to soften artifacts on tall walls.

`level4Hammers` converts integer RAM coordinates into tiles (division by
eight). `createRollingHammers` has no live animation clock:
native frames drive the imported poses, and a reset hides
them. The procedural fallback follows the same flow in game mode. Study
page previews remain separate from this native behavior.

## Level 4 Cliffs and Bridge Presentation

`createLevel4ArchBridge` removes the survey faces beneath both
long sides of the bridge and builds both arches. `level4CliffPaint`
provides per-fragment cliff coloring by height.
Cylinder caps belong to the scene. The imported catapult
has a light restricted to its meshes and a local shadow
map owned by the scene.

## Catapult Masonry Support

`createCatapultMasonry` builds the U-shaped coping and its deep
walls using the scene's track and cliff materials.
Joints are aligned in world space. The scene owns the
meshes and the shadow generator reuses them.

## Imported Catapult

`createRollingCatapult` reuses `createRollingActor` for the two
catapult meshes from the local library. It replaces the scene's
pose driver and hides procedural moving parts. The
library is passed to the live scene and loaded locally in
the study page. The scene owns geometries, materials, and textures.

## Level 4 Cylinders

`emulation/level4Pistons` reads only raised slots from the native
level 4 table. `practicePose` forwards their position and animation
step. The live scene owns 36 reusable meshes and applies
each pose to the visible slots. The core remains responsible for counters,
zones, and bounces.

## Level 4 Native Effects

`practicePose` forwards per-player suction progress and the
shot pointer converted to a pose number. The live view hides the marble
during fragmentation and drives the catapult without a render clock.
Fragments are allocated at scene creation. The core retains
triggering, impulse, and reconstruction.

## Level 4 Vacuums

The `emulation/level4Vacuums` reader reads object frame pointers from the
pinned core. `practicePose` forwards level 4 deployment ratios and
`createLivePracticeView` applies them to the scene's six procedural mechanisms.
The meshes belong to the scene. Their height depends on the
native pose in-game. The study scene displays them deployed. Restoring
a checkpoint confirms the requested level before handing control back to
the UI.

`createMarbleMaterial` owns per-player paints (six rings of 8 yellow dots
projected without spherical distortion), shared between the normal marble and
its morphs. `practicePose` reads native break/broom pointers (`0x72`, `0x7a`,
`0x7f`), the 7 native steps of the Intermediate Race bridge (`0x772`/`0x774`),
native magic/reward events, and maintains the 3D view during `mode === 4`
(Out of Time / Game Over) with alpha-RAM banner reading in `practiceHud`.
`createIntermediateBridge` exposes live driving (`setIntermediateBridgeStep`)
separate from the study loop, and `createTerrainStudy` installs a dedicated
static directional light (`intermediate-pipe-wall-light`, `REFRESHRATE_RENDER_ONCE`)
to cast pipe shadows onto `terrain-cliffs`.

`createCameraOcclusion` installs a material plugin on walls/towers/rims.
Fragments near the camera–marble segment are made visually passable
via threshold dithering, excluding the floor at the marble's foot (`mmAboveFoot`/`mmClearFoot`).
`chase` framing is restricted to 1-player mode (`resolvePracticeCamera` /
`practiceCameraControls`). The opening sweep (`createLivePracticeCamera`)
traverses the level linearly from finish to start without backtracking.
`practiceChannelTerrain` clips outer corners along the `±21` diagonal bounds
of the full survey, and `createPracticeGoal` frames the 4 lines of the
Practice Race chute while keeping the compact format for Intermediate Race.

Worms are articulated meshes owned by the scene (`createWorm.ts`).
Calculation of contacts, curvature, and eating phases is pure and testable
without GPU (`game/modern/wormPose.ts`), driven by native scripts read in
`intermediateActors.ts`. `readModernPhase` distinguishes level introductions
from arcade screens: `createVideoView` keeps 3D only in the former,
and restores original video for results/game over. `playControls` owns
canvas-click recapture, using the same control path as the
Capture button and the same cleanup.

Sweep handoff belongs to `rendering/createLivePracticeCamera.ts`.
It uses native Practice progression, or 180 frames of the core counter
for a new scene/F2 resume, and also interpolates projection toward
the gameplay camera. `createVideoView` prepares the preferred terrain before a valid
pose and preserves its presentation across native phases. The
`practicePose` reader accepts level 2's native introduction after player
initialization. These modules do not advance the core. F2 keeps its playable
checkpoint; the sweep does not stop the timer and C interrupts it.

The Prototype 03 section describes the current additions. Earlier sections
preserve the choices and evidence from prior increments.

Prototype of the original arcade game in the browser, in TypeScript/Vite,
with **EmulatorJS 4.2.3 + MAME 2003-Plus** and its video on a BabylonJS plane.
A single session provides direct, comparison, and 3D views. Credit, Start,
relative trackpad, pause/resume, volume, and diagnostics are available.

Michel played with the trackpad and confirmed the flicker fix in the BabylonJS
view. The latest tested gain is **1.70×**; braking at the end of level 3
remains an open item. Boost impulses and jumping onto the side platforms
of level 1 are not validated. The 10-minute endurance run and full audio listening
remain to be confirmed. The [release summary](docs/RELEASE.md) separates acquired
validations from limits; detailed evidence remains in
[docs/VALIDATION.md](docs/VALIDATION.md).

## Setup and Startup

Node.js **24 or higher**, npm. On the reference Mac, use Chrome with WebGL2.

```sh
npm ci
npm run setup:emulator
npm run dev
```

Setup downloads only pinned emulation files, verifies
their SHA-256 hashes, and copies their notices into `public/vendor/`. It downloads
no ROMs. Existing valid files are reused. The application
then uses local assets, with no CDN at game launch.

Vite provides the HTTP server: open `http://127.0.0.1:5173/` in Chrome.
For subsequent launches, `npm run dev` is sufficient from the project folder.
Keep this terminal open; Ctrl+C stops the server. Do not open `index.html`
directly with `file://`.

To preload test archives, place `marble.zip` and, if needed,
`atarisy1.zip` in the `roms/` folder at the project root, then reload the
page. It displays the preloaded archives; no file picker is needed.
This mechanism is reserved for `npm run dev`, on this machine: `roms/` is ignored
by Git and absent from the build. `npm run preview` retains manual selection.

## First Trial on Michel's Mac

1. If archives are not already preloaded from `roms/`, choose **marble.zip** in the **Jeu** field. If the BIOS is separate, also choose
   **atarisy1.zip** in the **BIOS facultatif** field. The 30 dumps of the
   parent `marble` set are searched at the root of both ZIPs; clone files
   present in subfolders are ignored.
2. Click **Vérifier et préparer**: sizes and SHA-1 hashes of the uncompressed
   data are verified locally. Filenames alone are not sufficient.
3. Click **Démarrer l'émulation**, then wait for the game screen after MAME's
   startup messages (a few seconds). The disclaimer screen
   is skipped via the core option; no trackpad movement is needed.
4. Click **Crédit**, then **Start joueur 1**. After the race countdown,
   click **Capturer le trackpad**. Move one finger, without holding
   a click. The pointer becomes invisible and gestures control the marble.
5. **Esc**, focus loss, or hidden tab: pause, audio suspended, and inputs
   cleared. **Reprendre / activer le son** explicitly resumes emulation and
   audio; **Capturer le trackpad** also resumes and recaptures on your click.
   Returning to the tab never resumes automatically.
6. If needed, adjust **Sensibilité X/Y** after Esc, then recapture.
   Shared gain 0.25–4×, default 1×: experimental setting, not a fidelity value.
   The reset button restores 1×. Adjustable volume, 0% to mute.
   Only gain and volume are stored locally.
7. **Nouvelle session** reloads the page completely and reloads archives from `roms/`
   in development (otherwise, select them again);
   a confirmation appears if emulation has already started.

System dumps `136032.205`, `136032.206`, and `136032.107` may be in
the game or separate BIOS archive. Atari names `136032.205.l13`, `136032.206.l12`,
`136032.107.b2`, and the equivalent `136032.104.f5` are recognized only if their
sizes and SHA-1 hashes match. The application assembles only the 30 validated
files under MAME names in an in-memory ZIP; originals remain untouched.
The exact list of names, sizes, CRCs, and SHA-1s is in
[src/emulation/marble-roms.json](src/emulation/marble-roms.json), and names are
viewable in the UI. Harness limit: 16 MiB per archive.

No upload or persistent storage of ROMs, BIOSes, or save states. Archives are read and assembled solely in memory. Native frontend preferences are disabled; only our
gain and volume settings are stored under keys `marble.gain` and `marble.volume`.
Do not place archives in `public/`: use `roms/` for local testing
or the file pickers. The server receives no uploads.
An archive error allows a retry; a runtime error requires a
new session. If assets are missing, re-run `npm run setup:emulator`.

For the first trial, check especially small gestures, diagonals, and
finger repositioning. No smoothing, extra acceleration, inertia, or
45° rotation is added. Physics remain those of the arcade program. Scroll
wheel and touch events do not control the marble. Standard browser
behavior is used; unadjusted movement mode is not enabled.

Regarding trackpad tuning, Michel finds **1.80× quite comfortable**, with
difficulty on strong accelerations: he notes that fast gestures
seem to plateau. This remains under investigation.
Diagnostics display command peaks `peakRaw` (before gain), `peakSent`
(after gain), and `peakPending` (before native consumption), as well as `saturated`
(hook clipping count). Compare a few gentle then fast gestures at the
same gain. Peaks remain available after Esc; they do not measure
marble speed and do not by themselves prove a limit in the arcade program.

To record a usable trial:

1. Keep the usual gain (currently 1.70×).
2. Click **Capturer**, perform an acceleration, then **Esc**.
3. Click **Copier les diagnostics** and paste the text into the discussion.

The clamp trial at 416 was **removed**: Michel observed no
improvement in jumping. Commands remain linear at the chosen gain, with no
extra limiter or added inertia. Impulses/jumps are not
yet validated as faithful to the original game.

An [impulse response benchmark](docs/INPUT_RESPONSE.md) now measures
the marble on screen after identical starts. It is run manually,
with local archives and the dev server already running:

```sh
npm run measure:impulses -- --quick
# Full suite (about 4 minutes):
npm run measure:impulses
```

To compare the same total across multiple durations: `npm run measure:profiles`
(about 4 minutes), or `npm run measure:profiles -- --quick` (about 2 minutes).
The [gestures and profiles protocol](docs/MOTION_PROFILES.md) describes the results
and the next human recording: **Capturer → one acceleration → Esc → Copier les diagnostics**.
Each new capture automatically starts measurement and resets its counters
to zero. "Nouvel essai" remains an optional reset shortcut. No need to time or label the gesture:
the recorder automatically keeps the motion with the highest command peak,
even if a small movement preceded it. The `motionTimeline` block is local,
bounded, included in the copy, and preserved after Esc.

The [recorded gesture calibration benchmark](docs/CALIBRATION.md) compares gains
without altering player preferences:

```sh
npm run measure:calibration
npm run measure:calibration -- --phase-check
npm run measure:calibration -- --refine
```

It replays the full profile then an isolated stroke, checks polls and real
ports, and verifies a one-iteration offset before selecting a candidate.
Gains are diagnostic setpoints; no setting is changed at launch.

To also observe the [actual trackball port reads](docs/TRACKBALL_PORTS.md):

```sh
npm run measure:ports -- --quick
```

The [comparison with native MAME 0.271](docs/REFERENCE_COMPARISON.md) is run
separately, with an already-installed executable and the same local archives:

```sh
MAME_BINARY=/Applications/mame0271-arm64/mame npm run measure:reference
```

It requires no HTTP server and does not alter the web page's core.
Measurements agree after phase alignment; jumping remains unresolved.

The tracer verifies the binary and its read map, preserves real handler
arguments and return values, then restores it. The report goes to
`test-results/trackball-ports.json`; this tool runs neither in normal gameplay
nor in CI. Jumping is still not declared fixed.

Numeric reports go to `test-results/impulse-response.json` (ignored
by Git). No game snapshot or image is kept there. The benchmark injects
native diagnostic deltas without using the trackpad or gain: this is not
a player-accessible game control. It does not validate a successful jump.

The `nativeSampling` block keeps the last native poll sampled after
each emulator iteration: signed extrema `minX/maxX/minY/maxY`, last
non-zero movements, and reversals `reversalsX/Y`. Zeros do not artificially
create a reversal. A pause breaks the sign sequence without clearing
statistics. These are neither exhaustive poll counters nor marble braking
measurements; multiple polls within one iteration may escape
observation and a value may remain identical across two samples.

Michel reports difficulty braking on the steep slope exiting the
waves, at the end of level 3. For the next test, keep the same gain and compare
a run of medium gestures then a run of fast opposite gestures, resetting
measurements between the two and copying each result after Esc.
Note the braking feel and gain; do not change the original physics.

Resetting only clears statistics, without changing control,
fractions, or the game. Copying is local, with no upload; if
blocked by the browser, select the diagnostics text manually.

If sound is missing, check volume then click **Reprendre / activer le son**
after the core launches. Diagnostics report `audioState` and `audioRms`:
a zero level at a given instant may correspond to normal silence. A signal
measurement does not replace listening. The frontend `start` signal alone does not prove
the arcade program has launched.

After startup, the **Affichage de la même session** selector offers:

- **Vue directe**: EmulatorJS display, without BabylonJS copies.
- **Comparer les deux vues**: direct video and 3D plane side by side.
- **Plan BabylonJS seul**: source hidden, same emulator and same controls.

The camera is fixed and intercepts no input. Copying only replaces the image
when an actual core draw has occurred; iterations without an image
keep the last texture. Bilinear filtering limits edge
flicker during scrolling when video is displayed at a fractional size. Credit, Start, capture, gain,
volume, and Esc work in all three modes. No ROM reload
nor second audio chain when switching views. Switching views
does not resume a paused game. On GPU failure, direct view remains
accessible. After Esc, switch views then recapture to resume.

`videoGeometry` reports native dimensions and aspect announced by the core;
`videoView` reports copied canvas dimensions, copy count, and average/max CPU cost
of copy+render submission. These are neither full GPU times,
nor proof of normal emulation speed. The canvas includes any
black bars from the frontend; its resolution may differ from the native framebuffer.

The [standalone technical scene](http://127.0.0.1:5173/scene.html) remains an
older static demo. The main page selector gives access to real
video. Braking comfort, endurance, and 120 Hz displays remain
to be validated on Michel's hardware.

## Checks

```sh
npm run check
npm run test:browser
npm run test:preview
```

For browser tests, install Chromium once:

```sh
npx playwright install chromium
```

On a Mac with Chrome already installed, you can use:

```sh
PLAYWRIGHT_CHANNEL=chrome npm run test:browser
```

Tests use **synthetic data only, without ROMs**. The runtime test
bypasses the validator solely in the test context, to verify
loading of the real core, recognition of `marble`, and the expected failure due to
missing dumps. UI control tests use a ROM-less test adapter;
trials with user archives remain ad-hoc and documented. It does not validate a playable game. Results and limits:
[docs/VALIDATION.md](docs/VALIDATION.md).

| Command                             | Usage                                      |
| ----------------------------------- | ------------------------------------------ |
| `npm run setup:emulator`            | Install/verify local frontend and core     |
| `npm test`                          | Unit tests and NullEngine integration      |
| `npm run test:watch`                | Watch mode tests                           |
| `npm run test:coverage`             | Coverage of rules and archive checks       |
| `npm run test:preview`              | Build then HTTP tests of production output |
| `npm run test:browser`              | ROM-less browser checks                    |
| `npm run typecheck`                 | Strict TypeScript, including browser tests |
| `npm run lint`                      | ESLint with zero warnings                  |
| `npm run format`                    | Format with Prettier                       |
| `npm run check`                     | Format, lint, typecheck, coverage, build   |
| `npm run build` / `npm run preview` | Production build / preview                 |

CI installs the verified assets and runs checks and Chromium tests.
`test:preview` uses a dedicated server on `127.0.0.1:4173`, then stops it.
It verifies the compiled page, synthetic archive validation, runtime
hashes and notices, and the absence of ROMs and dev preload routes.
For installed Chrome: `PLAYWRIGHT_CHANNEL=chrome npm run test:preview`.

To test the build manually:

```sh
npm run build
npm run preview -- --host 127.0.0.1 --port 4173 --strictPort
```

Open `http://127.0.0.1:4173/`, then select the ZIPs with the local fields.
This test remains local and publishes nothing. In development, keep `npm run dev`
for `roms/` preloading. After modifying the emulation hook,
perform a full page reload to replace the glue already loaded in memory.

Downloaded third-party files are ignored by format/lint tools;
they are verified by hash, without rewriting their sources.

## Agents and Documentation

- [AGENTS.md](AGENTS.md): shared guidelines, mandatory tests for any major feature.
- [BABYLONJS_BEST_PRACTICES.md](BABYLONJS_BEST_PRACTICES.md): mandatory reading for every task.
- [ARCHITECTURE.md](ARCHITECTURE.md): modules and dependencies.
- [HANDOFF.md](HANDOFF.md): actual status and next action.
- [Specification](Marble_Madness_Prototype_01_SPEC.md): scope and increments A through E.
- [Release](docs/RELEASE.md): summary and latest manual acceptance.
- [Decisions](docs/DECISIONS.md): versions, verified APIs, evidence, and core choice.
- [Third-Party Components](third_party/README.md): provenance, hashes, and separate licenses.

`CLAUDE.md`, `GEMINI.md`, and `.github/copilot-instructions.md` point to the shared
guidelines. If a tool does not load them automatically, explicitly ask it
to read `AGENTS.md`. No extra skill is required.

The folder is not yet initialized as a Git repository. No public deployment.
Do not commit ROMs/BIOSes, secrets, `node_modules`, `dist`, `coverage`,
`public/vendor`, or test reports. `VITE_*` variables are public.

The TRACKPAD_TRIAL_GAIN (0.50×) candidate remains a linear gain constant in
input/relativeMotion, distinct from the unchanged 1× default. The UI button calls the
same applyGain as the slider and reset; no import of
calibration tools in the app, no loading of numeric evidence
at launch. Explicit storage after click, no automatic resume. Existing
preferred setting is preserved prior to user action.

## Space Comfort Mode and 3D Presentation — Spec Section 15

`input/boostMotion.ts` is a pure generator, time injected in seconds, with no DOM
or standalone loop. The last displacement gives a direction; a direction
older than 0.25 s does not trigger a boost without a new gesture. While
held, each native iteration receives an L1-norm 256 vector, reused
without per-frame allocation. Trackpad movements then steer the boost,
instead of adding up as large spikes. Releasing immediately returns
to normal relative control. No marble force, velocity, or position is written.

`emulation/emulatorjs.ts` owns the generator and feeds it from accepted
events. Its existing native pre-hook writes the command once before the iteration,
without depending on BabylonJS. Mode switch: pending cleared, fractions purged;
entering boost starts a clean measurement. The generated command log is
separate from mouse events (`generatedCommands`) in the timeline. Normal gain
counters cover normal commands; boost exposes its emission
separately, nativeSampling observes the last poll of both modes.

`ui/playControls.ts` consumes Space only during capture, without repeat,
releasing on keyup and any interruption; focus leaves the Capture button to
prevent a new Space after Esc from implicitly recapturing. No scrolling
on Space when canvas/body waits while paused; UI fields remain editable.
Rejected 0.50× gain migrated to 1.70×; other user choices are preserved.
DEFAULT_GAIN is now 1.70× and the normal button restores that value.

`rendering/createScreenStage.ts` builds a procedural screen stand, floor,
grid, and lighting owned by the scene. `createVideoScene` keeps the same video
plane and unlit material; only its presentation switches from orthographic
to perspective and the stage is enabled. Stage created lazily, kept in
plane mode without multiplying resources, disposed with scene/materials/lights.
No new listener, engine, or loop for this view. `createVideoView` keeps
the single existing texture and copy subscription; source hidden as in plane-only mode.
direct/compare/babylon/stage modes share a single session and switching
never resumes a paused game. GPU unavailable: direct fallback.

## Fullscreen Presentation and Compact HUD

`game/gamePresentation.ts` owns presentation transitions without DOM:
entry, native exit, denial, async cancellation, and disposal. The injected
host provides pause, presentation, and fullscreen API. No path resumes
the core; existing play gestures remain owners of that decision.
A generation counter invalidates stale results without closing a newer entry.

`ui/gamePresentation.ts` owns the HUD, its listeners, and its MutationObserver.
Buttons delegate to shared controls; no second handler for Credit,
Start, Pointer Lock, audio, or boost. Disabled states and messages are
synchronized. `feasibility.ts` mounts after controls and comparison,
then unmounts presentation before them. The fullscreen element wraps source
video, BabylonJS canvas, and HUD. Renderer ResizeObserver adapts the engine;
the core remains independent. Fullscreen API denial/absence: immersive CSS within
the window. Safari prior to 18.2 takes this path directly to
preserve Pointer Lock. Exit: pause/purge, then focus the enter button after the
fullscreenchange event, when that button becomes accessible again outside fullscreen.

## Fixed Front and Perspective Cameras

`createVideoScene` owns a front/perspective `CameraPreset`, initially
perspective. The stage's front view is orthographic, centered on the video
plane (Y=1.85), frame provided by videoFrustum with an extra 8% margin
for the 3D frame. Perspective keeps the previous framing. The flat plane
remains unchanged and the 3D choice is preserved across other presentations.
A single FreeCamera is reconfigured, without attachControl or new resources.
mode/position/setTarget/ortho* APIs were verified in installed BabylonJS
and exercised with NullEngine then Chrome GPU.

`createVideoView.setCameraPreset` reframes and redraws the last texture even
while paused, without copying or advancing the core. `videoComparison` owns
both page/HUD selectors, their listeners (AbortController), synchronized
values, and disabling outside 3D scene/error/disposal. The
videoView.cameraPreset diagnostic exposes this choice. No access to core
controls, preferences, or states; switching neither pauses nor resumes a session.

## Capture Shortcuts and P2 Start

`input/requestPointerCapture` handles async confirmation on the document
and the promise-based variant. Gameplay and exploration use this hook
from the user gesture and manage their interruptions separately.

`input/arcadeShortcuts.ts` resolves requested key aliases, without DOM or time.
It rejects Ctrl/Alt/Meta and composition; Shift remains allowed for digits
on French keyboards. `playControls` accepts the command only in Pointer Lock
on the session canvas, unpaused and outside text inputs. Recognized repeats
are absorbed without a second impulse. The capture-phase document listener intercepts
before native EmulatorJS shortcuts, which remain neutralized.

`ProbeSession.pulse(button, player=0)` keeps existing calls and accepts
port 1 for StartJ2. Two instances of the buttonPulses generator own their
own timers; clearInputs frees both before native zero_inputs. The adapter
calls simulateInput(player, button, value), index2=SELECT/credit, index3=START.
`heldButtons` remains port 0; `heldPlayer2Buttons` exposes port 1. No new
physics, core config, or relative input for the second player.

`scripts/measure-endurance.mjs` is an opt-in benchmark outside app/CI,
loopback server and local ROMs required. It observes the real test instance
via a constructor proxy (like the other benchmarks), native input calls,
existing diagnostics, and Chrome CDP Performance. Numeric report bounded to
ten samples and one hundred input calls maximum; no image, ROM, or state.
Browser and context are released in finally. Metrics do not feed
the game and cadence remains the core's. Active duration is timed
with test process performance.now, without altering game clocks.

## Prototype02 — Allowed Cabinet, Bar, and Interactions

Spec02 amended by Michel's explicit request replaces the historical
cabinet/bar exclusions. `createScreenStage` assembles two modules: `createCabinet`
(cabinet, screen, marquee, trackball, coin door, buttons) and `createBarRoom`
(floor, walls, counter, shelves, bottles, furniture, and four lights).
`decorTools` provides geometries/materials/canvas signs; resources named
and owned by the scene. Sign textures created once, system font,
DOM-less path for NullEngine; GPU disposal is verified in Chrome.
Repeating materials shared. Sides and panel follow video aspect.
The top of the trackball stays below Y=0.85, bottom edge of the image, so as not to
occlude the game in front projection.

`game/cabinetAction` filters only recognized metadata credit/start1/
start2/play; left-click only, no interaction during capture. Ray
picking is registered explicitly by the classic Culling/ray import in
createVideoScene. `createVideoView` owns canvas listeners, hover/tooltip,
picking, and typed action callback. `videoComparison` delegates to existing buttons;
play selects front then calls Capture synchronously, preserving the
PointerLock/audio user gesture. No animation wait before capture.
The new StartJ2 button shares the same port 1 impulse method as the keyboard.
The 3D controls are neither a new emulation facade nor code inside assets.

`game/cameraTransition` computes smoothstep interpolation from seconds.
createVideoScene reuses a single FreeCamera and working vectors.
To interpolate to/from orthographic, the transition uses a perspective
FOV matching the screen frustum, then restores the target projection.
`resizeLayout` recomputes the target without canceling the transition (especially when
HUD status changes on capture). The explicit layout method can cancel.
Three framings: bar, cabinet perspective, and front centered on video.

`createVideoView` owns a single temporary rAF task during the 0.65 s
transition. The video callback continues copying but leaves rendering to this
task; at the end, rendering returns to the normal video callback. No permanent
loop or core iteration from BabylonJS. During pause, the camera
can therefore move over the last texture. Stop/cancel rAF on presentation
change, disable, blur, Esc, visibility, and dispose; resources and
listeners freed. A scene.executeWhenReady callback draws the scenery after
initial shader compilation, even if no new arcade draw arrives.
The cabinet can be visible before the first video texture; its screen then
waits for the first actual core draw, without copying an invalid framebuffer.
If BabylonJS loses its WebGL context, the adapter detaches the texture and
falls back to direct view. After restoration, the next core draw
feeds a new texture if the 3D view is selected. Loss of the
core context follows the usual pause and appears in diagnostics.

copyAndRender* metrics remain those of the video callback. Transition
rAF rendering is outside this timing; these values therefore do not describe
the total cost of animations and never measure GPU completion.

## Prototype 03 — Exploration, Sound, and Render Cost

The Atari System I cabinet uses meshes converted from Gozer's SKP.
`createCabinet` builds these meshes and their local textures, then places
the two trackballs and picking zones for buttons and coin door.
`venueLayout` contains dimensions in meters. Walk collisions follow
the fixed footprint of the cabinet. Video preserves its aspect in the tilted
monitor opening and the front camera aligns to that plane.

`ui/crtControls` synchronizes the page switch and HUD switch and
persists settings via local preferences. `createVideoScene` applies
`rendering/createCrtMaterial` to the monitor surface in Cabinet and bar mode.
Tube dimensions are fixed at 4:3 aspect. `videoFit` centers the video
in the opening according to the copied canvas ratio, with letterboxing if needed.
The subdivided mesh bulges the center and mid-edges of the glass.
The fragment shader warps the raster on both axes, with glass reflection,
and attenuates scanlines when their projection becomes too small.
Interference advances with received frames. Settings can
redraw the paused image without a new copy. The scene disposes the mesh
and its materials. The video adapter owns the shared texture.

`game/cameraPreset` defines the order of the five fixed framings. In-game,
`ui/videoComparison` intercepts C when the arcade canvas has Pointer Lock
and the Cabinet and bar scene is active. The shortcut and both selectors
use the same framing change and the same BabylonJS transition.

`game/barNavigation` computes walk pose and collisions in meters and
seconds. `venueLayout` shares cabinet dimensions between rendering
and collisions. `input/barExplorer` owns Pointer Lock on the BabylonJS
canvas and walk keys. `ui/videoComparison` coordinates observation,
exploration, and gameplay states. E near the cabinet ends walking, restores
arcade audio, then requests capture on the native canvas in the same gesture.
Pause, Esc, focus or capture loss, and hidden page purge keys
and cancel pending capture. `playControls` remains owner of arcade
controls. Exploration lets the core play so the bar can be heard, with
arcade inputs disabled.

The session exposes `VenueEffects`. After each captured iteration,
the adapter relays P1's native deltas and P2's movement computed
from held directions. Each notification identifies the player.
P2's remappable keyboard goes through `ui/player2Controls` and
`gameManager.simulateInput` on Libretro port 1. The web driver filter
reserves the mouse for port 0. Pause purges both players' directions.
`createTrackball` applies an incremental quaternion to each ball and
attaches marbling to its vertices. Blue follows P1 and red follows P2.
`createVideoView` rotates red during a drag started on
that ball outside Pointer Lock and schedules rendering with the existing loop.
The increment axis stays tied to the cabinet, even after a
composed rotation. The top rolls toward +X for a right gesture and toward −Z
for a downward trackpad gesture. A 45° cap per sample
prevents a large impulse from drawing nearly a full turn in a single update.
This cap belongs to the renderer.

`game/spatialMix` computes gain and pan from pose. The adapter
knows the OpenAL master `Module.AL.currentCtx.gain` of the pinned build.
`audio/spatialOutput` replaces its direct link with a gain and a
`StereoPannerNode` from the existing context during the walk. Stopping the walk
restores the direct link. Nodes and subscriptions follow the session
lifecycle. Diagnostics distinguish the positional branch signal
and the core's source count.

`createVideoView` owns the rAF task during exploration and transitions.
The video callback continues updating the texture, then resumes rendering
when the rAF task ends. Core cadence is independent of these
two paths. `game/renderQuality` sets the DPR cap of the BabylonJS canvas.
`createScreenStage` uses a static shadow map, refreshed on a
quality change. The Eco profile disables shadows.
`renderMetrics` wraps manual rendering with beginFrame/endFrame and owns
scene and engine instrumentation. Classic imports
`abstractEngine.timeQuery` and `engine.query` register the required
BabylonJS extensions. CPU measurement covers render submission, while
GPU uses asynchronous driver timestamps when available.

## Prototype 04 — Terrain

In development on loopback, `terrain.html` instantiates the game page
in a same-origin frame to preload and verify archives during
the study. The single EmulatorJS session starts on click. Direct start loads
a solo checkpoint created by replaying commands with the same web core,
via `scripts/record-intermediate-checkpoint.mjs`. The dev server
serves the checkpoint and level 2 survey under fixed names. The checkpoint remains in
`local-roms/`, outside the build. BabylonJS rendering reads coordinates,
height, and scroll of the active level after each emulated iteration.

`emulation/intermediateCheckpoint` supplements core state with
port accumulators and Slapstic state from the pinned WASM. Resuming
reconstructs the ROM bank using the same addressing as the Atari device.
`localStudy` preloads both full surveys. `createVideoView` keeps
the surveys in memory and replaces the scene when the read level changes.

`intermediateActors` reads records for the black ball and the four
creature slots. `rollingActors` validates the local model library.
`createRollingActor` owns pose meshes, materials, and textures in
the scene. `createIntermediateActors` applies native positions and states.
`createMarbleAnimation` selects marble animations. The clock is
the core's frame counter and freezes while paused.
`cameraRelativeMotion` converts gestures into trackball axes according to the
camera's horizontal direction. Boost uses this same frame.

`game/modern/terrainMesh.ts` takes a height grid and emits positions,
indices, and UVs with no graphics dependency. `rendering/createTerrainStudy.ts`
creates the test BabylonJS scene. `terrain.html` reuses the lifecycle
of `createApplication` for the loop and cleanup.
The MAME probe and data analysis remain in local tools.

The local diagnostic `scripts/measure-terrain.mjs` exports vertices of a
Practice Race segment from MAME 0.271. `practiceTerrain` validates and
normalizes the JSON chosen in `terrain.html` or in the game view. The format
associates cells with their origin and measured scroll range. `terrainMesh` builds
surfaces and `terrainCliffs` exposed faces and steps. Guardrails
and start spikes belong to `createPracticeLandmarks`. This
module places posts on the paving triangles. The
`createPracticeGuardrail` and `createPracticeTower` builders receive their materials
from the scene. Dimensions and anchor points are described in
[the scenery element inventory](docs/SCENE_ELEMENTS.md). Loading happens from
the chosen file and the study scene alone owns its render loop.
`createPracticeSun` uses the azimuth measured on frame 1199 and sets
elevation to 24°. The study scene owns the generator without filtering
guardrails and towers. The in-game view can add marbles to it
on demand. Paving and markings receive cast shadows. Vertical
walls are lit by their material and the sun.
Terrain normals determine grays on a uniform
paving texture. `practiceDisplayTerrain` reconstructs
the central pit steps and completes tiles above the
right outer wall to join its edge to the terrain.
The renderer also adjusts the side pit lip to match its cutout in
the arcade view. The height survey is preserved for projection.
`createPracticeNumberSigns` draws the three 3–4–5–6 markings on the
paving. The left variant mirrors digits within their tiles and
both right-facing markings share their material.
`createPracticeGoal` provides the three palettes for the serif lettering,
placed on the first slope of the chute. It animates the 3 × 2 checkered flags
in the scene's render loop. The in-game view
selects the gray palette at start, then that of `PracticePose.goalOwner`,
the first player to finish according to the core. Paving uses a
16 × 16 texel texture with stepped joints and light dithering.
`practiceChannelTerrain` joins shared chute vertices and
completes straight rims in the presentation mesh. It
extends exposed cliffs of the final descent below the frame.

`practiceProjection` describes the arcade framing in native pixels and
`createPracticeCamera` transposes it to the orthographic camera.
The local benchmark compares the projection to the observed marble and the terrain
page can overlay a capture loaded from a local file.
The study page also accepts `intermediate-terrain-v1`, a 130 × 130 cell
survey with adjustable framing over the measured range.
Mesh and camera are shared between both levels.
Intermediate Race applies its blue cliff material. Its three
towers use the `createIntermediateTower` model, with a base
offset by 14 tiles prepared in `intermediateLandmarks`.
`intermediateRims` joins incomplete tiles before generating
cliffs. Cliffs and the bridge deck cast their
shadows onto the paving. `createIntermediateBridge` replaces the surveyed
bridge zone with an articulated deck and its mechanism. The study
scene animates these meshes at the cadence observed in MAME.
A local copy of the survey may include decorative meshes for both
pipes. `parseIntermediatePipeGeometry` validates vertices, indices, and optional
normals before `createIntermediatePipes` builds the surfaces.
`intermediatePipeSurfaces` cuts welds in the model triangles
and separates gray tiles of both mouths to apply a shadow-receiving
material to them. `intermediateFinish` selects ice and finish
tiles. Banner and flags reuse `createPracticeGoal` with
Intermediate Race coordinates and colors.
`intermediateIceMaterial` projects reflection patterns into UVs from
relief. `intermediateIceWalls` splits vertical faces between
ice and cliff along the drips.
`createIntermediateBridgeMechanism` builds the mechanism and texture
of the deck side. Their provenance and alignment are documented in
`docs/PROTOTYPE_04.md`.
The Intermediate Race sun uses the shadow displacement of the
central pyramid's apex. Blue cliffs receive
shadows in addition to the paving.

In the game page, the `emulation/practicePose` adapter provides
`VideoSource` with a reading of the active level and P1/P2 poses restricted to the
pinned WASM binary. The same snapshot includes scores and timers read from
arcade HUD tiles by `emulation/practiceHud`. `createVideoView`
forwards these values to `ui/videoComparison` when modern terrain
is visible. `ui/practiceHud` draws the HUD at 336 × 240 on an overlaid
2D canvas, framed to the 4:3 image, with an accessible text equivalent.
It hides when returning to arcade. Its updates follow
core video notifications and pose reads on view switch.
`createLivePracticeView` reuses the mesh of the locally chosen
survey and converts the pose to BabylonJS coordinates.
Reading preserves fractions of all three coordinates to display
small movements without rounding jitter.
`createPracticeStartLift` prepares five local slopes with their walls
and selects the one indicated by `PracticePose.startLift`. These meshes
belong to the scene and share terrain materials.
Successive position differences rotate the marble's pattern.
The adapter distinguishes visible, hidden, and reconstructing marbles.
`createPracticeMarble` owns each marble's mesh and rolling.
Every fall or reconstruction hides the sphere and resets its rolling
tracking. `createPracticeRespawn` animates eight shards in the player's
color using the arcade counter read from the pose. In the camera
plane, the ellipse tightens and descends onto the respawn point.
Shards remain legible above the scenery.
`createPracticeCatchUpLabel` uses a camera-facing bitmap panel
to display "−5 SEC" above the caught-up marble. Presence
and horizontal offset of the text come from the arcade pose.
The scroll word shifts the orthographic projection
window during the race, fall, and finish.
`createLivePracticeCamera` drives this camera and a perspective camera
for tracking, top-down view, behind-the-marble framing, and flyover.
Both share the same
viewport within the 4:3 image. Perspectives target P1, then P2 if P1 is
hidden, or keep the last target point if both marbles are hidden.
Flyover takes its progress from
`PracticePose.opening` during the core countdown and ends
when gameplay begins. `practiceCameraControls` wires the menu, FOV
slider, and shortcuts to the scene. Camera controls
redraw the paused view from the same snapshot. The owner
`createVideoView` renders a single presentation per core
notification on the existing BabylonJS engine. The survey scene is disposed
on file replacement or end of view lifetime. The full survey
keeps the scene on screen during marble excursions.
It clamps framing to the surveyed scroll and provides a projection
margin around the mesh. The partial survey keeps its video
fallback outside the segment. `gameHelp` controls the H panel, with the
keys displayed by the P2 configuration module.

Modern comparison mode keeps the MAME canvas visible beside the
BabylonJS scene. Both outputs use the same session, and rendering of
the modern scene uses the existing video notification without copying the
arcade canvas. Display selectors and shortcuts V and Shift+V
switch presentation. Capture remains attached to the MAME canvas.

## Level 4 Two Overpasses

Paving at the lower crossing remains at the low corridor height.
Both arched strips are distinct thin meshes. Cliff
removal aligns with their edges. The lower crossing surface
belongs solely to `level4-underpass-surface`. Both strips
cast shadows and retain directional lighting without reading
the global shadow map on their own faces.

## Level 5 (Silly Race) Presentation

The `level5-terrain-v1` survey and checkpoint remain local. F5 loading
uses the same session and pose reader as the other levels.
Scroll decreases: camera and study slider respect this direction.
`level5Actors` reads the separate native pools (miniatures and birds);
`createLevel5Actors` only displays their positions/states/cycles.
`createLevel5Terrain` owns static resources; `level5DisplayTerrain`
fixes presentation samples, including the small flat arena ramp.
`level5FortGeometry` separately generates a symmetrical roof with four 12-arcade-unit
corners and its four yellow walls. Terrain stays at the base of the plinth;
its grid cuts do not participate in the corners. `createPracticeTower`
keeps the plinth center for the shoulder and apex in levels 1 and 5.
The local ellipse mask is derived from the original full image by
`scripts/level5-wall-pattern.mjs`, included in the local actor library,
then projected onto vertical faces. Pigments and shadows remain subject
to the native palette and scene lights. Everything is disposed by the scene.

### Level 5 Death Effects

`birdDeath` reads each player's native fragment groups and forwards
their projected offsets in `PracticeMarblePose.birdDeath`. `createBirdDeath`
owns the eight presentation meshes per player, updates them from
the pose, and hides them as soon as it disappears. `createLivePracticeView` hides
the sphere during this effect. No extra timer. `birdParts` separates
the four beak faces for painting; `createRollingActor` accepts
a presentation vertical scale, used for the first stages
of black miniature squashing and reset to 1 for normal poses.

Level 5 squashed miniatures also use ground anchoring from
the mesh's minimum Y and a presentation horizontal scale; normal
updates restore default values. `fitBirdPoses` copies and
adjusts beak and feathers once at model load; pose normals
are recomputed on these copies. No extra observer or timer.

## Level 5 Finish Depth and Edges

The finish collision strip is distinct from the visible volume. `level5DisplayTerrain`
rebuilds platforms at 16416; `level5FinishDepth` shifts X/Z/H by 48
for presenting both marbles in this zone. `createLivePracticeView`
uses these coordinates for meshes and cameras, without writing to the core.
Movement follows the isometric ray: arcade projection is unchanged.
Flags are anchored in the presented terrain. The Z=34 end wall
shares its lower edge with the adjacent slope, with no intermediate volume.

`archBridgeGeometry` is the pure builder shared between levels 4 and 5.
Level 5 rotates this three-cell profile and adds the two solid supports
of its six-cell approach bridge.
`openLevel5Bridge` only removes faces beneath this deck; the scene owns
both banks, the lower floor, their shared materials, and their shadows.

Both diagonal limits X−Z=±21 are clipped along the entire race after
floor repairs. Missing SW corners of interior walls are filled from
the three consistent corners; they are not treated as outer corners.

### ChaChaBall 3 / contacts Hamsterball — 30 novembre 2026

`hamsterballLevel3.ts` possède les règles pures Tipper, Swirl, Gluebie, bulles,
contacts de props transformés et atténuation audio ; temps/aléatoire sont injectés.
La simulation possède les états, acteurs, secrets et commandes audio dans le
snapshot, sans dépendance BabylonJS. `hamsterballFall.ts` calcule les franchissements
et le compteur de temps sans contact. Les horloges natives sont distinctes :
update logique 11 ms, pas physique source 0,01 s.

`createHamsterballPhysics` possède les corps/colliders Havok et leurs observateurs
started/continued/ended. Le snapshot distingue `grounded` (support inférieur) de
`hasContact` (tout contact, dont paroi de tuyau). Téléportation réinitialise les
contacts ; dispose retire les observateurs avant de libérer les agrégats. Le
collider mobile et la scène partagent la même fonction d'angle ; l'axe de roue
est fusionné au monde statique. Aucun moteur physique supplémentaire n'est créé.

`createHamsterballActors` instancie les géométries Gluebie originales et un pool
fixe de bulles issues de TarBubble.MESH (repli procédural sans données locales) ; la scène possède géométries, matériaux et textures.
L'import latéral `Meshes/instancedMesh` enregistre `createInstance` dans BabylonJS.
Les animations sont pilotées par sync, sans boucle ni observateur supplémentaire.
`createHamsterballAudio` possède et arrête les sources ambiantes WheelCreak/GlueStuck ;
les fichiers originaux restent dans le fournisseur local exclusivement dev.
Les limites natives/adaptées sont recensées dans l'audit de niveau 3.

### Goudron, panneau et support Swirl — 30 novembre 2026

Les contacts logiques TARPIT et props incluent une marge de 0,03 pour rejoindre
le contact réel Havok. Swirl utilise une coque physique fixe sans friction ni
restitution ; son rendu tourne et la simulation applique seule le transport
natif. Les autres props conservent leurs colliders animés. Cette séparation
évite l'entraînement physique en double et les impulsions du bord triangulé.

Le snapshot d'acteurs contient aussi tarSign ; createLevel3Actors possède son
état d'activation et sa profondeur, ainsi que les bulles autour des joueurs en
cours d'enfoncement. La simulation fournit leurs positions, rayons et hauteur
de la surface Tarry. createHamsterballActors instancie le modèle PopupSign
original et sa texture, tous possédés par la scène ; aucun observer ni timer
ajouté. Le contrôleur audio précharge et joue popup.ogg sur l'événement Popup.

### Campagne ChaChaBall — 30 novembre 2026

`hamsterballCatalog.getNextHamsterballCourse` définit l'ordre des parcours
actuellement disponibles, sans bouclage et sans supposer des indices contigus.
La règle pure est couverte par tests et incluse dans la couverture V8.
`remaster.ts` conserve l'orchestration : après finished et 3,2 secondes, charger
le suivant avec les scores P1/P2 et le mode courant ; au dernier, ouvrir la victoire.
Space/tap peuvent supprimer l'attente. Le chargeur accepte les scores transférés,
arrête les sources audio du parcours sortant et réinitialise l'accumulateur.
Une sélection manuelle conserve le comportement de nouvelle session (scores zéro).
La physique et les règles d'arrivée restent dans la simulation existante.

### Horloge et catapulte ChaChaBall — 1er décembre 2026

`hamsterballTimer` contient le décompte en centièmes par update natif et la règle
pure de report de réserve après Cascade. `hamsterballProgress` applique au TIME
XML les bonus +10/+5/0 selon la difficulté. Le chargeur reçoit séparément scores
et réserves P1/P2 ; une sélection directe les remet à zéro, une reconstruction
conserve la réserve d'entrée. L'horloge de l'arène reste distincte.

`hamsterballTowerCatapult` contient le cycle, le transport autour du pivot et
l'impulsion natifs. La simulation possède l'état et le joueur capturé ; elle
publie l'angle pour le rendu et le backend Havok. Celui-ci téléporte la géométrie
animée sans vitesse angulaire parasite. Les sons passent par les événements
hamsterballSfx existants. Reset/dispose suivent les propriétaires existants.
`HAMSTERBALL_COURSES` contient désormais cinq parcours : indices natifs1/4/2/3/5,
soit Beginner/Cascade/Intermediate/Dizzy/Tower. `HAMSTERBALL_MENU_COURSES` référence
ce même catalogue ; Tower n'est plus marqué preview. L'orchestrateur existant
avance de Dizzy vers Tower avec scores, temps par joueur et mode1P/2P conservés,
puis revient à ATTRACT après Tower. Sélection directe : nouvelle session sans
réserve d'entrée, comme les autres parcours. Le secret Tower garde son flag
séparé ; son arène n'est pas ajoutée implicitement à la campagne.

### Autres mécanismes Tower — 1er décembre 2026

`hamsterballTowerMechanisms` contient les états purs du pont-levis, de la paire
de trappes, du moulin et des masses. Les contacts d'origine OPENSESAME,
N:TRAPDOOR et MACETRIGGER restent traités par la simulation. Les angles partagés
sont exprimés en radians dans le snapshot ; les états natifs gardent leurs degrés
et compteurs entiers. Havok met les vrais triangles à la même pose sans leur
attribuer une vitesse angulaire artificielle. Le support analytique du pont
utilise son tablier d'origine. Le signe de la pente reste cohérent pour les
ponts tournant dans les deux sens.

`HamsterballSubMeshRef.offset` place les pivots décalés des deux trappes Tower.
`ParsedMeshWorld.bridgeChainMesh` transporte l'asset YellowLink vers le rendu ;
`createTowerBridgeChains` crée ses clones une fois et actualise leurs positions
entre ancrages fixes et mobiles. Géométrie, matériaux et textures appartiennent
à la scène et sont libérés par son dispose. Aucun observer, timer ou moteur ajouté.
Pipsqueak retire les marqueurs MACE et ralentit le moulin selon les règles natives.

### Chomper et architecture Tower — 1er décembre 2026

`hamsterballTowerChomper` contient l'état pur, la commande BITE et la pose.
La simulation agrège le contact des joueurs avant d'avancer ce cycle une seule
fois par update natif, puis publie angle/hauteur dans hamsterballChomper.
`createTowerChomper` dessine les deux copies du MESH original, partage géométrie
et matériaux, et actualise leurs transforms sans observer ni animation autonome.
La scène possède toutes les ressources. Aucun corps physique ajouté à cet objet
de rendu natif ; la collision du parcours reste portée par le MESHWORLD.

`matchesHamsterballMarker` permet le préfixe demandé explicitement par une
référence du catalogue. TURRET inclut sept tours, exclut XTURRET07 ; les références
existantes restent exactes. Le chargeur fusionne les sous-meshes statiques dans
le monde commun, utilisé à la fois par le rendu et Havok. Chomper.MESH voyage
séparément dans ParsedMeshWorld.chomperMesh vers son propriétaire de rendu.

### Contacts Tower et secrets par parcours — 1er décembre 2026

`hamsterballTowerTriggers` décode SAFESWITCH, ACTION, TRAJECTORY et JUMP sans DOM
ni BabylonJS. La simulation possède pour chaque joueur le groupe de checkpoints,
les actions consommées et le cooldown de JUMP. Les contacts sont précompilés à
partir des batches source ; reset purge ces états, une mort conserve les actions
consommées. Le résolveur de proximité existant choisit parmi le groupe demandé.
TRAJECTORY transmet ses trois composantes au backend existant ; les sons passent
par hamsterballSfx et les bonus par scoreAward.

`hamsterballProgress` possède la résolution et la mise à jour des secrets par
index de parcours. Le flag Tower optionnel étend les sauvegardes v1 sans effacer
Dizzy. Le chargeur et la persistance utilisent le même résolveur. Seule l'arène
Dizzy est jouable ; le message Tower précise que son arène reste à ajouter.

### Progression et meshes Hamsterball — 30 novembre

`parseNativeMesh` décode MESH via le lecteur binaire partagé ; `createNativeMesh`
crée les ressources BabylonJS possédées par la scène. `hamsterballProgress` gère
validation/version du stockage, difficulté et déblocage sans dépendance DOM.
`hamsterballArena` possède score/temps/départage purs ; l'arène est distincte de
la campagne et exige 2P dans l'UI. Le disque SPINNY et les supports de respawn sont portés avec les adaptations
recensées dans HANDOFF.md ; le mode reste à deux joueurs.
`hamsterballBridge` partage angles/sons du cycle natif entre simulation et rendu.
Le collider du pont utilise les triangles d'origine et une restitution nulle,
avec la pose initiale levée ; aucune boîte agrandie aux bords du tablier.

### Support du pont et arène — 30 novembre, correction après essai humain

Le pont Hamsterball ne possède plus de corps animé Havok. La simulation résout
son support avant les règles d'absence de contact, sur le modèle MM niveau2 :
hauteur analytique du tablier, vitesse Y nulle, pente et commandes XZ. Le rendu
reste indépendant et suit le cycle natif partagé. Les secrets sont des colliders
fixes avec adhérence du sol et restitution nulle, séparés du fondu de visibilité.

`hamsterballArena` possède SPINNY, score/horloge, réapparition par plateforme et
thématisation des modèles communs. La simulation publie positions/occupants des
supports dans le snapshot ; les rigs sont cinématiques pendant la descente,
puis libérés. La scène possède leurs meshes/materials et réutilise deux racines.
`hamsterballCamera` possède le trajet forward et la courbe de célébration pures.
Les cheveux/jerseys/bras sont uniquement de présentation ; aucune physique de
l'émulateur Marble Madness n'est modifiée. La scène existante possède aussi
ShadowGenerator2048 et sa liste de casters, libérés avec dispose.

### Cascade et transport de roue — 30 novembre, retour suivant

Le catalogue sépare désormais l'ordre humain des clés techniques :1/4/2/3/5 pour
Beginner/Cascade/Intermediate/Dizzy/Tower. `getHamsterballCourseNumber` sert aux menus et
au HUD ; `getNextHamsterballCourse` suit toujours le tableau. La musique locale
suit les clés techniques et les ordres Intro/NoIntro de Jukebox.xml.
`cascadeBumperVelocity` est pur ; la simulation possède contacts et flashes, la
scène possède les matériaux de bumper séparés. Les impulsions prescrites peuvent
provisoirement dépasser le cap d'entrée habituel du backend, puis décroissent.
Pour WaterWheel, le collider animé est repositionné par TELEPORT sans vitesse de
corps, avec restitution nulle ; un seul transport explicite de la bille reste.
Les meshes8Ball et ombres des drapeaux restent possédés/libérés par la scène.

### Collisions et atmosphère Hamsterball — 30 novembre, soirée

`hamsterballWallOpenings` soustrait des ouvertures locales aux triangles de
collision des murs ; la présentation conserve la géométrie native intégrale.
Le parseur expose la couleur de fond du MESHWORLD pour le fond et le brouillard
Babylon. La scène possède le ShadowGenerator local suivant le joueur, les
matériaux GOAL distincts et les grands drapeaux. La simulation possède l'arrivée
centrale et l'annonce du secret par partie, distincte de l'achievement persistant.

N:GOAL conserve un rôle double : surface physique collidable et zone logique
centrale d'arrivée. Les décalques goal.png/goal-round.png n'ont pas de collider ;
leur coloration est indépendante de leur nom de groupe natif. Les chambres de
sortie POPOUT gardent une chambre horizontale pour dégager les coudes. Dans
Tower (marqueur WINDMILL), seule la profondeur de sortie est prolongée : la
largeur reste bornée au portail plus rayon/marge, pour conserver la façade voisine
du moulin. Intermediate conserve sa chambre large nécessaire au coude. La paroi
sous et au-dessus du tuyau est conservée.
Les corps de tuyaux anonymes, sans texture, englobant intégralement un DROPIN
et un POPOUT, dans une enveloppe limitée autour de ces ports, reçoivent un
collider distinct sans frottement ni rebond. Les groupes fusionnés avec de grands
morceaux de terrain sont exclus. Cela
préserve la vitesse dans les coudes sans modifier les sols et murs ordinaires ;
le backend possède et libère ce collider comme les autres surfaces statiques.
`remaster.ts` renvoie les défaites ChaChaBall à ATTRACT ; les résultats Marble
Madness et les victoires d'arène conservent leurs transitions existantes.

### Build de test ChaChaBall publié — 1er décembre 2026

`hamsterballAssetPaths` choisit le fournisseur loopback en développement ou le
sous-dossier statique `chachaball/` relatif à BASE_URL dans le build explicite
VITE_CHACHABALL_PUBLIC=1. Menu, modèles, textures, SFX, musiques et image du HUD
partagent cette résolution. Aucun fetch ne dépend de `/__local-roms/` en ligne.
Le build standard reste sans ces ressources. `build-remaster --with-chachaball`
active le drapeau et appelle `package-chachaball` : liste explicite des niveaux,
accessoires, sons et quatre musiques, images natives avec alias de casse, contrôle
de présence avant copie et manifeste. Pas d'exécutable, d'archive ni de sauvegarde.
Cette publication de test est explicitement demandée par Michel le1er décembre.
Les fichiers originaux ne sont pas ajoutés à la branche source ; le paquet de
publication vit sous `/remaster/chachaball/` dans gh-pages. Les tests statiques
spécifiques utilisent playwright.chachaball.config.ts, avec option
CHACHABALL_TEST_URL pour vérifier aussi le site réellement publié.

### Drapeaux et surfaces natives — 1er décembre 2026

`hamsterballFlag` calcule le tissu natif en dix bandes (onde sinus/cosinus,
longueur des bords conservée, pas de11ms), filtre les faces alpha nul uniquement
pour la présentation et extrait les mâts natifs pour leurs ombres fines.
La scène possède les buffers dynamiques réutilisés, les matériaux et les meshes
supplémentaires réservés aux ombres ; son dispose libère ces ressources.
Les marqueurs FLAG désignent le sommet des mâts déjà inclus dans le niveau.
Le soleil directionnel suit le joueur, orienté depuis la position de lumière
MESHWORLD : approximation locale d'une source positionnelle, sans seconde source
inventée. Carte4096/frustum100, biais spécifique des tiges pour conserver leur
silhouette sans introduire d'acné sur les grandes parois.

### Chute fatale et fond du niveau — 1er décembre 2026

La simulation distingue l'armement d'une chute fatale (LIMIT local ou temps sans
contact supérieur à1) de la casse au contact. Le corps reste dynamique pendant
la chute. Le secours hors monde utilise le fond géométrique entier et non le
minimum des seuls LIMIT. E:BREAK reste immédiat. Ce secours est indépendant du
cadrage, contrairement au test de sortie d'écran du moteur Windows.
Les matériaux des parois conservent leurs couleurs natives ; l'ambiance et le
soleil neutres remplacent la teinte artificielle violet/rose.

### Revêtement et traces de goudron — 1er décembre 2026

`hamsterballTar` possède l'état pur par joueur : normales des taches, compteur de
passages bas, quaternion de coque et traces temporaires, pas11ms/RNG injecté.
La simulation crée les taches aux entrées Gluebie et expose des copies dans le
snapshot. Le rig ChaChaBall applique le quaternion et les normales à un pool
fixe de30taches avec le modèle natif. La scène possède un pool limité à256traces de sol utilisant TarBubble/TarBlot ;
les ressources suivent scene.dispose. Les pools grandissent à la demande puis
sont réutilisés, pour ne pas charger les scènes sans goudron.
Le reset efface tout ; le respawn nettoie seulement la coque. Aucun timer réel,
observer supplémentaire, import à effet de bord ou ressource externe ajouté.
Les corrections de chute/couleur de la section précédente sont annulées à la
nouvelle demande de Michel : comportement et teinte antérieurs restaurés.

### Début de Tower Race — 1er décembre 2026

hamsterballTowerCatapult conserve un modèle pur au pas11ms ; contacts, pose
de la bille et audio sont désormais raccordés à la simulation. Tower est accessible
localement comme aperçu, séparé de la campagne ; la version publiée reste inchangée.
L'outil audio local accepte --song pour préparer Tower (level5, ordre0x2F) sans
réécrire les quatre pistes existantes. L'audit décrit les références et limites.

### Caméras ChaChaBall multijoueur

`createHamsterballCameras` possède le suivi, l'introduction et le verrou Chomper
par joueur. Deux FreeCamera appartenant à la scène partagent ses ressources ;
`scene.activeCameras` dessine deux Viewport de largeur0,5 en course2P, un seul
plein écran en1P et en arène. Aucun second moteur, boucle ou pas physique.
Le rapport d'aspect est celui de chaque viewport. Le modèle Marble Madness
à scrolling commun reste distinct ; aucune règle de mort par sortie d'écran
n'est ajoutée à ChaChaBall. Les états de suivi ne sont jamais partagés entre
les deux caméras et sont libérés avec la scène.

### Tower Arena et amorce Up Race — 2 décembre 2026

Le catalogue sépare HAMSTERBALL_ARENAS de la campagne. Chaque arène indique
unlockCourseIndex ; hamsterballArenaIsUnlocked vérifie son propre secret,
sans changer le format de sauvegarde v1. Le chargeur et le menu partagent ce
contrôle. Tower Arena utilise le rendu/collision des modèles Tower existants,
la simulation d'arène commune et ses plateformes de retour ; aucune autre
boucle ni ressource globale ajoutée. Les masses sont actives dès le départ,
avec décalage de la deuxième ; BREAKER frappe à l'impact dans un rayon natif
80unités source. Tower Race garde son contact de descente. La catapulte adapte
uniquement la vitesse native20 contre17 dans la course.

hamsterballUpLifter contient seulement le cycle pur des futurs ascenseurs,
avec offset en unités source, aucun objet Babylon/Havok. Il n'est pas encore
raccordé à un parcours jouable. Couverture et checkpoints x86 dans ses tests.

### Transport des ascenseurs Up Race — 2 décembre 2026

hamsterballUpLifter vérifie la fenêtre native de passager après chaque mouvement
source unitaire. Le calcul reçoit le centre physique et retourne un deltaY,
sans changer la vitesse ni les axesX/Z. La simulation possède les trois cycles,
leurs paramètres150/225 et les sons GearClank/BridgeSlam ; elle avance selon les
updates natifs11ms et publie hamsterballPropHeights, offsets monde par index
relatifs aux origines de props. Le backend possède setHamsterballPropHeight :
coques statiques déplacées par téléportation, sans vitesse de plateforme déduite
par Havok. Le transport des joueurs est explicite et leur dynamique reste dans
Havok. Les racines visuelles utilisent exactement les mêmes offsets.

Reset remet cycles, offsets et coques à zéro ; meshes/corps restent possédés et
libérés par le backend et la scène existants. Aucun autre moteur, timer ou
observer. La définition Up Race reste hors menu/campagne tant que ses autres
mécanismes ne sont pas raccordés.

Le module pur `hamsterballTimeButton.ts` porte le crédit différé du bouton Up Race
(centisecondes et updates11ms). La simulation possède le verrou partagé du bouton
et les pools individuels des joueurs ; le backend et la scène lisent le même
offset `hamsterballPropHeights`. Le label de bonus appartient à la scène et
réutilise `timeBonusTimer` ; aucune nouvelle boucle ni horloge murale.

Les modules purs `hamsterballSpeedCylinder.ts` et `hamsterballUpVacuum.ts`
portent les cycles Up Race en updates11ms. La simulation possède inscriptions,
verrous, transport et événements audio ; la scène lit les angles et le tremblement
visuel, sans influencer les positions physiques. `hamsterballTar` applique la
rotation native de coque aux taches et inhibe le roulement ordinaire si nécessaire.

Le backend Havok conserve la coque des cylindres fixe et applique le lancement
explicitement. Les déplacements rapides sont subdivisés via
`hamsterballFastMotionSubsteps` pour fiabiliser les contacts de rampe, sans
modifier le pas ordinaire ni ajouter une boucle de rendu. Pour les sorties VAC,
il possède une forme sphérique réduite par joueur, créée àla demande et réutilisée.
`setHamsterballMarbleSmall` conserve le centre, change les conversions centre/pieds,
restaure la forme normale au reset/respawn ; les formes réduites sont détruites
avec le backend après les corps. Le rendu conserve sa taille visuelle existante.

## Up Race : inertie et accès en aperçu — 2 décembre 2026

`hamsterballUpInertia` convertit les accélérations natives des caps 5/2,5 en
unités monde/seconde². Le backend applique cette gravité uniquement à Up Race,
et la simulation transmet les changements individuels HELP/UNHELP dans l'ordre
du segment parcouru. Le budget de vitesse du lancement suit la norme 3D pendant
le looping pour conserver l'élan lorsque la vitesse change d'axe.
`hamsterballFall` fournit la fraction du premier franchissement ; les LIMIT des
ascenseurs sont évalués dans leur repère translaté et orienté. Aucun nouvel
observer, corps ou cycle de rendu n'est ajouté.

Le catalogue du menu ajoute Up avec `preview: true`, indépendamment du catalogue
de campagne validé. Le paquet contributeur inclut ses quatre MESHWORLD et sa
musique6 ; la progression conserve un déblocage de secret Up distinct sans
présenter une arène encore absente.

## Up Race : commandes, piste du looping et survol — 2 décembre 2026

`hamsterballUpControls` calcule dans un vecteur réutilisé une force de base18,5.
Le backend ajoute une compensation de la gravité le long de la pente seulement
si une normale de support valide et une commande montante sont présentes, à
vitesse≤11,2. Aucune aide sur le plat, en l'air ou en descente. Les normales sont
mémorisées par contact et joueur, effacées à la sortie du contact, téléportation
et destruction. Au raccord plat/pente, trois sondes de l'empreinte (centre,
avant/arrière à un rayon) interrogent Havok avec ignoreBody ; seuls les corps
statiques possédés par le backend sont admis. Vecteurs, résultat et requêtes
réutilisés, aucune allocation par sonde. Une impulsion angulaire proportionnelle
à la commande de base entraîne la bille supportée depuis l'arrêt ; la compensation
de pente reste linéaire et n'ajoute pas de couple. Vitesse ordinaire Up8,4,
cinq autres parcours11,2inchangés.

La demande d'Up est intégrée en force*dt avant les sous-pas Havok, puis effacée.
La simulation suspend les commandes pendant l'inscription au cylindre (adaptation
Havok de la charge, sans immobiliser la position). Les surfaces texturées anonymes
du premier looping, identifiées dans son repère natif relatif au cylindre, ont
un collider de piste continu à friction0,02 et restitution nulle ; les parois
conservent leur collider. Les triangles source ne sont pas modifiés. Ce collider
est possédé/nettoyé par le backend comme les autres corps statiques. Pendant une
vitesse explicite encore supérieure au plafond ordinaire, Up ne coupe plus la
composanteY descendante au plafond de chute normal.

`HamsterballOpeningOptions` permet à la scène Up de retourner le cap de180°,
maintenir le survol à24unités au-dessus du point visé, puis rejoindre
progressivement le cap du gameplay avant le gros plan. La contrainte sur
l'altitude maximale globale est retirée : elle éloignait trop la caméra dans
les portions basses du parcours.
Calcul pur sans timer ni nouvelle ressource ; les autres introductions restent
sur leurs options existantes.

## Mémoire des parcours et coût des ombres — 3 décembre 2026

`remaster.ts` ne charge le terrain ou le `.MESHWORLD` que lors de la sélection
du parcours courant. La scène BabylonJS, ses textures et le backend Havok sont
disposés avant l'installation de la scène suivante. `hamsterballCourseResources`
retient explicitement le monde analysé et ses sous-meshes uniquement pendant la
session ChaChaBall afin de permettre un reset ; la sortie du parcours vide ces
références, y compris les sous-meshes mobiles. Les fichiers compressés peuvent
rester dans le cache réseau du navigateur, hors du graphe d'objets du jeu.

Les cartes d'ombres des deux modes restent dynamiques pour les billes et drapeaux,
mais sont rafraîchies toutes les deux images. ChaChaBall suit maintenant un
éclairage fixe dans le monde et réduit la carte de 4096² à 2048², soit un quart
des texels. La projection est ajustée aux bornes XY/Z des casters en fin de
construction, puis conservée (`autoUpdateExtends=false`) : les longs parcours Tower et
Up restent couverts sans suivre la bille ou la caméra. Le calcul pur
`hamsterballSunDirection` garde une orientation depuis la lumière originale vers
l’arrivée, avec repli descendant si la source est sous celle-ci (Up). Les fenêtres Chrome/Metal stabilisées restent proches de60ips à
2363×2027 comme à1280×800. La qualité visuelle est encore à confirmer par Michel.

## Up Race : état de pesanteur par bille — 2 décembre 2026

`hamsterballUpInertia` porte la récurrence native pure au contact/hors contact.
Le backend possède coefficient, plafond et reliquat de ticks11ms par bille ;
les observables de contact existants fournissent le support. Les triggers
HELP/UNHELP modifient seulement le plafond. `hamsterballUpControls` projette la
commande ordinaire sans amplification. La simulation transmet explicitement
l'inscription comme passager du cylindre au backend ; elle reste propriétaire
du compteur et du lancement. Aucun nouveau cycle d'animation ou listener.
La traduction des contacts et des lancements Havok demeure documentée dans
l'audit Up, distincte du calcul natif vérifié.

## Up : relais de lancement et contacts transitoires — 3 décembre 2026

`hamsterballSpeedCylinder` détecte les barres fines dans la géométrie source et
calcule le dégagement du premier déplacement natif à leur traversée. La simulation
possède ces descriptions et demande le repositionnement ponctuel au backend avant
le relais de vitesse. Aucun changement de collider ou de filtre global.
Le backend possède également un booléen de contact par bille et par step ; pour
Up, hasContact inclut ce contact transitoire, même si Ended intervient dans un
sous-pas ultérieur. Teleport/reset le nettoient, dispose libère les observateurs.

## Premier raccord Up Arena et calcul Neon — 3 décembre 2026

Up Arena réutilise le cycle `hamsterballUpLifter` et ses collisions/passagers,
avec86unités source lues dans LIFTER86. Le catalogue103 ne rejoint pas la
campagne ; il utilise le secret6 déjà persisté et les ressources communes des
arènes2P. La scène et le backend existants restent propriétaires des ressources.
`hamsterballNeonLight` porte uniquement le calcul pur float32 de la position
native des lumières par joueur. Sa sortie est injectée et réutilisable ; il
ne crée aucun éclairage ni observer et n’est pas encore raccordé à une scène.
L’inventaire de préparation vit dans `scripts/audit-hamsterball-next.mjs` ;
il lit les données locales sans participer au runtime ou au build public.

## Neon : mécanismes et transition finale — 3 décembre 2026

`hamsterballNeonMechanics` porte les états natifs purs ; `createNeonMechanisms`
possède les états de chaque prop, les cooldowns/lumières des deux joueurs et
les déclencheurs préparés une fois. La simulation appelle ses ticks11ms depuis
son horloge existante, lui transmet les contacts, puis publie visibilité/lumières
et hauteurs dans le snapshot. Le backend possède les formes des planchers et
retire/restaure leur référence sans les détruire ; le reset restaure toutes les
collisions, dispose libère les corps/formes avec la scène comme auparavant.
Le rendu possède les deux PointLight et les matériaux émissifs ; il consomme les
snapshots sans créer de timer, observer ou boucle. La scène détruit ces ressources.

Audit du4décembre : Neon possède un accumulateur11ms continu pendant
l'introduction et le jeu ; passer l'introduction conserve le reliquat, reset
le remet à zéro. Les commandes/chronomètres restent suspendus pendant le survol.
`hamsterballNeonRendering.NeonLightFalloff`, plugin appartenant au matériau,
remplace uniquement l'atténuation des StandardMaterial de cette scène Neon :
couleur jaune, intensité10, portée10, atténuation1/(1,6×distance monde).
Les shaders des autres scènes restent indépendants ; aucune modification
globale du ShaderStore, nouvelle boucle ou nouvelle texture.
`hamsterballNeonMaterials` porte l’adaptation vidéo STARTSPOT/WARNING en jaune,
appliquée uniquement à la création des matériaux Neon. Les textures diffuses
modulent aussi leur émission ; aucune copie en emissiveTexture, qui ajouterait
du blanc dans StandardMaterial9.33.2.

`hamsterballSessionTransition` calcule hors DOM la destination, les scores et
le report de temps. Up6mène à Neon7dans la campagne ; après Neon, le chemin
existant retourne au titre. Les arènes restent indépendantes. Les modules Neon
et de transition sont inclus dans la couverture V8 sans changement de seuil.

## Neon : passe T: sans texture — 4 décembre 2026

`hamsterballNeonMaterials.isNeonOverlay` distingue les groupes T: de NOCOLLIDE
ordinaire. La scène inclut cet état dans la clé des matériaux fusionnés et
applique profondeur/double face indépendamment de la présence d'une texture.
Terrain et props utilisent la même classification. La scène conserve seule
la propriété des matériaux ; aucune boucle, texture ou géométrie supplémentaire.
Les points du sol, rebords et bandeaux restent dans la géométrie native, sans
changer les formes Havok ni les états des mécanismes.

## Neon Arena et Expert Race — 4 décembre 2026

`hamsterballExpertMechanics.ts` contient les états purs des ventilateurs,
scies, ponts et marteau ; `createExpertMechanisms.ts` possède leurs instances,
les contacts natifs et les notes des juges. Son accumulateur commun avec Neon
avance à11ms indépendamment du rendu. Le snapshot contient des poses complètes
(position/yaw/pitch/roll/visibilité). `setHamsterballPropPose` transmet ces mêmes
poses au backend ; aucun calcul d’animation Expert n’est effectué par la scène.
`createExpertJudgeScores` possède les panneaux Canvas, libérés avec la scène.

Le chargeur accepte les sous-modèles `.MESH` en plus des `.MESHWORLD`, avec
provenance et liste publique explicites. Expert conserve l’élan dû à la gravité
native dans sa grande descente ; ses sous-pas de collision restent communs à Up.
Le bonus de cloche réutilise le transfert centisecondes de TIMEBUTTON.
Deux boucles WebAudio supplémentaires suivent le snapshot Expert et le nettoyage
ambient existant. Neon Arena réutilise le plancher Neon et une unique lumière
jaune partagée, à la moyenne X/Z des joueurs et hauteur constante.

La campagne devient Up→Neon→Expert→accueil ; les arènes101..104 restent des
parties2P indépendantes. Audit : docs/remaster/hamsterball-neon-arena-expert-audit.md.

## Expert Arena et déplacement du vent — 4 décembre 2026

Le contrôleur Expert sert aussi l’arène105. Son scheduler pur possède le
compteur1000 et les commandes activate/stopAll ; la simulation injecte playing
pour suspendre ce scheduler durant le survol, sans suspendre les autres états.
Le vent natif est consommé comme un décalage de position, pas comme une
accélération : le contrôleur préserve velocity et appelle setMarblePosition.
La même correction s’applique à la course Expert. Les poses FanBody/Fanblades
restent communes au rendu et à la simulation, et les boucles audio partagent
le nettoyage existant. Aucun nouvel observer ou moteur n’est créé.
Le menu des courses borne sa hauteur au viewport et défile en interne.

## Odd Race : socle de gravité individuelle — 5 décembre 2026

`hamsterballGravity` décrit les trois repères NORMAL/X/Z et les calculs purs
support/commande, sans objets BabylonJS. Les directions viennent des écritures
natives419c42/419c91/419ce4 ; les rotations sont comparées aux matrices locales
originales. Le backend possède un mode par bille et expose
`setHamsterballGravityMode` dans son contrat Hamsterball. Un changement garde
position/vitesse et invalide les contacts de l'ancien repère ; teleport rétablit
NORMAL. L'API de position conserve sa convention existante centre moins rayonY.

Dans Odd (marqueur SHRINKCENTER), la gravité mondiale est neutralisée sur les
joueurs. Le backend applique l'accélération native d'inertie par impulsions
individuelles à chaque sous-pas réel. Le choix du support, les sondes de rampe et
la projection des commandes utilisent l'axe local vertical. Les autres parcours
conservent NORMAL et leur gravité Havok habituelle. Les parois du terrain Odd
peuvent devenir des sols : leurs triangles utilisent le matériau de roulement,
hors décor explicite S:WALLS. C'est une adaptation du solveur, pas une émulation.

Aucune nouvelle scène, boucle, ressource ou écouteur : modes et vecteurs sont
possédés par le backend, libérés avec lui. Odd n'est pas encore au catalogue :
ce socle ne raccorde pas les événements du niveau, les points sûrs orientés,
la caméra/avatar, le rétrécissement, les tubes et le lifter.
