# Tower Race — début du portage, 1er décembre 2026

La version publiée conserve quatre parcours. Tower Race est le cinquième dans
RaceData.xml, après Dizzy, mais son terrain se nomme Level4.MESHWORLD. L'identifiant
interne4 appartient déjà à Cascade ; réserver5 au futur parcours et à sa musique.
Tower est désormais sélectionnable directement comme « aperçu en cours » en1P/2P.
La campagne conserve ses quatre parcours terminés ; les mécanismes manquants
empêchent encore de considérer Tower comme un parcours complet.

## Données originales et premier aperçu

RaceData.xml : temps35s, par35s, bronze59,2/silver47,8/gold40/weasel36,5 ; CAM0,03.
Le parseur existant charge24356sommets,11810triangles (surfaces invisibles incluses),
132marqueurs,14drapeaux et93points sûrs. Le terrain descend jusqu'à−154,183 ;
le GOAL est à−78,235. Un aperçu Chrome du terrain et des drapeaux est inspecté
localement : `/tmp/chachaball-tower-first-overview.png` (brouillard désactivé pour
cette vue d'audit uniquement). Ce n'est pas une partie complète : accessoires,
collisions spécifiques et comportements ne sont pas encore reliés.

Jukebox.xml associe Tower à **Happy Rush**, ordre0x2F pour le morceau et sa boucle.
`python3 scripts/prepare-hamsterball-music.py --song level5` prépare uniquement
les WAV/JSON locaux correspondants avec libopenmpt. Exécution réussie :
boucle0..50,496s à44100Hz stéréo. Les quatre morceaux existants sont préservés.
Aucun audio supplémentaire publié ni ajouté à Git.

## Mécanismes repérés dans le chargeur Windows

| Marqueur               | Ressource originale                                  | Première référence vérifiée           |
| ---------------------- | ---------------------------------------------------- | ------------------------------------- |
| CATAPULT               | Level4-Catapult ; E:CATAPULTBOTTOM dans ce sous-mesh | constructeur0x43d340, liaison0x4177d6 |
| DRAWBRIDGE             | Level4-Drawbridge, YellowLink                        | constructeur0x43dcc0 à0x417943        |
| MACE / MACE01 / MACE02 | Level4-Mace                                          | constructeur0x43e410 à0x417887        |
| WINDMILL               | Level4-Windmill                                      | montage0x41799c..417abe               |
| TRAPDOOR               | Level4-Trapdoor1/2, groupes N:TRAPDOOR               | constructeur0x43d850 à0x417af6        |
| CHOMPER                | Meshes/Chomper                                       | position copiée à0x417bad, Y−20source |
| TURRET*                | Level4-Turret                                        | classe de base0x471880 à0x417c32      |

Le terrain contient aussi E:SAFESWITCH(A/B), E:MACETRIGGER, E:TRAJECTORY<X>5,
E:OPENSESAME, E:BITE, E:JUMP, E:ACTION(ONCE/SCORE5000), DROPIN/POPOUT,
NODIZZY100/200/300 et le passage SECRET/SECRETUNLOCK. BADBALL est présent.
Ne pas supposer que le pont-levis ou les catapultes suivent le cycle du niveau2.

## Premier mécanisme porté : catapulte raccordée

`hamsterballTowerCatapult.ts` reproduit le cycle et le transport explicite :

- E:CATAPULTBOTTOM capture la bille et attend50updates ; DropInShort.ogg.
- Premier mouvement à l'update51 : angle0→−0,25 puis×1,5, soit−0,375°.
- Multiplicationfloat32×1,5 par update et limite−45° (0x43d4ee..43d51e).
- La position du centre de la bille tourne autour du pivot de1,25fois le delta
  angulaire (0x43d538..43d615). Le corps est temporairement animé pour empêcher
  la collision du mesh mobile de produire une impulsion parasite.
- À l'update63, vitesse de17unités source par update dans la direction
  normalisée(0,1,−1), convertie avec0,025/0,011. Le champ1104 contient17 ;
  la variante1100 utilise25 et(0,2,−1), testée dans le helper mais non activée
  pour cette catapulte. La bille redevient dynamique.
- Le son de mouvement est **Catapult.ogg**, ressource+0x490 du chargeur0x430550,
  distinct de Snap.ogg des tapettes.
- Maintien50updates, décrémenté dès le lancement ; retour+1°/update,
  premier retour112, repos156. Pose et capture sont purgées au reset.

Quatre tests purs et une régression de simulation couvrent le cycle, les vitesses,
la capture1P/2P, les sons uniques et le reset. Une régression Chrome avec les vrais
meshes Tower et Havok vérifie immobilité pendant l'attente, libération, vitesse,
pose et nettoyage. Le niveau complet n'est pas encore traversable/testé.

## Pont-levis, trappes, moulin et masses — intégration suivante

`hamsterballTowerMechanisms.ts` porte les états natifs sans dépendance BabylonJS.
La simulation possède ces états et leurs déclencheurs ; les angles publiés dans
le snapshot commandent le rendu et Havok. Les géométries d'origine remplacent
leur pose sans vitesse angulaire synthétique. Le tablier du pont reçoit aussi
le support analytique déjà utilisé pour les ponts : aucune impulsion parasite.

- **Pont-levis** : initialement vertical, progression0 à la construction
  (`0x43dd27`), OPENSESAME la porte à1 (`0x417e89..0x417ed5`). Chaque update
  multiplie la progression par1,25 jusqu'à90 ; rotationZ =90−progression.
  Le premier mouvement publié est donc88,75°, arrivée à plat en21updates.
  BridgeSlam est émis une seule fois à l'arrivée (`0x43e010..0x43e0e8`).
  Pas de cycle automatique emprunté au pont d'Intermediate.
- **Chaînes** : les marqueurs Chain1/2Bridge tournent avec le tablier ;
  Chain1/2Wall restent fixes. `createTowerBridgeChains` réutilise le mesh original
  YellowLink.MESH en anneaux face caméra, espacés de0,5unité monde (20source),
  par clones partageant géométrie/matériaux. La scène possède toutes les ressources.
- **Trappes** : deux sous-meshes, pivots décalés de−/+47,5source surZ
  (−/+1,1875monde), rotationX opposée. Toucher N:TRAPDOOR rafraîchit un compteur
  commun de10updates ; départ0,25 puis×1,25 jusqu'à80°, retour1°/update sans
  contact (`0x43da20..0x43dad1`, contact `0x417ede..0x418006`). Trapdoor.ogg
  n'est relancé que si le compteur est nul et l'angle inférieur à10°.
- **Moulin** : phase initiale entière aléatoire0..359°, injectée pour les tests ;
  rotationX de0,5°/update en Pipsqueak et1° dans les deux autres difficultés
  (`0x4181e6..0x41820c`). Whoosh.ogg lorsque l'angle tronqué modulo90 vaut45
  (`0x418212..0x418262`, conversion native0x4d9e74). En Pipsqueak, le test natif
  peut donc être vrai sur deux updates consécutifs ; aucun lissage inventé.
- **Masses** : absentes en Pipsqueak (`0x41784f`). MACETRIGGER active les trois
  (`0x41803a..0x4180db`). La masse du milieu démarre à progression80 et attend50
  updates (`0x4178cc`). Les autres partent de0 ; progression initiale0,05, puis
  ×1,15 en float32 jusqu'à80, maintien aléatoire30..69updates, retour1°/update,
  maintien10..29updates (`0x43e640..0x43eb3a`). RotationZ =90−progression ; Clink.ogg
  à la fin de la descente. Le contact avec le corps pendant la phase descendante
  provoque le shatter natif (`0x41815e..0x418174`), avec le respawn existant.
  Les effets secondaires de débris au sol du BREAKER restent à comparer.

Sons vérifiés dans le chargeur : Trapdoor+0x494, Clink+0x49c, Whoosh+0x4a0
(`0x430569..0x4305bf`). Les WAV de musique et la cadence du jeu sont inchangés.
Reset rétablit pont vertical, trappes fermées, phase initiale du moulin et masses
inactives avec décalage central. Les deux joueurs peuvent déclencher ces mécanismes.

Tests purs, régressions de simulation et Chrome avec vrais meshes/Havok :
passage sur le pont abaissé, chaînes attachées, chute au travers des deux trappes,
angles du moulin, activation/décalage et contact mortel des masses. Vues inspectées :
`/tmp/tower-drawbridge-raised.png` et `/tmp/tower-drawbridge-lowered.png`.
La téléportation de test à travers le niveau traversait artificiellement LIMIT :
les régressions partent désormais au voisinage des mécanismes pour tester leur
comportement réel. Aucune règle de chute du produit modifiée pour faire passer le test.

## Chomper et tours fixes — intégration suivante

`hamsterballTowerChomper.ts` porte le cycle au pas natif11ms :

- Ouverture :0,25 puis×1,2 en float32 jusqu'à dépasser25°, puis maintien25updates
  et décalage vertical50source. Le coefficient double1,2 est vérifié à0x4f9550.
- Fermeture : Chomp.ogg au début, angle×0,5 jusqu'à moins de1°, soit cinq updates.
- Une fermeture sur deux repart immédiatement ; l'autre attend100..199updates,
  avec descente du décalage vertical de2source par update jusqu'à zéro.
- Phase du flottement :+3° à chaque update, sinus d'amplitude10source.
- BITE remet l'état à l'ouverture avec25° à chaque contact. Tant que la bille
  touche ce déclencheur, la bouche reste ouverte et le son ne se répète pas.
  La requête tient compte de la marge de repos Havok de0,03unité, comme les
  autres contacts de surface. Les deux joueurs peuvent maintenir l'ouverture.

Références : callback0x41802a, cycle0x41833d..0x418585, son+0x4a4 chargé à0x4305cd.
Le rendu0x41863d..0x4188e4 dessine Chomper.MESH deux fois : échelle1,15,
rotationZ négative, seconde copie tournée de180° autour deY et déplacée de−35
source surX. Le marqueur est abaissé de20source. Les hauteurs50source et le
sinus10source sont convertis avec0,025. `createTowerChomper` partage géométrie
et matériaux entre les deux copies ; la scène possède et libère tout.
Le MESH est un objet de rendu natif : aucun collider ni contact mortel inventé.
Les matériaux blancs et roses émissifs viennent du fichier, sans texture manquante.

Les **tourelles sont des tours fixes du château**, pas des canons. Le chargeur
0x417bf5..0x417d3c instancie Level4-Turret.MESHWORLD avec la classe géométrique de
base0x471880 et sa collision. Aucun état de tir ou projectile n'est enregistré.
La comparaison de préfixeTURRET active **sept** marqueurs ; XTURRET07 reste exclu.
L'inventaire brut en compte huit en incluant cette balise désactivée. Le nouveau
`markerMatch: 'prefix'` reproduit ce choix ; les autres accessoires gardent leur
correspondance exacte. Le terrain gagne2702sommets, soit7×386.

Tests : cycles purs, BITE par P2, reprise/son après départ, reset, absence dans les
parcours sans marqueur, partage/dispose des ressources avec NullEngine. Chrome
réel : transforms des deux copies, asset Chomp décodé, maintien/ouverture/
fermeture, sept tours fusionnées et arrêt d'une bille contre le vrai mur d'une
tour. Captures inspectées : `/tmp/tower-chomper-open.png`,
`/tmp/tower-chomper-reset.png` et `/tmp/chachaball-tower-menu-1P.png`.
La fixture BITE compense la surélévation standard0,35 du spawn ; elle place
réellement la bille sur le plan au lieu de la figer au-dessus du déclencheur.

## Checkpoints et actions spécifiques

`hamsterballTowerTriggers.ts` décode les tags des groupes originaux. Les contacts
Tower réutilisent les triangles sources, avec marge de repos Havok0,03.

- **SAFESWITCH(A/B)** : suffixe parenthésé conservé par joueur ; candidats de
  respawn limités aux SAFESPOT/SAFEPOS du même groupe. Un switch sans suffixe
  restaure la recherche non restreinte. Le switch sélectionne immédiatement un
  point du groupe, même si ce point dépasse le rayon de mise à jour ordinaire,
  afin qu'une chute juste après le switch ne renvoie pas vers l'ancienne branche.
  Le portage garde son résolveur de proximité existant ; ce n'est pas une copie
  intégrale des deux recherches natives de respawn.
  Références :0x412f79..0x412fc8 et0x407f02..0x408177.
- **ACTION ONCE/SCORE5000** :5000points en Normal,2500 en Pipsqueak,10000 en
  Frenzied. Consommation par joueur et groupe source, conservée après une mort,
  réarmée au redémarrage du parcours. Affichage du bonus pendant200updates.
  Référence : liste de joueur+32c,0x4131e6..0x413339.
- **TRAJECTORY<X>5</X>** : remplace tout le vecteur vitesse par(5,0,0)source,
  soit(11,3636…,0,0)monde/seconde. Les composantes absentes sont nulles ; elles
  ne conservent pas la vitesse précédente. Référence :0x4133a9..0x413491.
- **JUMP** : son Fwing, fenêtre de contrôle10updates et protection contre dizzy
  portée à200updates au minimum, avec cooldown10updates. Le code natif ne fixe
  aucune vitesse verticale dans ce callback ; aucun saut artificiel ajouté.
  La réduction native du facteur de commande à0,002 pendant une update est
  couverte par le blocage de commande de cette fenêtre dans l'adaptateur.
  Références :0x4130a2..0x413134, facteur0x4061d1 et reset0x403f07.

Tests : groupes distincts P1/P2 et switch vers un point distant, bonus unique des
deux joueurs, trajectoire et cadence du son ; Chrome avec vrais portails SCORE,
TRAJECTORY et JUMP et vrai backend Havok. GOAL Tower est ajouté à la régression
commune : support de la bille, arrivée et changement de couleur.

## Secret Tower séparé de Dizzy

Les trois SECRET et SECRETUNLOCK utilisent les modèles natifs déjà portés pour
Dizzy. Détection, apparition progressive, tuile/cadenas et son Unlock restent
communs. Le flag de Tower est sauvegardé séparément dans le stockage v1 compatible
(`towerArenaUnlocked` optionnel), suivant les flags distincts de0x428c70.
Débloquer Tower ne débloque pas Dizzy et réciproquement. Le message précise que
**Tower Arena reste à porter**, sans afficher un mode d'arène factice dans le menu.
La progression persiste après rechargement ; Pipsqueak garde les secrets retirés
selon la règle native déjà établie.

## Prochaine action concrète

1. Porter Tower Arena : analyser ses cycles propres de masses/catapulte et les
   raccorder aux règles d'arène communes avant d'activer son entrée de menu.
2. Comparer les effets secondaires BREAKER des masses si une différence est
   signalée ; les mécanismes de parcours et le secret sont déjà raccordés.
3. Poursuivre le parcours suivant. Tower est intégré à la campagne après la
   validation humaine de Michel ; aucun déploiement nouveau à cette étape.

Sources : installation locale, désassemblage du dump déjà préparé ; traces
`/tmp/hb-tower-setup.txt`, `/tmp/hb-tower-loader.txt`,
`/tmp/hb-tower-catapult-motion.txt`, `/tmp/hb-tower-catapult-trigger.txt`.
Aucun dump ni mesh original supplémentaire ajouté au dépôt. Pas de nouvelle
partie Windows observée pour Tower ; les comportements décrits proviennent
du code natif et des essais du portage, pas d’une traversée Windows chronométrée.

## Tuyau vertical et chute dans Chomper — 1er décembre 2026

Le DROPIN centré en(108,54237;−32,61862;−50,44142) conduit au POPOUT
surZ=−52,70353. Le blocage signalé est reproduit au fond du coude, vers
(108,51;−41,98;−51,12). Une poussée permet de sortir : ce n'est pas un mur
étanche. Le frottement du collider générique amortit la bille avant la sortie.
Un collider glissant pour le corps complet du tuyau corrige le passage, sans
force ajoutée ni téléportation. Identification géométrique par les deux ports,
pas par un index de batch ou une coordonnée Tower codés en dur. Une enveloppe
limitée autour des ports exclut les groupes fusionnant tuyaux et grands morceaux
de terrain, notamment Intermediate. Chrome/Havok
vérifie l'entrée et la sortie sans commande à30/60/120Hz et garde la régression
du tuyau Intermediate.

Nouvelle vérification du callback original0x41802a..0x41803a : E:BITE écrit
uniquement le stage0 et l'angle25° du Chomper. Le cycle0x41833d..0x418585 ferme
les mâchoires avec Chomp après le départ du contact. Le test Chrome fait
maintenant réellement tomber la bille dans la bouche et vérifie la fermeture
et le son, en plus du départ latéral déjà couvert. Aucune animation spécifique
de la bille n'est établie par ce callback ; ne pas inventer d'aspiration ou de
capture. L'analyse complémentaire ci-dessous vérifie maintenant le callback complet,
y compris le traitement commun, et précise ce résultat sans dépendre d'une vidéo.

## Chomper : analyse x86 complémentaire sans vidéo — 1er décembre 2026

### Résultat

**Dans Tower, l'effet d'engloutissement repose sur les mâchoires animées et le son,
sans état spécial de capture, aspiration, écrasement ou rétrécissement de la bille
commandé par BITE.** La bille continue sa chute ; les routines communes traitent
ensuite sa disparition et sa réapparition. Ce résultat concerne le Chomper rose
de Tower, pas tous les monstres ou pièges du jeu.

### Vérification du chemin de contact complet

Exécution locale des instructions originales dans Unicorn x86 : entrée
`0x417d80`, événement synthétique E:BITE, poursuite réelle dans le callback
commun `0x412e10`, retour jusqu'à l'appelant. Seuls les wrappers de comparaison
de chaînes dépendant de Windows (`0x4d90fe` et `0x4d9167`) sont remplacés par des
comparaisons exactes/prefixes des mêmes chaînes ASCII. Aucun appel de gameplay
n'est remplacé dans ce chemin. Le bloc mémoire de4096octets de la bille est
initialisé avec des octets témoins puis comparé intégralement après retour.

Résultat : **mémoire de la bille inchangée**, deux écritures dans l'état Tower :

| Instruction | Champ Tower | Valeur      | Sens                  |
| ----------- | ----------- | ----------- | --------------------- |
| 0x41802a    | +0x439c     | 0           | Repartir en ouverture |
| 0x418030    | +0x4394     | 25,0float32 | Angle des mâchoires   |

Le callback commun vérifie notamment LIMIT, BREAK, JUMP, ACTION, TRAJECTORY et
les sons de tuyaux, mais aucun de ces noms ne correspond à BITE. Il n'ajoute
aucune écriture sur la bille pour cet événement. Le callback Tower se termine
par cet appel commun à `0x4181a7`. Son hook de destruction de joueur dans la
vtable (`+0x78`) pointe sur le no-op `0x45fa90`, sans effet Chomper ajouté après
la casse normale.

### Délais mesurés dans les instructions originales

Un second oracle exécute `0x41833d..0x41858b`, donc les calculs float32 et les
branches du cycle original. La branche sonore `0x418400` est enregistrée, puis
seule sa préparation/appel de périphérique audio est sautée. Le générateur est
initialisé pour choisir la reprise immédiate après fermeture ; ce choix ne
change ni le maintien ni la fermeture mesurés.

Après dix contacts successifs, chaque update conserve25°, stage1, attente25,
élévation50source, sans Chomp. Après la dernière update avec contact :

| Updates sans contact | Temps logique | Résultat                                   |
| -------------------- | ------------- | ------------------------------------------ |
| 1..24                | 0,011..0,264s | Bouche maintenue à25°, attente24..1        |
| 25                   | 0,275s        | Début de fermeture, déclenchement de Chomp |
| 26..29               | 0,286..0,319s | 12,5°→6,25°→3,125°→1,5625°                 |
| 30                   | 0,330s        | Angle0°, fermeture complète                |

Ces temps sont relatifs à la dernière update de contact traitée, avec le pas
natif11ms. Le flottement sinusoidal et la montée/descente appartiennent au
monstre ; aucune transformation de la bille n'est faite par ce cycle.
Le nouveau test unitaire conserve cette trace mesurée comme régression du portage.

### Chute commune et autre événement SWALLOW

Le joueur normal conserve le traitement commun : temps sans contact→armement
de +0x2e9 (`0x40596b..0x405993`), test de projection hors cadre→+0x2e8
(`0x40599f..0x405a6f`), ou casse au contact après armement
(`0x404dd5..0x404e42`). Le gestionnaire commun lit +0x2e8 et appelle
`0x407cd0` pour réinitialiser/réapparaitre (`0x4101cf..0x41020b` et
`0x41028f..0x4102ab`). Cela n'est pas une nouvelle séquence Chomper.

Il existe réellement un événement **E:SWALLOW**, mais dans **Odd Race,
Level6.MESHWORLD**, pas dans Tower : `0x41a29d..0x41a2af` arme directement
+0x2e8 du joueur. Inventaire de tous les MESHWORLD locaux : seul Level4 porte
E:BITE et seul Level6 porte E:SWALLOW. Transposer SWALLOW à Chomper ajouterait
un comportement que son code ne demande pas.

### Provenance et limites

- Exécutable local Hamsterball.exe, SHA-256 :
  `f1199122e65c954da81dd61212ed0c8eea914fdc04a600df2a100f8cff189eb6`.
- Dump déjà préparé, base virtuelle0x400000, SHA-256 :
  `e7ee75d52c1cbff6085147a1d9e71406e35e6a4e247e100b2c2d492675a99fb1`.
- Traces locales : `/tmp/chomper-native-full-bite-oracle.py` et son JSON,
  `/tmp/chomper-native-cycle-oracle.py` et son JSON,
  `/tmp/chomper-generic-contact.txt`, `/tmp/chomper-player-removal.txt`.
- Unicorn termine avec le signal132 dans le sandbox ; exécution réussie hors
  sandbox, uniquement sur le dump local et les objets synthétiques en mémoire.
- Ce sont des instructions x86 exécutées sur des données synthétiques et un
  désassemblage du chemin commun, pas une partie Windows ni une mesure vidéo.
  Aucune identité de trajectoire Havok/solveur original n'est affirmée.
- Aucun dump, exécutable ou nouvel asset original ajouté au dépôt. Le comportement
  du jeu n'a pas été modifié dans cette étape : tests de concordance et audit.

## Cadrage Chomper demandé par Michel — 1er décembre 2026

Le suivi vertical intégral révélait la bille sous le monstre et annulait l'effet
d'engloutissement. La présentation conserve désormais le focus à la hauteur du
rectangle E:BITE quand le joueur suivi le traverse vers le bas. Le test du
segment évite de manquer l'entrée à faible cadence. Le focus est maintenu même
si la bille dérive hors de l'aplomb de la bouche pendant sa chute. Le look-ahead
revient vers zéro. Reprise au respawn, à GOAL, au changement de joueur ou retour
au-dessus de l'entrée ; reset pendant l'introduction.

Ce choix est une adaptation de caméra demandée par Michel, **pas une nouvelle
règle native de mort et pas un raccourcissement de la chute**. La bille continue
physiquement en contrebas et les mâchoires/Chomp gardent leurs délais. Chrome
réel à30/60/120Hz vérifie la chute physique de plus de3unités, le cadrage retenu,
la fermeture/son, la reprise au respawn et le suivi normal d'une autre chute.
Capture inspectée : `/tmp/tower-mouth-camera-60.png`, bouche cadrée et bille
invisible en contrebas. Le ressenti complet reste à valider par Michel.

## Mur du moulin et reconstruction après une chute — 1er décembre 2026

Le POPOUT voisin du moulin est borné enX96,860..99,497,
Y−44,042..−39,836,Z−79,275..−78,925. La chambre de collision anciennement élargie
de2,6unités sur chaque axe horizontal supprimait aussi un morceau de la façade
courbe du moulin, vers(101,293;−41,016;−77,310). Son collider est maintenant
préservé : Tower conserve la profondeur pour le coude, mais la marge latérale
reste au rayon+0,03 autour du portail. Cette restriction est activée par le
marqueur WINDMILL ; Intermediate conserve sa chambre large requise par son
coude. Les tuyaux Tower restent traversables. Régression Havok contre la vraie
façade, dans les deux sens, sans laisser les pales mobiles masquer le résultat.

Le retour après mort masquait le rig entier pendant0,55s. De plus, l'effet de
reconstruction existant recevait `animTime`, le temps global : son plafond de
45updates le désactivait définitivement après45s de niveau. Il reçoit maintenant
un compteur local à chaque respawn, dérivé du facteur de croissance de la bille.

Vérification native complémentaire : `0x408ba3..0x408baa` initialise le drapeau
joueur+0x2f9 à1 et le facteur+0x2fc à0 au retour au point sûr.
`0x4046b3..0x4046f9` ajoute0,01float32 par update et libère le drapeau lorsque le
résultat dépasse1. Oracle x86 réellement exécuté :

| Update de reconstruction | Facteur original | Drapeau de croissance |
| ------------------------ | ---------------- | --------------------- |
| 1                        | 0,009999999776   | 1                     |
| 25                       | 0,250000029802   | 1                     |
| 50                       | 0,499999791384   | 1                     |
| 100                      | 0,999999344349   | 1                     |
| 101                      | 1                | 0                     |

Le portage conserve ces valeurs et les101updates=1,111s. La scène laisse le rig
visible pendant la croissance et remet son échelle à1 à la fin/au reset.
L'effet de fragments existant accompagne la reconstruction ; son aspect n'est
pas présenté comme une extraction native. Physique de chute, délai de mort et
plateformes de réapparition de l'arène inchangés.

Sources locales : `/tmp/hamsterball-respawn-native-oracle.py` et son JSON,
exécution Unicorn hors sandbox du bloc natif sur un joueur synthétique,
sans substitution d'instruction dans ce bloc. Ce n'est pas une partie Windows.
Captures P1/P2 tardives : `/tmp/tower-void-respawn-p1.png`,
`/tmp/tower-void-respawn-p2.png`, inspectées. Aucun asset original ajouté.

## Promotion de Tower dans la campagne — 1er décembre 2026

Michel valide la traversée et demande l'intégration. Catalogue de campagne
1/4/2/3/5, menus identiques sans doublon Tower ni mention aperçu. Les transitions
existantes conservent les scores, le mode1P/2P et la réserve de temps de Dizzy
vers Tower ; après GOAL Tower, retour au titre automatique ou accéléré par Space.
Les durées restent45/40/35s selon difficulté, avant réserve de campagne.

Le secret est déjà fonctionnel : trois SECRET et un SECRETUNLOCK dans Level4,
avec sauvegarde `towerArenaUnlocked` distincte de Dizzy. Il est absent en
Pipsqueak selon le filtre natif. L'arène associée existe bien dans l'original :

- Nom original TOWER ARENA à0x50e91c, utilisé à0x424c1e ; classe identifiée
  « RumbleBoard (Tower Arena) » à0x424c0a ; musique « Happy Rush » à0x424c14.
- Chargeur0x424e72..0x424e79 : fichier levels/arena-tower, correspondant au
  fichier local Arena-Tower.MESHWORLD.
- Inventaire de ce monde : quatre marqueurs MACE, une CATAPULT, cinq TURRET,
  quatre PLATFORM, CAMERALOOKAT et quatre positions de départ. Groupe E:LIMIT.
- Le chargement de Level4-Mace est confirmé à0x424c7a. Cela ne prouve pas que
  les cycles d'arène soient ceux de la course : les analyser avant réutilisation.

**Tower Arena reste non jouable dans le portage** ; le message de secret le dit
et conserve le déverrouillage pour la suite. C'est la prochaine tâche, sans
ajouter de faux bouton d'arène ni la mélanger au chaînage de la campagne.
Trace de repérage locale : /tmp/arena-tower-loader-evidence.txt.
