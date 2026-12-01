# Format de Niveaux Unifié & Éditeur 3D — `Marbylon Madness 3D`

Document de conception : aucun éditeur ni chargeur `.marbylon.json` n’est encore implémenté.

Ce document définit la vision, le format de données unifié (`.marbylon.json`, version `1`) et l'architecture du futur **Éditeur de Niveaux 3D** pour _Marbylon Madness 3D_.

L'objectif est double :

1. **Unifier** dans un seul format ouvert, propre et publiable (sans aucun asset ni binaire propriétaire) les deux familles de parcours du jeu :
   - les parcours de style **Marble Madness** (grilles de tuiles et hauteurs, pentes, glace, acide, vers, catapultes, pistons, marteaux, baguette magique) ;
   - les parcours de style **Hamsterball** (géométrie 3D libre / blocs / toboggans courbes / tuyaux, props animés, boules ennemies, pièges à souris, zones `noDizzy`).
2. **Permettre la création et la modification** de niveaux originaux ou existants directement dans le navigateur avec BabylonJS + Havok, testables en un clic et exportables/importables en JSON.

---

## 1. Principes directeurs

- **Contrat de scène partagé, règles distinctes** : conserver des adaptateurs par famille. Le cœur arcade émulé reste propriétaire des règles Marble Madness en mode arcade ; Havok sert au Remaster et aux niveaux créés. Ne pas imposer les mêmes règles de chute, IA ou caméra à toutes les billes.
- **Zéro asset propriétaire dans les fichiers exportés** : un fichier `.marbylon.json` ne référence jamais de ROM, de `.MESHWORLD` ni de texture commerciale. Les matériaux s'appuient sur un **catalogue de matériaux procéduraux / libres** (damiers paramétriques 2×2 ou 4×4, marbre, pierre, glace, acide, bois, métal, néon, flèches directionnelles générées sur canvas).
- **Éditable à haut niveau ET précis au triangle** :
  - les éléments créés dans l'éditeur sont décrits par des **primitives paramétriques** (plateformes, rampes, toboggans sur spline, tuyaux sur spline, ponts-levis, balançoires, tapis roulants, etc.) faciles à déplacer/redimensionner ;
  - une couche optionnelle de **géométrie brute (`customMeshes`)** permet aussi d'importer des parcours convertis (par ex. depuis nos extracteurs locaux) pour les modifier ou les remixer.
- **Validation automatique de jouabilité** : tout niveau dispose d'une validation structurelle (présence de `spawn1P`, `goal`, `limitMinY`, au moins un `safeSpot`) et peut être testé immédiatement en mode **Play** dans l'éditeur.

---

## 2. Format unifié `.marbylon.json` (Schéma v1)

```json
{
  "schemaVersion": 1,
  "id": "custom-neon-slide-01",
  "meta": {
    "title": "Neon Slide",
    "author": "Michel",
    "style": "hamsterball",
    "description": "Parcours rapide avec toboggan en S et pont-levis.",
    "timerSeconds": 60,
    "parSeconds": 32.0,
    "medals": { "bronze": 45, "silver": 35, "gold": 26, "weasel": 21 }
  },
  "rules": {
    "gravityY": -18,
    "maxSpeedXZ": 11.2,
    "linearDamping": 0.48,
    "enableMagicWand": false,
    "enableDizzy": true,
    "playerArchetype": "chachaball",
    "ruleset": "hamsterball",
    "cameraPreset": "chachaball",
    "multiplayerMode": "splitScreenVertical",
    "audioTheme": "original-composition",
    "sfxPack": "procedural-free"
  },
  "environment": {
    "sky": "starfield",
    "clearColor": [0.05, 0.08, 0.16],
    "sunDirection": [-0.35, -0.88, 0.32],
    "ambientColor": [0.78, 0.76, 0.85],
    "limitMinY": -30.0
  },
  "materials": {
    "checker-pink": {
      "kind": "checker",
      "colorA": "#f8a8c8",
      "colorB": "#ffffff",
      "tileSize": 1.0,
      "surface": "stone"
    },
    "checker-blue": {
      "kind": "checker",
      "colorA": "#7c98f8",
      "colorB": "#e8eeff",
      "tileSize": 1.0,
      "surface": "stone"
    },
    "ice-cyan": {
      "kind": "solid",
      "colorA": "#66e0ff",
      "surface": "ice",
      "friction": 0.02
    }
  },
  "spawns": {
    "p1": [0, 1.0, 0],
    "p2": [
      [-0.8, 1.0, 0],
      [0.8, 1.0, 0]
    ]
  },
  "safeSpots": [
    [0, 1.0, 0],
    [12, -2.0, -8]
  ],
  "goal": {
    "bounds": {
      "min": [50, -24.5, -40],
      "max": [56, -22.5, -28]
    }
  },
  "cameraLocus": [
    [0, 8, 0],
    [25, -4, -18],
    [52, -16, -34]
  ],
  "geometry": {
    "tileGrid": null,
    "blocks": [
      {
        "id": "start-pad",
        "kind": "box",
        "position": [0, 0, 0],
        "size": [6, 2, 6],
        "rotation": [0, 0, 0],
        "material": "checker-pink",
        "rails": ["north", "west"]
      },
      {
        "id": "s-chute",
        "kind": "chuteSpline",
        "points": [
          [32, -8.5, -26],
          [42, -14.5, -36],
          [46, -19.5, -50],
          [53, -23.5, -38]
        ],
        "width": 4.2,
        "lipHeight": 1.05,
        "material": "checker-pink"
      },
      {
        "id": "elbow-pipe-1",
        "kind": "pipeSpline",
        "points": [
          [12, -2, -10],
          [12, -6, -10],
          [12, -6.5, -18]
        ],
        "innerRadius": 0.9,
        "material": "checker-blue"
      }
    ],
    "customMeshes": []
  },
  "movingProps": [
    {
      "id": "goal-drawbridge",
      "kind": "drawbridge",
      "origin": [48, -23.5, -34],
      "size": [7.5, 0.6, 5.5],
      "material": "checker-blue",
      "motion": {
        "axis": "z",
        "maxAngleRad": -0.88,
        "periodSeconds": 6.8,
        "flatHoldSeconds": 2.8,
        "raisedHoldSeconds": 1.4
      }
    }
  ],
  "hazards": [
    {
      "id": "badball-1",
      "kind": "badBall",
      "home": [24, -4, -14],
      "chaseRadius": 7.5,
      "homeRadius": 9.5
    },
    {
      "id": "trap-1",
      "kind": "mousetrap",
      "position": [36, -12, -28]
    }
  ],
  "triggers": [
    {
      "id": "chute-nodizzy",
      "kind": "noDizzy",
      "bounds": { "min": [30, -10, -30], "max": [35, -7, -23] }
    }
  ],
  "decor": [
    { "kind": "flag", "position": [30, -8.5, -24] },
    {
      "kind": "decal",
      "symbol": "warning",
      "position": [30, -8.48, -26],
      "size": 2.4,
      "yaw": 0
    }
  ]
}
```

### Tableau de correspondance Marble Madness ↔ Hamsterball ↔ Format Unifié

| Concept                 | Marble Madness (1984)                                     | Hamsterball                                                      | Format `.marbylon.json`                                          |
| ----------------------- | --------------------------------------------------------- | ---------------------------------------------------------------- | ---------------------------------------------------------------- |
| Sol principal           | `tileGrid` (hauteurs + pentes + surfaces)                 | Maillage libre / blocs / toboggans                               | `geometry.tileGrid` **et/ou** `geometry.blocks` / `customMeshes` |
| Surfaces spéciales      | `stone`, `ice`, `acid`, `boost`                           | `stone`, `ice`, `glue`, `chute`                                  | `materials[id].surface`                                          |
| Tuyaux                  | `pipeSpline` (téléportation / glisse)                     | `pipeSpline` (tube creux physique + `DROPIN`/`POPOUT`)           | `blocks[kind="pipeSpline"]`                                      |
| Obstacles animés        | Ponts ouvrants, pistons, marteaux, catapultes             | Ponts-levis, balançoires (`Tipper`), roues (`WaterWheel`), scies | `movingProps[]` (`PhysicsMotionType.ANIMATED`)                   |
| Ennemis / pièges        | Boule noire, vers verts, amibes, aspirateurs, mini-billes | `BADBALL`, `MOUSETRAP`, `BlockDawg`, ventilateurs                | `hazards[]`                                                      |
| Baguette magique `+10s` | Activée (`true`)                                          | Désactivée (`false`)                                             | `rules.enableMagicWand`                                          |
| Checkpoints             | Tuiles plates / table ROM                                 | `SAFESPOT` / `SAFEPOS`                                           | `safeSpots[]`                                                    |
| Caméra                  | Isométrique arcade / Follow / Chase                       | ChaChaBall + `CameraLocus`                                       | `rules.cameraPreset` + `cameraLocus[]`                           |
| Audio                   | OPM/POKEY VGM + SFX ROM                                   | MO3 original local + effets OGG originaux locaux                 | `rules.audioTheme` + `rules.sfxPack`                             |

---

## 3. Architecture de l'Éditeur de Niveaux 3D (`editor.html`)

### 3.1 Organisation des modules (respect de `ARCHITECTURE.md`)

- **Logique pure & testable sans DOM ni WebGL** (`src/editor/model/` — couverture V8 ≥ 90 %) :
  - `marbylonFormat.ts` : types TypeScript stricts, sérialisation/désérialisation, validation de schéma et rapports d'erreurs lisibles.
  - `editorHistory.ts` : pile **Undo / Redo** immuable basée sur des commandes (`AddBlock`, `MoveObject`, `UpdateProperty`, `DeleteObject`, `PaintMaterial`).
  - `parametricBuilders.ts` : générateurs de géométrie pure (`Positions/Normals/UVs/Indices`) pour `box`, `ramp`, `chuteSpline`, `pipeSpline`, `drawbridge`, `tipper` (partagés entre l'éditeur et le runtime du jeu !).
  - `converters/` : convertisseurs _unidirectionnels vers `.marbylon.json`_ depuis les terrains Marble Madness existants et depuis un `ParsedMeshWorld` local (pour permettre à Michel d'ouvrir un niveau existant dans l'éditeur et de le modifier sans jamais embarquer de fichier propriétaire).
- **Scène d'édition BabylonJS** (`src/editor/scene/`) :
  - Caméra libre d'édition (`ArcRotateCamera` + zoom molette + pan clic droit + raccourcis vues Haut/Isométrique/Caméra de jeu).
  - **Gizmos BabylonJS** (`PositionGizmo`, `RotationGizmo`, `ScaleGizmo`) avec magnétisme sur grille (`Snap: 0.5 u`, `15°`).
  - Surimpression visuelle des zones invisibles en mode édition uniquement : boîtes vertes `GOAL`, sphères bleues `SAFESPOT`, volumes orange `noDizzy`, plan rouge `limitMinY`, courbe jaune `CameraLocus`.
- **Mode Test instantané (« Play / Stop »)** :
  - Un bouton **`▶ Play Test (F5)`** compile le document JSON courant en scène + `HavokPhysics` et lance la bille directement depuis `spawns.p1` (ou depuis la position de la caméra avec `Shift+F5` pour tester un passage précis !).
  - **`■ Stop (Esc)`** détruit proprement le monde Havok temporaire et rend immédiatement la main à l'éditeur sans perdre la moindre modification.

### 3.2 Interface utilisateur de l'éditeur

- **Barre supérieure** : Nouveau niveau (template _Marble Madness_ ou _Hamsterball_), Ouvrir `.marbylon.json`, Importer un niveau existant, Sauvegarder / Exporter JSON, Undo/Redo, Grille/Snap, **`▶ Play Test`**.
- **Panneau gauche (Palette)** :
  - _Structure_ : Plateforme, Rampe, Toboggan (spline), Tuyau (spline), Rail/Barrière.
  - _Dynamique_ : Pont-levis, Bascule, Tapis roulant, Catapulte, Piston.
  - _Ennemis & Pièges_ : Boule noire (`BADBALL`), Piège à souris (`MOUSETRAP`), Ver vert, Aspirateur.
  - _Logique & Décor_ : Départ 1P/2P, `SAFESPOT`, `GOAL`, Zone `noDizzy`, Drapeau, Panneau `!` / Flèche.
- **Panneau droit (Inspecteur)** : position/rotation/taille numériques, matériau/surface (`stone`, `ice`, `acid`, `glue`), paramètres d'animation (`periodSeconds`, `maxAngleRad`), règles globales du niveau (`timerSeconds`, `enableMagicWand`, `gravityY`, `audioTheme`).

---

## 4. Feuille de route incrémentale recommandée

1. **Incrément E1 — Format & Runtime `.marbylon.json`** :
   - Implémenter `marbylonFormat.ts` + `parametricBuilders.ts` + chargeur unifié `loadMarbylonLevel.ts` dans `remaster.html` (avec un menu _Custom Levels_ / drag-and-drop `.marbylon.json`).
   - Écrire le convertisseur `meshWorldToMarbylon()` et `remasterLevelToMarbylon()` pour recharger un niveau dans notre format. Une conversion de géométrie commerciale reste privée : changer de format ne rend pas un niveau publiable.
2. **Incrément E2 — Éditeur 3D minimal viable (`editor.html`)** :
   - Caméra libre + sélection par clic + gizmos Position/Rotation/Scale + palette de blocs/rampes/spawns/goal + Undo/Redo + Export/Import JSON + **`▶ Play Test`** Havok instantané.
3. **Incrément E3 — Outils Splines (Toboggans & Tuyaux) et Props Animés** :
   - Édition interactive des points de contrôle 3D des toboggans (`chuteSpline`), tuyaux (`pipeSpline`) et `CameraLocus`, plus prévisualisation live des ponts-levis / balançoires.
4. **Incrément E4 — Galerie & Partage** :
   - Sauvegarde locale (`IndexedDB` / `localStorage`), partage par fichier `.marbylon.json` (ou lien compressé), et vérification automatique « niveau terminable » avant publication.

## 5. Catalogue et contrats à prévoir — mise à jour du 30 novembre 2026

Cette section complète la conception v1 ; ses noms JSON sont des propositions,
pas des API déjà disponibles. Voir [audit Dizzy Race](docs/remaster/hamsterball-level3-audit.md).

| Objet de palette                  | Paramètres et règles indispensables                                                                                                           |
| --------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Bille Marble Madness              | Rayon physique, joueur, départ, règles arcade/Remaster explicitement choisies                                                                 |
| Bille Hamsterball / ChaChaBall    | Sphère de verre et garçon, rayon visuel distinct du rayon physique, casse/étourdissement, enduit, caméra ChaChaBall                           |
| Boule ennemie Hamsterball BADBALL | Home, CHASE/HOME source, joueur actif le plus proche ; IA distincte de la boule noire Marble Madness                                          |
| Piège à souris                    | Modèle entier mobile, pivot/orientation, contact triangulaire, vol natif 52 updates, éjection et Snap                                         |
| Pont-levis                        | Pivot et collider mobile, cycle paramétrable ; cycle actuel du niveau 2 non certifié natif                                                    |
| Tuyaux                            | Droit, coude 90°, Y, spirale, descente verticale, entonnoir ; parois intérieure/extérieure jointives, diamètre utile, orientation des bouches |
| Triggers de tuyau                 | DROPIN, PIPEBONK, POPOUT, volumes/triangles et cooldowns ; conservation du mouvement physique                                                 |
| Bascule Tipper                    | Cible 45..69°, montée/maintien/retour, graine, blocage NOCONTROL, son PlatformTick                                                            |
| Roue                              | Axe fixe et pales mobiles distincts, contacts WATERWHEEL/WHEELEMBED, entraînement, WheelCreak                                                 |
| Disque Swirl                      | Pivot, vitesse angulaire, entraînement tangent, vitesse de sortie et délai de relâchement                                                     |
| Goudron et Gluebie                | Zone TARPIT, enfoncement, adhérence, orbite/écrasement, bulles et sons                                                                        |
| Secret                            | Plateforme révélée au contact, déclencheur de déblocage, politique de persistance explicite                                                   |

L'inspecteur de bille doit sélectionner l'archétype plutôt que changer seulement
sa texture. Montrer les rayons physique/visuel et les états de simulation. Les
profils de contrôle, de caméra, de musique et de collision sont indépendants du
matériau décoratif. Ne pas réintroduire les caméras Marble Madness sur Hamsterball.

Représenter séparément LIMIT (franchissement descendant), BREAK (casse directe),
NODIZZY (durée), NOCONTROL et les contacts solides. Afficher les triangles sources
et les normales dans l'éditeur ; une simple boîte englobante ne suffit pas. Le
compteur d'absence de contact utilise le pas solveur 0,01 s, distinct des updates
logiques 11 ms et de la fréquence de rendu. Les petites chutes ne cassent pas
systématiquement. Tester aussi les contacts latéraux des tuyaux.

Le mode Test doit injecter temps et aléatoire, permettre pause/pas logique/reset,
et distinguer « mesuré dans le natif » de « adaptation du projet ». Prévoir un
sélecteur de difficulté avant d'activer les variantes Pipsqueak. Toute scène de
Test possède ses ressources, observateurs Havok et sources audio ; Stop les libère.

La musique MO3 décodée et les OGG Hamsterball sont disponibles uniquement via le
fournisseur local de développement. L'export public n'embarque ni leurs données,
ni les modèles/textures commerciaux, ni leur géométrie convertie en customMeshes.
Un document privé peut référencer un identifiant local ; un export partageable
doit utiliser des créations originales ou libres avec provenance vérifiée.

Complément du catalogue (30 novembre) : prévoir un panneau escamotable de proximité,
avec distances XZ/Y, décalage de départ, retour exponentiel et son unique ; séparer
son visuel d'un éventuel collider. Pour Swirl, l'entraînement explicite est distinct
du matériau/support physique afin d'éviter deux entraînements concurrents. L'outil
de diagnostic doit afficher les marges de contact et permettre de tester une
piscine dangereuse jusqu'au respawn, pas seulement vérifier l'entrée dans l'état.

Campagne (30 novembre) : prévoir un ordre explicite de parcours, une fin de
campagne sans boucle automatique, et la politique de transfert des scores/joueurs.
Le runtime ChaChaBall enchaîne déjà le catalogue disponible avec scores P1/P2 et
mode conservés ; un lancement direct de parcours est une nouvelle session.

Finalisation du 30 novembre : difficulté et déblocages sont des données de
progression (`chachaball.progress.v1`), pas des modifications destructives du
niveau source. Prévoir les variantes +5/−5 s, multiplicateur de points et filtres
d'acteurs, ainsi que les arènes séparées de l'ordre des courses. Le pont expose
les quatre phases natives et une pose initiale ; sa collision utilise le mesh,
pas une boîte débordante. Les MESH d'effets ont un décodeur distinct de MESHWORLD.

Complément du 30 novembre : le pont peut avoir un support analytique, indépendant
du mesh visuel, sans coque animée qui éjecte la bille. Exposer pente, empreinte,
rebond doux devant le bord et sortie latérale ; diagnostic pendant une montée.
Pour les arènes : palette appliquée aux modèles partagés, plateau SPINNY avec
accélération/inversion, plateformes de réapparition attachant un joueur, horloge
commune et points d'élimination. Prévoir le nombre de participants explicitement
(runtime actuel2P, original jusqu'à4). Personnages : profil d'apparence, nom du
jersey et présentation pure/seekable ; ombres et trajet d'intro distincts du jeu.

Cascade : garder un identifiant stable distinct de la position de campagne et du
nom de fichier original. Bumpers : surface nommée, vitesse horizontale multipliée
puis bornée en unités natives, flash court et son de contact. Pour une roue, ne
pas cumuler déplacement explicite du passager et vitesse angulaire d'un collider
Havok ; exposer le mode de déplacement sans impulsion et les surfaces EMBED.
Drapeaux : tissu animé et participation à la carte d'ombre distincts ; BADBALL
peut utiliser son mesh original8Ball avec l'échelle du collider.

### Tower Race — catapulte Hamsterball (début du portage)

Prévoir une entité distincte de la tapette à souris : contact E:CATAPULTBOTTOM,
pivot, attente50pas de11ms, attaque d'angle jusqu'à−45°, maintien puis retour.
Le modèle pur est isolé dans hamsterballTowerCatapult ; le transport de la bille,
l'impulsion et les sons restent à raccorder. L'éditeur devra distinguer le preset
natif vérifié des réglages libres ; ne pas remplacer ce comportement par une
collision qui éjecte la bille. Tower, ses trappes, masses, moulin et tourelles sont désormais jouables dans
la campagne ChaChaBall ; leurs équivalents exportables restent à créer dans
le futur éditeur.

## Deux modèles de jeu à deux joueurs

Le jeu original et l'éditeur doivent proposer un choix explicite
`rules.multiplayerMode`, indépendant du décor et de l'apparence de la bille :

- `sharedScrolling` : écran commun façon Marble Madness, cadrage et scrolling
  partagés ; les règles de retard/sortie de l'écran commun appartiennent à ce
  modèle. Le mode arcade conserve intégralement les règles du cœur émulé.
- `splitScreenVertical` : écran divisé en deux colonnes égales, J1 à gauche,
  J2 à droite, avec deux caméras indépendantes façon Hamsterball/ChaChaBall.
  Aucun décès, pénalité ou rattrapage forcé ne résulte de la distance entre les
  joueurs ou d'une sortie du cadrage de l'autre. Chutes, pièges, temps et GOAL
  restent soumis aux règles du parcours, séparément par joueur.

L'inspecteur affiche ce choix dans les règles multijoueur, avec aperçu 2P dans
le Play Test. Les courses ChaChaBall utilisent `splitScreenVertical` ; le mode
1P conserve une seule vue plein écran. Les arènes à caméra fixe commune sont
un contexte distinct des courses et conservent leur présentation dédiée.
Chaque vue adapte son rapport largeur/hauteur au redimensionnement, sans
modifier le gain des commandes. Une seule simulation fait avancer les deux
joueurs : dessiner deux caméras ne double jamais les mises à jour physiques.
Export/import doit préserver ce choix ; rejeter une valeur inconnue et définir
explicitement le défaut des documents anciens selon leur famille de règles.
La validation comprend séparation des joueurs, chute/respawn d'un seul joueur,
arrivée de chacun, redimensionnement et retour 2P→1P, sans fuite de caméra.
