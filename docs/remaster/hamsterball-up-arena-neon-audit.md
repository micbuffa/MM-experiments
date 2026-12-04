# Démarrage du portage : Up Arena et Neon Race — 3 décembre 2026

Demande explicite de Michel après la publication des optimisations. Le raccord local comprend maintenant Up Arena et Neon Race. À la demande
confirmée de Michel, **Up Race → Neon Race → accueil** termine la campagne ;
Up Arena reste indépendante. Les sections initiales ci-dessous sont complétées
par les preuves et limites de l’intégration courante.

## Sources et reproductibilité

Installation Hamsterball locale ; exécutable SHA256
`f1199122e65c954da81dd61212ed0c8eea914fdc04a600df2a100f8cff189eb6`.
Décompression ASPack locale jusqu’au véritable point d’entrée `0x4cb47e`,
avec Unipacker1.0.8, Unicorn2.1.4, Capstone5.0.9, pefile2024.8.26.
L’environnement Python et tous les scripts/dumps natifs restent dans `/tmp`.
Le paquet historique `unicorn-unipacker` n’a pas compilé avec Python3.14 ;
le moteur Unicorn officiel est utilisé, sans modifier le système ou le projet.

Inventaire reproductible : `node scripts/audit-hamsterball-next.mjs` (Node24).
Il lit les ressources locales, affiche compteurs et SHA256, et ne modifie ni
n’envoie de données. Rapport de cette exécution :
`/tmp/mm-up-arena-neon-inventory.json`.
Les résultats numériques sans ROM/dump sont conservés dans
`third_party/hamsterball-up-arena-neon-evidence.json`.

## Up Arena

- `Arena-Up.MESHWORLD` :1708sommets/1096triangles, quatre départs2P natifs,
  quatre PLATFORM et SAFESPOT, STANDS, CAMERALOOKAT, LIFTER86 et trois LIMIT.
- Constructeur `0x425350`, vtable`0x4f8238`, musique « Up Race » à`0x425386`,
  modèle `levels/levelup-lifter` à`0x4253e7`, terrain `levels/arena-up` chargé
  à`0x4254f2`. Les règles d’arène communes de score/temps restent utilisées.
- Lecture de LIFTER à`0x425590..0x4255b2`, conversion du suffixe en entier,
  appel du constructeur partagé`0x449ef0` à`0x4255ff`. La course est86unités
  source, soit2,15unités monde, et non la valeur par défaut150de la course Up.
- Oracle réellement exécuté : bloc`0x44a0e8..0x44a4e9`, liste de passagers vide,
  branches d’appareil audio`0x44a145` et`0x44a498` sautées. Haut àl’update89,
  descente139, bas154 ; trois cycles identiques. Les derniers pas partiels valent
  deux unités en montée et en descente. Le test unitaire des ascenseurs conserve
  aussi les cas150/225 et les fenêtres de transport déjà vérifiées pour Up.
- Premier raccord : catalogue séparé103, secret Up6, musique6, ascenseur natif,
  modèle commun des gradins/réapparitions et caméra commune2P. Aucune insertion
  dans la campagne. Le manifeste du paquet inclut Arena-Up ; il corrige aussi
  l’ancien classement d’Up Race comme aperçu alors que la course est en campagne.
- Chrome ciblé : verrouillage séparé, chargement2P, cycle complet, pose de la
  racine et destruction au retour au titre vérifiés. Capture locale inspectée :
  `/tmp/mm-up-arena-local.png`. Le duel humain et la traversée de l’ascenseur
  avec les deux joueurs restent à valider ; aucune compatibilité4P annoncée.

## Neon Race

- Identification native : constructeur`0x428e50`, vtable`0x4f81a8`, clé NEONRACE,
  nom NEON RACE, musique Neon Theme (ordreA8 de Jukebox.xml), fichier LevelDark.
  RaceData : TIME30, PAR25, médailles65,8/55,3/46/37,7s, CAM0.
- `LevelDark.MESHWORLD` :33203sommets/17849triangles,119points sûrs, une BADBALL,
  quatre NEONPLATFORM, cinq DFLOOR (DFLOOR1 apparaît deux fois), treize TRODE,
  SECRET/SECRETUNLOCK et GOAL. LIGHTSOFF/ON, ZOOP, SAFESWITCH(A), LIMIT et
  NODIZZY font partie des événements à traiter ; ne pas les ignorer à la livraison.
- Les modèles DFLOOR1..4, Trode, NeonPlatform et FlickRing sont présents. Les
  chargeurs natifs DFLOOR1..4/Trode se trouvent à`0x428f3a..0x429041` ; les
  associations des marqueurs commencent à`0x429620`.
- Premier calcul porté, encore indépendant du rendu :
  `writeNeonPlayerLightPosition`, depuis`0x429c3b..0x429cf1`. La lumière suit
  chaque joueur avec le décalage source(+20,+30,−20), soit(+0,5,+0,75,−0,5)monde.
  Oracle sur deux joueurs puis un joueur : appels des setters enregistrés,
  calcul float32 vérifié par test pur ; sortie réutilisable sans allocation.
- Le callback`0x429990` distingue N:NEONPLATFORM, E:ZOOP, E:LIGHTSOFF et
  E:LIGHTSON. Il gère notamment des états propres au joueur et un compteur
  partagé : une simple bascule globale de l’éclairage ne reproduirait pas ce code.
- Prochain incrément Neon : analyser/exécuter les états des planchers, électrodes
  et plateformes, puis les contacts LIGHTSOFF/ON et ZOOP ; raccorder ensuite
  rendu/collisions et musique. Aucun bouton, faux niveau jouable ou asset Neon
  ajouté au build public à cette étape.

## Intégration Neon et fin de campagne — 3 décembre 2026

Neon est maintenant la septième course du catalogue et du menu1P/2P.
`nextHamsterballSession` conserve scores et réserve de temps de chaque joueur
à la sortie d’Up Race. Neon n’a pas de successeur : le délai post-GOAL puis
l’accueil existants s’appliquent, sans écran de victoire Marble Madness.
Les arènes, notamment Up Arena103, ne font pas partie de cet enchaînement.

### Planchers et électrodes

Constructeur commun`0x44c060`, update`0x44c2b0`, dessin`0x44c440`. Les cinq
DFLOOR et treize TRODE partagent la même machine : phase0solide, phase1clignotante,
phase2absente, phase3clignotante ;75updates par phase après le délai initial.
L’état de clignotement bascule toutes les5updates. La collision reste présente
pendant le clignotement et est retirée uniquement à l’entrée en phase2 ; elle
revient à l’entrée en phase3. Les modèles restent alloués : seule la référence
`PhysicsBody.shape` change entre la forme possédée etnull (API Babylon9.33.2
installée vérifiée), puis est restaurée au reset. Aucune forme n’est recréée.

Oracle x86 exécuté sur un délai initial3 : phase1à3, phase2à78, phase3à153,
phase0à228, phase1à303. Appels audio/enregistrement de mesh interceptés ;
états numériques réellement exécutés, pas une capture du jeu Windows.
La phase initiale aléatoire reprend la distribution127masqué puis modulo100,
avec aléatoire injecté ; la séquence RNG complète du jeu original n’est pas émulée.

DFLOOR4 commence en phase2avec délai0 et n’est mis à jour que lorsque le
compteur LIGHTSOFF partagé est positif. Le dernier LIGHTSON le retire des
updates et remet phase2/délai0, sans réécrire son appartenance aux collisions.
Ce détail est conservé : visibilité et collision ne sont pas assimilées.

### Plateformes déclenchées

Activation`0x44bfe0`, mouvement`0x44bd93..0x44bf29` :300unités source, descente
par4, remontée par4, refus des nouveaux contacts pendant le mouvement.
À l’update75, le modèle saute de100unités vers le haut puis remonte ; le joueur
ne reçoit pas ce saut. L’update125revient au repos. Le transport descendant
−4s’applique à la fenêtre stricte X/Z de22unités source, sans gardeY dans ce bloc.
Oracle avec passager synthétiqueY20 : Y16à1, −276à74, −280à75et125 ; hauteur
plateforme−200à75puis0à125. Le collider est déplacé sans vitesse artificielle.

### Lumières, contacts et audio

N:NEONPLATFORM active les plateformes. E:ZOOP joue Zoopdown ; LIGHTSOFF/ON
pilotent la lumière propre au joueur et un compteur partagé, avec trois délais
indépendants de100updates. Le callback natif a été lu ; les tests purs vérifient
les contacts sur triangles et l’indépendance des deux joueurs. Le placement
(+20,+30,−20)source demeure comparé à l’oracle exécuté précédemment.

Le rendu réutilise l’émissivité des matériaux MESHWORLD (jaune des néons) et
deux lumières ponctuelles possédées par la scène. Portée/intensité et faible
éclairage ambiant sont une adaptation Babylon, pas une mesure photométrique
native. Aucun nouvel observer ni boucle. Les ombres directionnelles inutiles
ne sont rendues qu’une fois dans Neon. Le modèle FlickRing appartient à un
chargement d’arène ultérieur ; il est inventorié mais n’est pas chargé pour la course.

NeonRide, NeonFlicker, lightsoff et Zoopdown viennent des OGG locaux.
Musique préparée : `python3 scripts/prepare-hamsterball-music.py --song level7`,
ordreA8, boucle0→69,972s. WAV/JSON restent locaux ; seul le build contributeur
explicite les copie. SECRETUNLOCK Neon se sauvegarde séparément en prévision
de son arène future, sans faux bouton disponible aujourd’hui.

### Vérifications et limites

Chrome : transitions réelles1P/2P depuis Up, scores/temps/mode conservés et
retour à ATTRACT après Neon ; les GOAL sont relocalisés dans ce test de navigation,
il ne remplace pas une traversée intégrale. Autre test sur les vrais modèles :
18colliders disparaissants, retour des collisions, reset, matériaux lumineux,
LIGHTSOFF réel pourJ1sans éteindreJ2 et destruction de scène. Captures locales
`/tmp/mm-neon-start.png`, `/tmp/mm-neon-local.png` inspectées.
La traversée complète, le duel Up Arena et le confort au trackpad restent à
valider par Michel. La version publique n’a pas été modifiée par cet incrément.

Validation finale de cet incrément : `npm run check`,1046tests/164fichiers,
couverture95,31/91,57/96,87/95,79% ; Chrome154/154(3min) et paquet statique11/11
(22,2s),323assets/67,8MiB. Une attente de six libellés de menu a été corrigée
après l’ajout du septième parcours ; la suite finale passe sans reprise.

## Réaudit des timings, de la lumière et de la version — 4 décembre 2026

Michel a traversé Neon et signale des différences de timings ; sa capture
originale montre clairement un damier jaune/noir et un halo jaune concentré.

### Version et géométrie

L'exécutable local contient `V3.10` à0x50b888 ; `Hamsterball/readme.html` annonce
Version3.10 et une mise à jour de compatibilité Vista. Il s'agit de l'installation
PC comprenant les parcours Gold, pas d'une analyse exacte du binaire3.0.
Aucun fichier3.0 distinct n'a été comparé : aucune égalité ni différence de
géométrie3.0/3.10 n'est établie. Le readme historique local n'identifie pas
individuellement les ajouts de chaque parcours.
Le port importe directement les triangles de `LevelDark.MESHWORLD` et les
modèles natifs DFLOOR/TRODE/NEONPLATFORM, avec adaptation d'échelle et de pose ;
le tracé n'est pas redessiné à la main. Une différence observée peut encore
venir du cadrage, d'une pose de prop ou de son état, sans prouver une différence
de version. Lien et passage YouTube demandés pour une comparaison reproductible.

### Éclairage

Le chargement42936b..429379 et42957c..42958a écrit diffuse(10,10,0), alpha1,
pour chaque lumière ;4293be et4295cf écrivent portée400. Le setter47ebb0..47ecd4
transfère la couleur au D3DLIGHT et écrit atténuation(0,0.04,0), spéculaire nul.
La formule Direct3D est documentée par
[Microsoft](https://learn.microsoft.com/en-us/windows/win32/direct3d9/attenuation-and-spotlight-factor).
Avec l'échelle0.025, portée10 et atténuation1/(1.6×distance monde).
Le rendu précédent utilisait blanc/intensité2.5/portée24 et une hémisphère0.08 :
écart confirmé. Couleur/intensité/portée corrigées ; hémisphère0 dans Neon.
Le plugin local `NeonLightFalloff` remplace le déclin linéaire des StandardMaterial
Babylon9.33.2. Pas d'enregistrement global de shader, pas de ressource additionnelle
à libérer hors scène. Test NullEngine de portée du plugin et destruction ; Chrome
compile le vrai shader, vérifie paramètres et capture. Le calcul par fragment de
Babylon reste différent du calcul fixe par sommet original ; la capture2P montre
aussi la somme des deux lumières et ne calibre pas à elle seule le halo1P.

### Horloge et contacts

Nouvel oracle exécuté : entrée40dfa0, arrêt40fc7c, un plancher dans la vraie
liste2578 du board synthétique. Chemin40e376→429c30→40fbc0→44c2b0 réellement
visité trois fois, introComplete=false ; délai3→2→1→75, phase0→1. Le port gelait
ces mécanismes pendant le survol : corrigé par accumulateur11ms continu, testé
pendant l'introduction, au saut avec reliquat et au reset. Cette preuve ne mesure
pas la durée de la caméra native. Le survol adapté reste10s et les délais initiaux
sont aléatoires : ne pas annoncer un alignement absolu de phase avec une vidéo.

Callback429990..429c2a exécuté avec deux joueurs synthétiques : premier OFF
insère DFLOOR4, OFF répété immédiat ignoré, deuxième joueur OFF porte le compteur
à2, ON de chacun ramène1puis0 ; retrait de DFLOOR4 seulement à0. Cooldowns
indépendants100 ; ZOOP doublé immédiat ignoré. Préfixes avec suffixe confirmés,
puis corrigés dans le port et couverts par les fixtures de contacts. CRT, audio,
setters de périphérique lumineux, insertion/retrait de liste et contact commun
interceptés ; pas d'exécution du solveur natif. Résultats numériques JSON conservés.
Les cycles de75updates/phase, blink5updates et plateforme125updates vérifiés
précédemment restent inchangés.

Vérification1P supplémentaire, sans scanlines : `/tmp/mm-neon-yellow-1p.png`,
zéro erreur JavaScript, seule la lumièreJ1 activée. Le damier est jaune/noir et
le halo local. Le décalque T:STARTSPOT apparaît encore blanc (matériau émissif
blanc dans le MESHWORLD), jaune sur la référence de Michel. Une surcharge native
ou une différence de ressource reste à identifier ; aucune recoloration arbitraire
de ce matériau n'est présentée comme preuve de fidélité.

## Vidéo de référence fournie par Michel — 4 décembre 2026

Fichier local « Let's play Hamsterball Gold - Race7 - Neon Race » :
960×720,30images/s,75,488073s. SHA256
`e1b29b552b2306046cb97f8f289aea17fab41ae869fb6b9163488230bb75be5f`.
Métadonnées du fichier : Igor Salaj,2021, lien source
[YouTube](https://www.youtube.com/watch?v=G35GlHKZK0E). Cette page n'a pas pu être
lue par l'outil web ; les observations ci-dessous viennent du fichier local.
Le titre indique Gold, sans numéro3.0/3.10 visible. Le titre seul ne permet
pas d'identifier le binaire ou une modification des données de cette partie.
La vidéo et les images extraites restent locales ; aucun ajout d'asset au dépôt.

### Géométrie

Revue d'ensemble par images tous les5s, puis extractions plus denses à24–30s
et41–54s. Repères concordants avec les ressources locales :

| Passage vidéo approximatif | Repère local                              | Constat                                                                                                                   |
| -------------------------- | ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| Départ, avant12s           | LevelDark, T:STARTSPOT                    | Même plateforme en damier, rails et départ vert ; flèche jaune dans la vidéo, blanche dans le port.                       |
| 12–23s                     | NEONPLATFORM puis NEONPLATFORM01          | Deux descentes circulaires successives, cylindres à anneaux jaunes.                                                       |
| 24–30s                     | Premier DFLOOR1                           | Pont clignotant suivi d'un palier à six plots jaunes. Géométrie également inspectée dans Chrome depuis un vrai point sûr. |
| 30–36s                     | NEONPLATFORM02                            | Balcon circulaire/rampe autour de la troisième descente. Même structure inspectée dans Chrome.                            |
| 36–43s                     | Deux groupes TRODE                        | Petits appuis jaunes avant la grande courbe.                                                                              |
| 43–50s                     | LIGHTSOFF/DFLOOR4/LIGHTSON                | Halo éteint à l'entrée du chemin sombre ; contours jaunes intermittents ; retour de la lumière à la sortie.               |
| 51–65s                     | DFLOOR2/3, second DFLOOR1, NEONPLATFORM03 | Derniers ponts, quatrième descente et arrivée.                                                                            |

Ces repères ne mettent pas en évidence un autre tracé ; ils ne constituent
pas une comparaison exhaustive de tous les sommets entre deux versions.
Le cadrage, la pose et la visibilité des éléments changent fortement la silhouette.
Ne pas modifier le tracé d'après des images prises à des positions différentes.
Les vues Chrome de diagnostic avec snapshots repositionnés sans véritable
respawn donnaient des captures noires inexploitables ; seules les deux vues
obtenues avec simulation normale et départ déplacé sur un point sûr ont servi
à la comparaison visuelle : `/tmp/mm-neon-spawn-first-floor.png` et
`/tmp/mm-neon-spawn-round-balcony.png`. La troisième capture de cette série
a échoué sur un délai de sélection du menu ; aucune traversée automatisée
complète supplémentaire n'est annoncée.

### Éclairage, déclencheurs et réglages

La vidéo confirme le damier jaune/noir, le halo jaune local, les flèches jaunes
et la distinction entre extinction du halo et clignotement du pont. Les durées
exactes ne sont pas déduites d'un unique clignotement à30fps : le déplacement
de caméra, les délais initiaux aléatoires et la capture imposent de conserver
les oracles x86 comme référence pour75updates/phase,5updates/bascule et
125updates/plateforme. La séquence de passage confirme qualitativement les
contacts LIGHTSOFF/ON ; elle ne mesure pas leur volume de collision.

Différence de données visible : la réserve initiale483,8s reçoit160s, pour
un total643,8s ; l'écran final affiche PAR80s. Nos RaceData locaux indiquent
TIME30/PAR25, soit35s de nouvelle réserve en difficulté Normal dans le port.
La cause (réglages, modification des données ou autre édition) n'est pas
identifiée dans la vidéo. Cela ne prouve ni une autre géométrie ni un cycle
de mécanisme différent. Ne pas recopier ces temps sans identifier leur origine.
Le numéro exact de la version filmée et la surcharge native des décalques
jaunes restent à établir ; aucune nouvelle correction de code spéculative.

## Décalques jaunes : preuve native et adaptation — 4 décembre 2026

La classification T: positionne le drapeau85f à46dd73..46dd8d. La passe
46e723..46e74f inscrit ces groupes dans la liste488 ; leur rendu est
46eb18..46ee61, avec transmission du matériau via4601e0/4603d4.
Le lecteur46de14..46e06d charge les quatre couleurs dans la structure du
matériau. L'oracle exécute réellement la passe T avec les valeurs du fichier
local : STARTSPOT émet(1,1,1), WARNING émet(.9921569,.9921569,.9921569).
Appel SetMaterial capturé ; liste et contexte synthétiques, teinte de contexte
désactivée, appels de périphérique/profondeur/cache interceptés. Cette preuve
ne constitue pas une image GPU native complète et n'établit pas l'origine du
jaune dans la vidéo. Il serait incorrect d'annoncer une surcharge native jaune
identifiée. Scripts/dumps sous/tmp, seules les valeurs numériques dans la preuveJSON.

Décision de présentation : `hamsterballNeonMaterials.neonMaterialEmission`
retire la composante bleue de STARTSPOT/WARNING uniquement, lors de la création
de la scène Neon. Rouge, vert, alpha, diffuse et textures d'origine conservés.
Les autres décalques, acteurs, props et parcours ne sont pas recolorés. Cette
adaptation explicite suit la vidéo fournie, sans modifier les MESHWORLD/PNG.
Neuf tests purs couvrent les noms, suffixes, casse, intensité/alpha, absence de
mutation et groupes non concernés ; module inclus dans la couverture V8.

Un écart Babylon supplémentaire est confirmé dans le shader installé9.33.2 :
`default.fragment.js` additionne emissiveColor et emissiveTexture ; la couleur
finale est déjà modulée par diffuseTexture. La duplication de la texture diffuse
en texture émissive ajoutait du blanc, même avec une émission jaune dans les
propriétés. Suppression de cette double contribution pour les matériaux Neon,
statiques et props. Le dessin et la transparence restent dans diffuseTexture.
Chrome vérifie maintenant les pixels réellement lus du GPU (jaune présent, pas
de blancs saturés dans la vue initiale), les deux matériaux et le shader ; la
seule assertion de couleur du matériau ne détectait pas le blanc à l'écran.
Capture corrigée2P inspectée : `/tmp/mm-neon-light-corrected.png`.

## Carrés du sol, contour du tube et barrière de sortie — 4 décembre 2026

Les trois captures supplémentaires de Michel identifient un défaut que les
contrôles du départ et des mécanismes ne couvraient pas : huit lumières au sol
avant la première descente, rebord circulaire et barrière gauche de sortie.
T:FLOORLIGHTS contient déjà les huit carrés de ce palier ; T:TUBETOP contient
l'anneau18segments/36triangles. T:NEONSTRIP est un bandeau fixe, sans machine
d'animation, à proximité de la sortie. Il ne faut pas corriger sa cadence.

Le constructeur des matériaux ne réglait zOffset/double face que dans la
branche « texture présente ». Tous ces T: sont sans texture. De plus, leur clé
de fusion pouvait les réunir avec NeonToob(NOCOLLIDE), qui n'est pas une
surface T:. `isNeonOverlay` et une clé distincte permettent de conserver la
passe des vrais décalques ; biais−2/double face pour les T: Neon, texture ou non.
Les autres parcours et la géométrie des tubes restent inchangés.

Rappel natif :46dd73..46dd8d classe T:,46e723..46e74f l'inscrit dans488,
46eb18..46ee61 applique sa passe séparée. Avant cette passe,46eb29..46eb5f
ajuste les paramètres790/794 via4614c0, puis les restaure à46ee23..46ee5c.
Constante à4f91f8 : double0,1. Le biais de polygones Babylon n'est pas présenté
comme une équivalence exacte de cette modification de projection.

Deux régressions réelles Chrome avec départ déplacé en mémoire, sans modifier
les triangles : huit points recensés, lecture des pixels à leurs positions et
près des18secteurs externes du rebord ; à la sortie,24lectures de la barrière
pendant des déplacements alternés de caméra. Deux cas réussis.
Contrôle A/B de sensibilité : correction désactivée dans une copie temporaire
du test, deux cas échouent comme attendu (zéro point sur huit et barrière non
stable). La copie temporaire est supprimée ; aucun code de diagnostic livré.
Le contrôle de bord vérifie la géométrie existante à l'écran ; aucune nouvelle
forme lissée n'a été ajoutée. Ce sont des tests de rendu positionnés, pas une
nouvelle traversée humaine ou une synchronisation absolue avec la vidéo.
Captures corrigées inspectées avant l'A/B puis régénérées par la suite finale :
`/tmp/mm-neon-overlays-approach.png`, `/tmp/mm-neon-overlays-exit.png`.
