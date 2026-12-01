# Hamsterball : mécanismes natifs vérifiés — 30 novembre 2026

Cette analyse remplace les approximations décrites dans l’audit du 29 novembre.
Elle concerne la copie locale de Michel, sans distribution de son exécutable,
de ses modèles, de ses textures ou de ses sons.

## Sources et méthode

- `Hamsterball/Hamsterball.exe`, PE32 x86, SHA-256
  `f1199122e65c954da81dd61212ed0c8eea914fdc04a600df2a100f8cff189eb6`.
- Chargeur ASPack à `0x5a2001`, décompression locale avec Unipacker 1.0.8,
  Unicorn 2.1.4 et Capstone 5.0.9 ; arrêt au point d’entrée `0x4cb47e`.
  Le passage initial à `0x401000` est un test du chargeur (`RET`), pas le véritable
  point d’entrée. Les tentatives précédentes ne tenaient pas compte de cela.
- Scripts et résultats d’analyse locaux : `/tmp/hb-unpack.py`,
  `/tmp/hb-memory.bin`, `/tmp/hb-imports.json`, `/tmp/hb-dis.py`,
  `/tmp/hb-native-trap-oracle.py`, `/tmp/hb-native-ai-oracle.py`.
  Aucun de ces dumps binaires n’est livré dans le dépôt.
- L’émulation de routines isolées utilise des positions et objets synthétiques :
  il s’agit d’une vérification du calcul natif, pas d’un test humain du jeu Windows.

## Horloge

L’initialisation à `0x42e67c..0x42e686` règle le rendu à 75 et les mises à jour
à 88. La boucle `0x47632f..0x476339` effectue la division entière `1000 / 88`,
soit **11 ms par mise à jour** ; `0x47646d..0x47649f` avance l’échéance avec cet
intervalle. Les constantes sont converties avec ce pas, indépendamment des images
BabylonJS. La simulation Havok du Remaster conserve son pas de 1/60 s.

## Tapettes

- Lecture des marqueurs à `0x41270b`, construction `0x43c080`, rotation Y
  `360 - marker.rotation.y` à `0x4127bb..0x4127c8` (degrés).
- Contact `N:MOUSETRAP` à `0x413a53..0x413d60` : le joueur reçoit une vitesse
  horizontale de norme 20, suivant sa vitesse courante, et une vitesse verticale
  de 15, en unités source par mise à jour. `Snap` est joué via le slot `+0x454`,
  chargé depuis `sounds\\snap` à `0x4303d9`.
- **Le modèle entier est projeté**, pas seulement son fil métallique.
  `0x43c190` ajoute la vitesse à la hauteur, retire 2 à la vitesse verticale et
  ajoute 20 degrés à la rotation X. Le contact initialise la vitesse à 50.
- À la mise à jour n, la hauteur vaut `n × (51 − n)` unités source, multipliées
  par 0,025 dans la scène. À n=51, la hauteur est nulle mais la rotation n’est
  pas réinitialisée : le test natif attend une hauteur négative. Le repos est
  rétabli à n=52, soit **0,572 s**.

Valeurs calculées par la routine x86 isolée et utilisées comme régression :

| Mise à jour | Hauteur source | Rotation X |
| ----------- | -------------- | ---------- |
| 1           | 50             | 20°        |
| 9           | 378            | 180°       |
| 25          | 650            | 500°       |
| 26          | 650            | 520°       |
| 50          | 50             | 1000°      |
| 51          | 0              | 1020°      |
| 52          | 0              | 0°         |

Le rendu utilise maintenant `MouseTrap.MESHWORLD` et ses textures locales,
avec l’orientation des marqueurs. Le contact est testé contre ses triangles
collidables, en excluant les groupes `NOCOLLIDE` ; la tapette n’active plus un
simple disque de rayon 1,15.

## Boule ennemie du niveau 2

Les décisions de `0x407887..0x407ccd` sont transposées dans
`hamsterballMechanics.ts`, sans appel à l’IA 68010 de Marble Madness :

- sélectionner le joueur actif le plus proche **de la boule ennemie**, pas du home ;
- utiliser la distance entière approchée de `0x465610`,
  `floor((246 × max(|dx|, |dz|) + 102 × min(|dx|, |dz|)) / 256)` ;
- poursuivre seulement si la distance au home est strictement inférieure à HOME
  et la distance au joueur strictement inférieure à CHASE ;
- sinon viser le home ; à moins de 220 unités source de celui-ci, viser un point
  sur un cercle de rayon 50, avec angle augmenté de 2° par mise à jour ;
- normaliser la direction en 3D puis transmettre seulement X/Z à l’accélération.

L’oracle x86 a confirmé notamment les directions `(0, 0, 1)` au home,
`(-0,92307693, 0, 0,38461539)` depuis X=3 sans joueur, `(-1, 0, 0)` depuis
X=8 et `(1, 0, 0)` pour la poursuite du joueur X=5 depuis X=4.

La boule possède maintenant un corps Havok de rayon 0,875, soumis à la gravité,
aux murs et aux contacts avec le joueur ; son initialisation conserve les
+5 unités source sur X/Z (`0x412445..0x41247e`). Elle ne suit plus une trajectoire
cinématique à Y constant et n’est plus arrêtée artificiellement au rayon HOME.

**Limite :** le solveur et l’amortissement restent ceux de notre adaptation Havok.
Ce travail vérifie les décisions de l’IA du niveau 2 avec un joueur de taille
normale ; il ne certifie pas l’équivalence du solveur physique complet de
Hamsterball, ses transformations de taille ou tous ses états de mort/respawn.

## Musique et effets

`prepare-hamsterball-music.py` décode le MO3 local avec libopenmpt 0.8.10 en
PCM stéréo 16 bits / 44,1 kHz. Les WAV et métadonnées restent dans le dossier
local ignoré `Hamsterball/Music/`. Aucun enregistrement ni synthèse mélodique
approximative n’est nécessaire.

| Parcours     | Catalogue original | Ordre | Boucle en secondes   |
| ------------ | ------------------ | ----- | -------------------- |
| Beginner     | Hamster Nation     | 0x50  | 0 → 23,52            |
| Intermediate | Gerbil Groove      | 0x26  | 13,32244898 → 53,312 |

Le début de Gerbil Groove est joué une seule fois, puis le lecteur boucle à
l’ordre natif 0x28. Les changements de niveau, arrêt et disposal invalident les
chargements en cours et arrêtent la source précédente. Aucun thème de remplacement
n’est joué si les fichiers locaux sont absents.

Les vrais fichiers `.ogg` sont conservés pour les effets. Le code natif confirme :

- `DROPIN`, `0x41359b..0x413610` : son DropIn, vitesse >2 unités source/update,
  délai de 50 mises à jour ;
- `PIPEBONK`, `0x413626..0x4137b1` : choix parmi PipeBump1/2/3, volume discret
  `0,25 + entier[0..4] / 5`, délai de 10 mises à jour ;
- `POPOUT`, `0x4137c2..0x41381a` : son Popout, délai de 50 mises à jour.

Ces événements sont désormais liés aux triangles des groupes correspondants et
aux délais par joueur ; un choc ordinaire ne choisit plus un bruit de tuyau.
L’aléatoire est injecté pour les tests. La séquence du générateur aléatoire natif
n’est pas reproduite bit à bit, et le mix spatial original n’est pas certifié.

## Préparation locale

```sh
# Outil hors dépendances du jeu ; le navigateur ne charge pas libopenmpt.
brew install libopenmpt
python3 scripts/prepare-hamsterball-music.py
npm run dev
```

Le filtre Vite protège uniquement le dossier d’assets à la racine : son ancienne
forme, insensible à la casse, bloquait également `src/remaster/hamsterball/`.
La règle Git est maintenant `/Hamsterball/` pour conserver les sources TypeScript.
Les assets et les routes de préparation restent absents du build de production.

## Chutes et niveau 3 — correction du 30 novembre

L'analyse précédente limitait les chutes à E:LIMIT/E:BREAK et déclenchait la casse
immédiatement. Elle était incomplète. Le code commun possède un compteur de temps
sans contact `body+0xc74` (0x463016), remis à zéro au contact (0x463074), transporté
par les événements type 5. Le seuil lu à 0x40596b vaut 1 ; il arme le drapeau de chute fatale
+0x2e9, sans destruction immédiate en plein vol (correction du1er décembre). Le solveur
avance par 0,01 s à une cadence logique de 11 ms. Les seuils intermédiaires et
NODIZZY déterminent l'étourdissement à l'atterrissage. Les contacts Havok réels
remplacent l'ancienne détection approximative par vitesse verticale.

E:LIMIT (0x412fca) arme l'état invalide ; E:BREAK (0x413060) appelle immédiatement
la destruction. La méthode commune 0x409350 sélectionne BallBreak (chargé à
0x43038e). LIMIT n'est plus une casse immédiate lors d'un bref franchissement.
Les sous-états natifs complets et les particularités du solveur restent à comparer.

L'[audit détaillé de Dizzy Race](hamsterball-level3-audit.md) contient l'inventaire
des marqueurs, les adresses, les timings, les résultats des oracles x86 exécutés,
les raccordements et les limites restantes. Ne pas assimiler cet audit à une
validation humaine de la partie Windows.

## Taches de goudron : vérification complémentaire — 30 novembre, publication

Le callback Gluebie crée trois points de revêtement par entrée de contact
(0x415c1f..0x415f2e), limite la liste à30 (0x415ea5), initialise chaque compteur
à6 et le drapeau de zone basse à0 (0x415c3e/0x415c45). Leur position est une
normale aléatoire normalisée sur la coque, pas une tache attachée à la caméra.

La mise à jour 0x4041d0..0x404316 transforme ces points avec la matrice de la bille,
puis compare leur hauteur à centreY−rayon/2. Le compteur décroît seulement à
l'entrée dans cette zone basse : le drapeau empêche une décrémentation répétée
pendant qu'on y reste. Au retour dans la partie haute, le drapeau est réarmé.
Le point est retiré quand le compteur atteint zéro (0x4042eb..0x404305).
Ce mécanisme dépend du roulement, pas d'une durée fixe de quelques secondes.

Oracle local `/tmp/hb-native-tar-patch-oracle.py`, Unicorn exécutant réellement
0x4042bb..0x404316 avec rayon25 et positions synthétiques : compteur6 →5 au
premier passage bas, reste5 pendant le maintien bas, reste5 en haut, puis4 au
passage bas suivant. Ce résultat valide les instructions isolées, pas une
observation vidéo ni une partie humaine Windows.

**État historique avant la correction du1er décembre** : le remake affichait Sphere+Tar seulement
lorsque hamsterballSticky est vrai. Il faut une liste de taches persistantes,
leur rotation avec la coque et leur retrait selon les passages bas natifs,
avec tests déterministes et vérification Chrome. Cette lacune est corrigée dans la section suivante.

## Drapeaux, alpha et bumpers Cascade — 1er décembre 2026

Analyse locale de l'exécutable décompressé, sans nouvelle partie Windows :

- `0x479980` initialise le tissu : largeur100, hauteur75, amplitude20, dix bandes.
  `0x479bf0` produit sinus/cosinus selon `(u*360-phase)*1.5` ;
  `0x479d54/0x479e40` conserve la longueur des segments. Phase+5° par update
  à `0x40fbee` (11ms). Dimensions scène2,5×1,875, amplitude0,5.
- Les marqueurs FLAG placent le haut du tissu ; les mâts existent déjà dans les
  triangles du niveau. Retrait du cylindre supplémentaire et rotations des
  marqueurs appliquées. Phase initiale déterministe commune dans le remake ;
  l'original initialise une phase aléatoire. Pas d'identité image par image.
- Les panneaux gris Cascade portent une diffuse avec alpha0. Leur collision
  reste native mais leur rendu est supprimé. Les bumpers N:BUMPER1..6 sont noirs
  opaques, sans éclaircissement minimal artificiel.
- `0x41dd50` et sa suite appliquent l'impulsion, jouent Bumper et posent le flash1.
  `0x41dec0..0x41e10c` retire0,05 par update ; `0x41e110..0x41e280` dessine une
  surcouche blanche avec cet alpha. Le remake interpole sa diffuse noir→blanc,
  approximation éclairée de la surcouche, sans modifier l'impulsion existante.
- Pour l'ombre sur l'arche de fin Dizzy, projection orientée depuis la position
  de lumière MESHWORLD vers le joueur. C'est une approximation directionnelle
  locale ; le pipeline exact de projection Windows n'a pas été reproduit.
  Chrome vérifie par captures A/B que le tissu seul modifie les pixels de la
  paroi verticale gauche quand l'onde évolue, indépendamment des ombres des mâts.

Traces locales : `/tmp/hb-flag-ctor.txt`, `/tmp/hb-flag-animation.txt`,
`/tmp/hb-flag-phase.txt`, `/tmp/hb-bumper-verified.txt`,
`/tmp/hb-bumper-render.txt`. Aucun exécutable ni dump ajouté au dépôt.

## Chutes finales et couleurs — 1er décembre 2026, seconde correction

`0x40596b..0x405993` compare le temps sans contact à1 puis arme +0x2e9.
`0x404dd5..0x404e42` consomme ce drapeau au contact. La mise à jour en vol
continue : +0x2e8 n'est posé qu'après un test de sortie du cadre à
`0x4059fd..0x405a6f`. Le remake confondait armement et casse immédiate.
Il conserve désormais la bille physique active et coupe les contrôles après
armement ; casse au contact avec le sol, ou E:BREAK immédiat.

Autre erreur : limitMinY servait de plan de mort global. Cascade : LIMIT−40,614,
GOAL−39,329, fond géométrique−120,977. Dizzy : LIMIT−141,141,
GOAL−140,687, fond−254,271. La marge de1,5 faisait disparaître la bille presque
immédiatement sous les deux plateformes. Le secours hors niveau utilise désormais
le plus bas de LIMIT et courseBounds.minY, puis la marge1,5. C'est une adaptation
indépendante de la caméra ; le test natif exact de sortie du cadre reste absent.
Les LIMIT locaux continuent d'armer la chute et E:BREAK conserve son effet.
L’arène conserve son seuil LIMIT d’élimination, distinct du fond des courses.

Rendu : suppression de la teinte rose/violet des murs (facteurs0,72/0,62/0,78),
éclairage ambiant neutre0,75, soleil neutre0,55. Valeurs de présentation ajustées
sur la référence de Michel, pas constantes extraites du moteur Windows.
Michel demande ensuite d'abandonner la recherche de correspondance des ombres
de drapeaux sur le pont : aucune reproduction plus poussée n'est poursuivie.

## Traces de goudron : durée et correction — 1er décembre 2026

La classe0x45c400 initialise hold à200+random(100) et size à(50+random(50))/100.
0x45c570 décrémente hold à chaque update, puis augmente sink de0,1 (double,
stockagefloat32) dès hold≤0 ; retrait lorsque sink>size×10. Calcul reproduit avec
arrondisfloat32 : extrêmes250 et397updates, soit **2,750 à4,367secondes** à11ms.
L'attente avant enfoncement est environ2,20..3,29s. Ce sont les traces au sol,
indépendantes des six passages bas des taches sur la coque, dont la durée n'est
pas fixe et devient indéfinie à l'arrêt.
0x4043c1..404625 crée une trace avec probabilité1/5/update lorsqu'une tache est
basse, vitesse source>5 et surface proche sous la bille. L'adaptation utilise le
contact Havok grounded pour cette proximité ; le rayoncast natif est absent.

hamsterballTar implémente accumulation3/contact, cap30, six entrées basses,
rotation, traces temporaires et reset. Le quaternion est aussi celui du rig,
pour que la salissure reste sur la coque. Sphere+Tar.MESH et TarSplotch natifs
sont réutilisés ; TarBubble.MESH/TarBlot au sol, facteur de taille×0,35 et translation
vers le bas de0,1source/update après attente, pool limité256 créé à la demande. Pas de minuterie en secondes inventée pour les taches sur la bille.

Preuves nouvelles : `/tmp/hb-tar-full-update.txt`, `/tmp/hb-tar-trace-class.txt`.
La tentative Unicorn de la classe complète a échoué avec exit132 : durée tirée
du désassemblage et d'un calculfloat32, pas de cette tentative d'exécution ni
d'une mesure vidéo. Le précédent oracle des six passages bas reste distinct.

À la demande suivante de Michel, les changements de chute et de couleurs de la
section précédente ont été annulés. Les ombres de drapeaux sur le pont ne font
plus l'objet d'une recherche de correspondance avec Windows.
