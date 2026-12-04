# Assets

## Remaster Standalone Audio Core (`ymfm`) — November 26, 2026

`public/assets/audio/opm-pokey.wasm` compiles `native/audio/opm_pokey.cpp` with
Aaron Giles's **`ymfm`** (`ymfm::ym2151`, BSD-3-Clause license in
`native/audio/ymfm/LICENSE`), pinned to commit
`81aec25ccbb98f4873a255f7551ac4dadac59b4a` of
<https://github.com/aaronsgiles/ymfm>. It provides cycle-accurate Yamaha
YM2151 (OPM) emulation at the original Atari System 1 clock (`3,579,545 Hz`)
paired with the project's clean-room Atari POKEY generator.

## Corrected Tower and Finish Geometry — Captures 16:06–17:47

The procedural pyramidal tower shared by levels 1 and 5 is centered on its
base. The three forts of level 5 have dedicated symmetrical roofs and walls;
their corners follow the **12 units from the arcade survey**, replacing the
8 units found in the Rolling Madness model. The extracted Rolling Madness file
served as a local spatial reference; no new model or texture is shipped. The arch
reuses the procedural builder from level 4.

## Follow-up Refinements (Captures 15:26–15:31)

The corners of the three towers near GOAL are closed procedural volumes
with all faces in gray stone. The beak and feathers of the Rolling Madness
birds are adjusted on copies of the poses; the extracted files
remain intact. Squashed silhouettes are anchored to the ground and widened to restore
visibility. No external texture or new dependency.

## Level 5 Procedural Refinements — November 22, 2026

The five bird pyramids reuse the procedural geometry from level 1.
The beak keeps its four faces from the Rolling Madness mesh, with a separate
matte yellow paint. Bird shattering uses eight procedural fragments
positioned from the core records; `player_expl` is not added
to the library. The three miniature types use their already-extracted final
squashed meshes; the first two poses of the black ball are adapted
by compressing the normal mesh. Neither sound nor physics from Rolling Madness are added.

## Level 5 Local Additions — November 22, 2026

Birds: `bird`, `bird_fast`, `bird_expl`. Miniatures: `blacky_mini`,
`blacky_squashed_mini`, `stick_idle_mini`, `stick_squashed_mini`,
`amoeba_stretch_mini`, `amoeba_squashed_mini`. The decorative clock is the
`catapult.png` subset of the static `lev5.ase.mesh` model, stored
locally as `level5_clock`. Same provenance from Luca Elia's _Rolling Madness 3D_
as the other extracted meshes (non-commercial experimental use; will be replaced
with procedural geometry upon request); files kept in `local-roms/`.

The fallback pattern `lev5_side.PNG` comes from this installer. Normal rendering
now uses a mask derived from the original full image of level 5
provided in the project, to preserve the position of its ellipses. This mask
is also local and excluded from the build. In-game colors come from the
core palette. Neither Rolling Madness physics nor audio are used.

## Actual Inventory Used — November 21, 2026

With the local library loaded, the following Rolling Madness models are
selected by the renderer. Loading a file into the library does not
mean that all of its animations are used.

| Element                 | Rolling Madness Geometry/Poses Used                        | Current Paint                                      |
| ----------------------- | ---------------------------------------------------------- | -------------------------------------------------- |
| Normal marble           | `player`, base pose                                        | Procedural blue/red paint with yellow markings     |
| Dizzy                   | `player_dizzy`                                             | Project paint; procedural stars                    |
| Broken marble and broom | `player_broken`, marble and broom groups                   | Repainted marble; `broom.jpg` reused               |
| Melting                 | Procedural (`createAcidDissolve.ts`, `player_melt` unused) | Project paint + 16 fizz particles                  |
| Black enemy             | `blacky`                                                   | Local model texture                                |
| Amoebas                 | `amoeba_stretch`                                           | Project translucent material                       |
| Catapult                | `catapult`, `catapult_throw`                               | `catapult.png`; axle adjusted in a copy            |
| Hammers                 | `hammer`                                                   | `hammer.png`; poses synchronized to native sprites |
| Level 2 and 3 pipes     | Subsets of imported scenery, kept in local surveys         | Project materials; level 3 vertical duct widened   |

The level 4 vacuums are **entirely procedural**, in accordance with
Michel's choice on November 21. Neither `hoover_on`, nor `hoover_down`, nor their texture
or sound are used. The beak wobble follows the active frames of the
arcade program. Cylinders, worms, arches, paving tiles, walls, flags,
wand, and suction fragments are also created by the project.

`stick_idle`, `stick_bend`, `stick_jump_start`, `stick_jump`, and `player_hoover`
are in the library but are not currently selected.
Rolling Madness sounds and music are not used: game audio comes
from the arcade core. Extracted assets remain local, outside the build.

## Rolling Madness 3D Catapult

The `catapult` and `catapult_throw` models, as well as `catapult.PNG`, come from
the local _Rolling Madness 3D_ (2005) installer by Luca Elia. Attempts to reach
the author have so far gone unanswered; this project is a non-commercial
educational/experimental demo, and any of these models will be promptly replaced
with procedural equivalents upon request. They are added to
`local-roms/rolling-actors.json` for the study scene and the game. The original
license remains in `3D_assets_for_animated_entities/embedded/license.rtf`.

## Remaster Paints and Effects

The blue/red paints with yellow markings in `createMarbleMaterial.ts`, the
ivory/gold wand, and the score/time bitmap banners are generated by
project code, with no image extracted from ROMs. The private geometries for
normal/dizzy/broken marble remain from the local Rolling Madness installer,
under the provenance and limits stated below. They are not
included in public assets. Visibility shaders and the articulated worm
are also procedural, owned by their scene.

## Atari System I Cabinet

Geometry from [Marble Madness arcade game by Gozer](https://embed-3dwarehouse-classic.sketchup.com/model/0a8f07a9-4747-47e3-84c9-9c2b81f99cd5/Marble-Madness-arcade-game),
derived from the `marble.skp` file provided by Michel. The SKP author field lists
Gozer. Its SHA-256 is `4814722d9bd1c81ec48d4a7f77742bb0eec77184a14e39a408b4ac1e379e5620`.
The model is integrated into the game scene under the [3D Warehouse Terms of Use](https://3dwarehouse.sketchup.com/tou)
for combined works. Graphics and trademarks belong to their respective
owners.

- `src/rendering/assets/atariSystem1.json` contains the parts converted from
  SketchUp 2021 via OpenSKP 1.3.0 and glTF. Transforms are applied,
  coordinates are centered in meters, and parts are grouped by
  material or interactive element.
- `cabinet/marquee.webp`, `cabinet/control-panel.webp`, `cabinet/side-art.webp`,
  and `cabinet/rear-vent.webp` come from the Gozer model textures. They are
  converted to WebP. Marquee and control panel UVs are realigned.
- The two spheres, speakers, and interactive zones are built
  in BabylonJS. The blue trim and red right-hand ball follow the variant
  photographed by Michel. The monitor displays the core canvas.

The [Classic Arcade Cabinets plan](https://www.classicarcadecabinets.com/marble-madness.html)
and the [Atari manual](https://r.mprd.se/MAME/manuals/arcade/marble.pdf) provide
references on the cabinet and layout. Render dimensions come
from the SKP. The provided photos serve as finishing references.

## Prototype Asset History

For each addition, document: file, author, original URL, license,
required attribution, and modifications. Verify that the license permits the intended use.
Optimize size, resolution, and formats for the Web; do not bundle large
authoring source files unnecessarily.

The 3D screen stage (mount, bezel, pedestal, decorative buttons, grid)
is original project geometry created in `src/rendering/createScreenStage.ts`.
Colors and materials are defined in code; no external texture, model, font,
or image added. The animated texture comes from the local session's emulation
canvas, not from an exported or shipped ROM asset.

## Prototype02

Cabinet, bar, furniture, and geometric graphics: original project creation,
defined in src/rendering/createCabinet.ts and createBarRoom.ts; shared tools
in decorTools.ts. No external provenance, GLB model, Atari artwork texture,
downloaded font, or ROM-extracted image. Signs are local canvases
generated once with a monospace system font; textures owned
and destroyed by the scene. The game title is text, not reproduced artwork.
Original cabinet style, without claiming to be an exact replica of the Atari cabinet.
No new global license imposed on dependencies; existing notices preserved.

## Prototype 03

Side artwork, ball rings, and wood, brushed metal, and paint grains
are project creations. The `createCabinet.ts` and `decorTools.ts` modules
produce them at scene initialization. No external image or model file is used.

The tiling texture in `terrain.html` is generated in memory by
`src/rendering/createTerrainStudy.ts` for prototype 04. It is
original to the project and does not come from Atari graphics.

## Intermediate Race Pipes

The study accepts a local copy of the survey with the pipe faces from
`lev2.ase.mesh`, from [Rolling Madness 3D](https://www.lucaelia.com/games.php)
by Luca Elia (2005). The installer includes its own license. The
imported triangles are snapped to arcade tiles and their two materials
are created in BabylonJS. The survey remains in `local-roms/`.

The Y now retains the full closed surface of the local model: hoods,
lips, inner/outer skins, and joints are no longer split apart.
Local subdivision smooths the branches while protecting thin lips;
the junction is lowered and hoods are compacted in memory, without changing
the extracted file. Normals are recomputed on coincident vertices.
No new external texture; paint derived from the live core palette.

## Rolling Madness 3D Animated Actors

The full extraction of the installer provided by Michel is kept
locally in `3D_assets_for_animated_entities/`, at the project root.
Luca Elia's license is in `embedded/license.rtf` inside that folder.
It requires permission to modify or redistribute the software.

`local-roms/rolling-actors.json` is produced by
`scripts/extract-rolling-actors.mjs` from the local installer provided
by Michel. Models and textures are by Luca Elia, Rolling Madness 3D
(2005), under the license included in the installer. They remain in
the local folder excluded from the repository and build.

The library contains poses for `stick_idle`, `stick_bend`,
`stick_jump_start`, `stick_jump`, `blacky`, `player_dizzy`,
`player_broken`, and `player_melt`. The broom and shards are two
groups of the same `player_broken` model. Complementary stars and tongue
are geometries created in the project.

## Hamsterball local — 30 novembre 2026

Les parcours ChaChaBall en développement lisent les fichiers de l’installation
locale `Hamsterball/` de Michel (modèle `MouseTrap.MESHWORLD`, textures Trap*,
effets OGG et module `Music.mo3`). Ces ressources commerciales ne sont pas des
assets du présent dossier et ne sont ni copiées dans `public/` ni distribuées.
Le script `prepare-hamsterball-music.py` utilise libopenmpt pour préparer des WAV
locaux avec les ordres du `Jukebox.xml` original ; les sorties restent ignorées
par Git et absentes des builds de production.

### Dizzy Race / Hamsterball 3 — 30 novembre 2026

Les Level3.MESHWORLD, Level3-Tipper, Level3-WaterWheel, Level3-Swirl,
Level3-Gluebie, Secret et Secret-Unlock proviennent de l'installation locale
Hamsterball de Michel (Raptisoft). Idem PlatformTick, GlueStuck, WheelCreak,
bubble1/2, Unlock OGG et textures associées. Ce sont des données commerciales
locales, sans licence de redistribution accordée au projet ; elles ne sont ni
copiées dans public/assets ni incluses dans le build.
Le script de préparation MO3 produit localement level3.wav/json (ordre 0x47,
boucle 0..56,015625 s). Les bulles et l'enduit ChaChaBall sont procéduraux,
créés dans le code du projet, et ne remplacent pas une prétendue extraction de
TarBubble.MESH/Sphere+Tar.MESH. Voir l'audit pour les effets restant à porter.

Complément 30 novembre : PopupSign.MESHWORLD, Sign-BewareTheTar.png et
Sounds/popup.ogg sont aussi issus de l'installation locale Hamsterball de Michel,
chargés exclusivement via le fournisseur de développement et non distribués.
L'animation suit l'analyse de la routine x86 0x450140 ; les bulles restent des
sphères procédurales et ne sont pas le mesh TarBubble commercial décodé.

Mise à jour 30 novembre : TarBubble.MESH, Sphere+Tar.MESH, TarSplotch.png,
Arena-Dizzy.MESHWORLD et Arena-Stands.MESHWORLD sont désormais lus depuis
l'installation commerciale locale. Même restriction : aucun de ces assets
n'est redistribué. Le décodeur MESH et le constructeur BabylonJS sont du code
original du projet. Cela remplace les descriptions historiques « bulles/enduit
procéduraux » ci-dessus pour le niveau 3 avec données locales complètes.

Complément arène et secret : Arena-SpawnPlatform.MESHWORLD, ScoreBall.png,
LockTile.png et LockTile2.png sont eux aussi commerciaux, fournis uniquement par
l'installation locale de Michel. Pas d'inclusion au build public. Le code de
personnage ChaCha/Dédé et ses textures de tee-shirt générées au canvas sont des
créations procédurales du projet, sans sprite de hamster importé.

Cascade/fin de Dizzy : LevelCascade.MESHWORLD, textures OrangeChecker/orangebrick,
Bumper.ogg,8Ball.MESH/8Ball.png et la piste Cascade de Music.mo3 proviennent de
l'installation locale Hamsterball. Données commerciales réservées au fournisseur
local de développement, jamais ajoutées à public ni au build distribué.

### Variante de test publiée ChaChaBall — 1er décembre 2026

Michel demande explicitement la publication des niveaux ChaChaBall pour un
contributeur. `npm run build:remaster -- --with-chachaball` assemble à cet effet
une sélection de MESHWORLD/MESH, textures, OGG et cinq WAV décodés depuis sa
copie de Hamsterball (Raptisoft,2004), sous `dist-remaster/chachaball/`. Les droits
sur ces données restent ceux de Raptisoft ; elles ne deviennent pas des créations
originales du projet ni des assets sous licence libre. Cette variante explicite
remplace, pour cette publication de test, la restriction historique « local
uniquement » des sections précédentes. Le build standard reste sans ces données.
Les executables, ROM/BIOS, archives d'installation et sauvegardes ne sont pas
copiés. La liste du paquet est décrite par hamsterballPublicAssets.ts et le
manifest.json de la publication ; les données ne sont pas ajoutées à Remaster.

### Aperçu Tower — 1er décembre 2026

Le manifeste du build de test inclut désormais Level4.MESHWORLD,
Level4-Catapult.MESHWORLD et Music/level5.wav/json (Happy Rush, ordre0x2F).
Même provenance locale et droits Hamsterball que les ressources ci-dessus.
Catapult.ogg et DropInShort.ogg accompagnent la catapulte. Les fichiers restent
locaux/ignorés par Git ; seul le build explicite --with-chachaball les copie.
Cette préparation ne constitue pas un nouveau déploiement.

### Mécanismes Tower — complément local

Même provenance Hamsterball : Level4-Drawbridge, Level4-Trapdoor1/2,
Level4-Windmill, Level4-Mace.MESHWORLD, Meshes/YellowLink.MESH et sons
Trapdoor/Whoosh/Clink.ogg. Ajoutés au manifeste explicite du build de test ;
aucun fichier original ajouté à Git ni nouveau déploiement dans cette étape.

### Chomper et tours fixes Tower — complément local

Même provenance Hamsterball : Meshes/Chomper.MESH, Levels/Level4-Turret.MESHWORLD
et Sounds/Chomp.ogg, ajoutés au manifeste explicite du build de test. Le modèle
Chomper est dessiné deux fois avec ses matériaux blancs/roses d'origine ; sept
instances du sous-mesh de tour sont fusionnées aux marqueurs TURRET actifs.
XTURRET07 est désactivé dans les données originales. Aucun asset original ajouté
à Git et aucun nouveau déploiement dans cette étape.

Le signal JUMP de Tower utilise aussi Sounds/Fwing.ogg (ressource native+0x498).
Les secrets utilisent Secret.MESHWORLD et Secret-Unlock.MESHWORLD déjà présents
dans le manifeste ; aucun nouvel asset original commité.

### Publication de Tower dans la campagne — 1er décembre 2026

La nouvelle publication explicitement demandée par Michel inclut les cinq
parcours et toutes les ressources Tower listées ci-dessus (299fichiers du paquet
ChaChaBall). La source Remaster conserve uniquement code, manifeste et
attribution ; les données originales sont copiées dans le build gh-pages/remaster,
conformément à l'autorisation de la variante contributeur. Les quatre VGM non
suivis préexistants, exécutables et dumps ne sont pas ajoutés à la branche source.
Tower Arena et Up Race restent les prochains chantiers, hors de cette publication.

Tower Arena (2 décembre 2026) : le paquet contributeur explicite inclut aussi
Arena-Tower.MESHWORLD, issu de l'installation Hamsterball locale, et réutilise
les modèles Level4-Mace/Catapult/Turret et Arena-SpawnPlatform déjà listés.
Aucun binaire de jeu ajouté au dépôt. L'extraction locale Up Race reste hors
campagne et hors paquet ; son modèle de cycle est du code TypeScript original.

Les essais locaux d'ascenseurs Up Race utilisent LevelUp.MESHWORLD et
LevelUp-Lifter.MESHWORLD de l'installation Hamsterball ignorée par Git. Ces
fichiers ne sont pas ajoutés au paquet public à ce stade ; GearClank et
BridgeSlam réutilisent les sons natifs déjà déclarés. Le code de transport et
ses tests restent du TypeScript, sans copie de l'exécutable ou d'un dump.

Up Race en préparation : le bouton natif `LevelUp-Button.MESHWORLD` reste local,
non inclus au paquet public tant que le parcours n’est pas prêt. Son effet
`Sounds/buzzbonus.ogg` provient de la même installation Hamsterball locale ;
il rejoint la liste explicite des sons du paquet contributeur autorisé.

Les cylindres Up Race utilisent localement `LevelUp-SpeedCylinder.MESHWORLD`,
toujours hors paquet public. Les effets `Sounds/SpeedCylinder.ogg`,
`Sounds/explode.ogg` et `Sounds/Vac-o-sux.ogg` proviennent de la même installation
Hamsterball ignorée par Git et rejoignent la liste explicite des sons contributeur.
Les mouvements, amplitudes de tremblement et tests sont du code TypeScript ;
aucun exécutable ni dump mémoire n'est distribué dans les sources.

Les favicons `/favicon.svg` et `/favicon.ico` sont une création vectorielle
originale du projet : billes bleue/rouge et plateau isométrique àdamier, inspirés
de Marble Madness. Aucun logo, sprite ou fichier du jeu original repris.
Le formatICO contient un rendu32pixels de ce SVG ; aucune dépendance ajoutée.

### Partage des quatre effets VGM — 3 décembre 2026

Michel autorise explicitement le partage sur la branche source de
`sfx-acid-dissolve.vgm`, `sfx-mini-squash-acid.vgm`,
`sfx-mini-squash-black.vgm` et `sfx-mini-squash-worm.vgm`, conservés sous
`local-roms/original_FX_and_musics/sfx/`. Ce sont les journaux sonores locaux
Marble Madness déjà utilisés par `sfx-bank.json` et copiés par
`build-remaster.mjs` dans le build contributeur ; aucune ROM ou BIOS n’est ajouté.
Les fichiers ont été parsés et comparés octet par octet aux copies du build.
Leur partage ne modifie pas les droits des données Atari d’origine et ne leur
attribue pas la licence du code du projet.

### Premier raccord local d’Up Arena — 3 décembre 2026

`Levels/Arena-Up.MESHWORLD` provient de l’installation Hamsterball de Michel
(Raptisoft, mêmes droits que les autres ressources Hamsterball). Le raccord
réutilise `LevelUp-Lifter.MESHWORLD`, `Arena-Stands.MESHWORLD`,
`Arena-SpawnPlatform.MESHWORLD`, les sons et la musique Up déjà attribués.
Le modèle original n’est pas ajouté à la branche source ; le build contributeur
local explicite le copie dans `dist-remaster/chachaball/`. Ce nouvel incrément
n’a pas été déployé. Les données Neon restent réservées à l’analyse locale.

### Neon Race locale — 3 décembre 2026

Les modèles `Levels/LevelDark.MESHWORLD`, `LevelDark-DFloor1..4.MESHWORLD`,
`LevelDark-Trode.MESHWORLD` et `LevelDark-NeonPlatform.MESHWORLD` proviennent
également de l’installation Hamsterball locale (Raptisoft, droits d’origine).
Les sons ajoutés au manifeste explicite sont `NeonRide.ogg`, `NeonFlicker.ogg`
et `lightsoff.ogg` ; `Zoopdown.ogg` était déjà déclaré. Les textures sont celles
de la bibliothèque Hamsterball déjà attribuée ci-dessus, avec leur émissivité
MESHWORLD. Aucun modèle/texture/OGG original n’est ajouté à la branche source.

La musique locale `Music/level7.wav` et ses points de boucle JSON sont rendus
depuis `Music.mo3` par libopenmpt, ordreA8 (`Jukebox.xml`, Neon Theme),
boucle0→69,972s. Le build contributeur explicite copie ces ressources dans
`dist-remaster/chachaball/` ; elles restent ignorées par Git côté source.
Le modèle FlickRing, utilisé pour une arène ultérieure, reste hors de ce build.

### Neon Arena et Expert — 4 décembre 2026

Modèles locaux originaux : Arena-Neon, LevelDark-FlickRing, Level5,
Level5-Bonk, Level5-Bridge ; FanBody, Fanblades, Sawblade, SawFace,
SawFace2, HammyJudge et Bell. Effets Thwomp, BreakBridge, fan-start,
fan-blow, SawStartup, sawspeedy, SawCut et saw issus de Sounds/.
Musique Expert rendue avec libopenmpt depuis Music.mo3, ordre08/reprise09.
Ces ressources commerciales gardent la provenance/licence de l’installation
Hamsterball ; aucune nouvelle licence libre n’est revendiquée. Elles restent
ignorées dans les sources et entrent seulement dans le paquet contributeur
explicitement autorisé. Aucun exécutable, ROM, BIOS ou dump n’est publié.
Les notes des juges sont rendues par Canvas avec une police système ; aucun
nouvel asset externe ni dépendance n’est ajouté.

### Expert Arena — 4 décembre 2026

Ajout du modèle local Arena-Expert.MESHWORLD, même provenance commerciale que
l’installation Hamsterball. FanBody/Fanblades, Arena-Stands, Fight! et les sons
Fan réutilisent les ressources déjà listées. Aucun nouvel asset externe.
L’inventaire Odd est uniquement numérique ; ses modèles, sons et musique ne
sont pas ajoutés au paquet tant que ses règles ne sont pas portées.
