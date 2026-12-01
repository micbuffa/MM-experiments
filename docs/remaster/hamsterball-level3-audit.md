# Hamsterball 3 — Dizzy Race : audit du 30 novembre 2026

Analyse du PE32 x86 local décompressé décrit dans
[hamsterball-native-mechanisms.md](hamsterball-native-mechanisms.md).
Hamsterball n'est pas un jeu 68010 : son comportement ne figure pas dans le
driver MAME de Marble Madness. Les adresses ci-dessous sont celles du dump
chargé à 0x400000. Aucun exécutable, modèle commercial ou dump n'est livré.

## Inventaire et raccordement

`RaceData.xml` : TIME 40, PAR 35, médailles 58,8 / 48 / 41,4 / 37,2,
CAM 0,88. `Jukebox.xml` : « Dizzy! », ordre hexadécimal 47 ; constructeur
« Board (Dizzy) » à 0x414c00. Musique décodée localement avec libopenmpt :
boucle 0..56,015625 s, fichiers level3.wav/level3.json ignorés par Git.

| Élément original                              | Preuves natives                                | État du Remaster                                                                               |
| --------------------------------------------- | ---------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| 3 Tipper                                      | Construction 0x416cd0 ; cycle 0x43c700         | Modèles, orientation −Y du marqueur, collision mobile, son PlatformTick, blocage N:NOCONTROL   |
| WaterWheel                                    | 0x415fbc, contacts 0x416f7a/0x416fa5           | Axle fixe séparé ; autres faces tournantes, entraînement de la bille, WheelCreak               |
| SWIRL                                         | 0x41640b, contact 0x41710b, transport 0x4165b0 | Disque et collider tournants, biais tangent et vitesse de sortie                               |
| 14 Gluebie                                    | 0x43ca70, 0x43cd10 ; contact 0x415922          | Modèle original partagé, orbite et écrasement, ralentissement, enduit sombre de ChaChaBall     |
| 36 TarBubble                                  | 0x415339, 0x45bfd0, 0x45c200                   | Apparition aléatoire, réduction puis bruit bubble1/2 ; sphères procédurales                    |
| N:TARPIT                                      | Contact 0x41350c ; enfoncement 0x4154e0        | Immobilisation, GlueStuck, descente progressive, retour au point sûr, temps de course conservé |
| 2 SECRET et SECRETUNLOCK                      | 0x412202, 0x412e35, 0x44bb10, 0x428c70         | Modèles et collision, apparition progressive, annonce et Unlock une fois par course            |
| BADBALL                                       | Routine commune 0x407887                       | Même IA native analysée au niveau 2 ; HOME 1000 et CHASE 100 unités source dans ce niveau      |
| 73 SAFESPOT, START1/2 et 7 FLAG               | Marqueurs du MESHWORLD                         | Départs, points sûrs et drapeaux chargés par le code commun                                    |
| E:LIMIT                                       | 0x412fca                                       | Franchissement descendant arme une chute invalide ; casse à l'atterrissage                     |
| E:NODIZZY TIME 100/200/300/500/600            | 0x412e86                                       | Contacts triangulaires, durée en updates de 11 ms, protection contre l'étourdissement          |
| E:DROPIN, E:POPOUT                            | Gestion commune analysée au niveau 2           | Sons originaux, volumes et délais du groupe source                                             |
| N:GOAL                                        | Géométrie originale et gestion commune         | Fin de course et score existants ; pas de nouveau mode médailles                               |
| Tarry(NOCOLLIDE), T:decals, S:Walls(NOSHADOW) | Attributs du MESHWORLD                         | Matériaux, textures, drapeaux de collision/ombres conservés                                    |
| SIGN-TARPIT                                   | 0x412af3, 0x450140, 0x450430                   | Modèle PopupSign original, texture Sign-BewareTheTar, apparition de proximité et son popup     |

Le marqueur supplémentaire nommé littéralement `SAFE SPOT` n'est pas assimilé
sans preuve aux SAFESPOT : il faut vérifier si le moteur original accepte cette
orthographe. Le niveau ne contient pas de E:BREAK ; le gestionnaire générique
est néanmoins testé avec une fixture indépendante.

## Timings retrouvés

Cadence logique native : intervalle entier 11 ms. Pas du solveur : 0,01 s,
qui est une horloge distincte (appel 0x404b37/0x404b80).

- Tipper : attente initiale aléatoire 0..99 updates ; cible 45..69° ; montée
  float32 `(angle+1)*1.05`, maintien 100 updates, retour `angle*.85`, remise à
  zéro sous 1°, attente 55 updates. Axe local Z puis yaw du marqueur. L'oracle
  Unicorn exécutant les instructions originales donne 1,0499999523°, 2,1524999142°,
  13,2067871094° à l'update 10, 34,7192497253° à 20, cible 45° à 24 ; retour
  38,25°, 32,5125007629°, 27,6356258392°. Tests comparés à ces résultats.
- Roue : −0,5° autour de X/update ; contact de pale encastrante −5° et blocage
  50 updates ; contact ordinaire −0,5°.
- Swirl : +0,5° autour de Y/update en difficulté normale ; transport autour du
  pivot, biais tangent 0,1 unité source/update, norme de vitesse conservée ;
  plafonnement à la vitesse périphérique après 5 updates hors contact.
- Goudron : −0,25 unité source/update ; retour quand la bille est descendue de
  2,5 rayons physiques. Son d'adhérence et revêtement pendant le contact.
- Bulles : tirage 1/20 par update, choix d'un des 36 marqueurs, taille initiale
  25 unités source, réduction ×0,95 jusqu'à 0,5, attente 25..49 updates, puis pop.
- Gluebie : orbite 55 unités source ; taille initiale 0,75..0,99 ; écrasement
  0,5..1 ; rotation ±0,09° en expansion / ±0,45° en contraction ; vitesse de la
  bille ×0,95/update au contact. Le gonflement de contact natif n'est pas encore
  traduit en déformation des sommets.
- Audio spatial 0x46be80 : distance au joueur le plus proche, atténuation
  linéaire jusqu'à 6000 unités source (150 unités monde).

## Chutes : correction de l'analyse précédente

0x463016 accumule le temps sans contact dans le float32 `body+0xc74` ;
0x463074 le remet à zéro au contact. Événement de collision type 5, champ +0x54,
lu à 0x40596b : seuil 1. Les seuils inférieurs 0,03 / 0,1 et le compteur
intermédiaire conduisent à l'étourdissement à l'atterrissage (0x404db5,
0x40bc80). Ce dernier réduit XZ de moitié, multiplie Y par 1,25, joue tweet,
dure 100 updates ; commandes neutralisées les 20 premières puis réduites à 25 %.
NODIZZY évite cet étourdissement ; ce n'est pas une preuve d'immunité à toute casse.

Oracle x86 exécuté sur 0x463016..0x46302b : après 10 pas le compteur vaut
0,0999999866, après 100 pas 0,9999993443, après 101 pas 1,0099993944.
Le Remaster compte les vrais contacts Havok, y compris latéraux dans les tuyaux ;
il n'assimile plus une vitesse verticale élevée à une chute libre. BREAK est
immédiat ; LIMIT n'est plus une casse instantanée en plein vol.

## État actualisé — 30 novembre, finalisation et pont-levis

- `TarBubble.MESH` et `Sphere+Tar.MESH` sont décodés : 109 et 104 sommets,
  matériaux/textures natifs, ressources possédées par la scène. Le format MESH
  utilise N+2 sommets par strip de N triangles et un AABB final de 24 octets.
- Correction de lecture native : TarBubble garde une échelle 0,35 ; sa profondeur
  initiale 25 décroît ×0,95 jusqu'à 0, puis attend 25..49 updates avant le son.
  Elle monte donc depuis le goudron ; elle ne rétrécit pas.
- Gluebie conserve orientation/écrasement pendant le contact et ralentit la bille
  ×0,95. Le champ 0x1108, précédemment interprété comme une déformation à porter,
  ne fournit pas de preuve de déformation locale supplémentaire dans le rendu.
- GlueStuck est maintenant actualisé pendant l'enfoncement et arrêté en quittant
  la course ; test Chrome avec vraies sources Web Audio.
- Difficultés persistées : Pipsqueak +5 s par rapport à Normal (+10 s au TIME XML), demi-points, ennemis retirés et Swirl
  à 0,25°/update ; Normal ; Frenzied −5 s et double-points. PRNG adapté/injecté.
- Secret persisté dans `chachaball.progress.v1`. Après SECRETUNLOCK, le menu
  propose Dizzy Arena 2P. Ce n'est pas une quatrième course de la campagne.
- Arène2P : disque SPINNY natif, accélération/inversion et transport ; gradins
  thématisés par matériaux du parcours (0x422440), caméra rapprochée, HUD dédié
  et supports de réapparition descendants. Pas de4P ; angle initial du disque,
  horloge et sélection des supports adaptés, solveur Windows non certifié.
- Pont niveau2 : cycle0x414630 vérifié par exécution Unicorn, attente initiale50,
  descente15×3°, plat125, montée90×0,5°, attente haute75 updates.
  GearClank/BridgeSlam originaux. Après essai Michel, collider animé retiré :
  support analytique comme MM niveau2, hauteur du pont et vitesse verticale nulle.
  Tests30/60/120Hz couvrent aussi la levée sous la bille, pas seulement le plat.

Secret-Unlock porte LockTile blanc et le natif remplace son handle par LockTile2
rouge/jaune en0x428c70/0x428d70. Plan source0,0542833 sous le sol : lift visuel0,06
et marge de contact ; contact du cadenas révèle aussi le support, même si déjà
débloqué. Petites plateformes2,375 de large, finale4,75, dimensions conservées.
Rebond nul et friction de sol ; traversée complète Chrome sans chute vérifiée.

## Limites et prochaine action

Le solveur Havok n'est pas le solveur Windows. Roue, chutes, proxyTipper et timings
restent à comparer en partie observable. SPINNY et supports d'arène sont portés :
ascenseurs0x44b4c0/0x44b5e0/0x44b910, SPINNY0x4456d0/0x4458d0. Le mode actuel2P,
le sol plan et le choix du support près du départ ne reproduisent pas le mode4P
et le sélecteur général Windows. Voir les adaptations précises dans HANDOFF.md.

## Complément : piscine bloquante et entrée de Swirl — 30 novembre

### Goudron

Régression reproduite dans Chrome avec Level3.MESHWORLD et Havok réel : après
quatre secondes dans la piscine, la bille restait active. Le fond N:TARPIT est
à Y −95,5610733 ; la surface décorative Tarry est à −94,8191910. Havok maintient
un petit écart de contact entre la sphère et le fond. Le test triangle/sphère
sans marge ne déclenchait pas le callback logique. Une marge de 0,03 unité monde
reproduit le contact Havok ; c'est une adaptation du solveur, pas une constante
retrouvée dans le x86. Un test unitaire distingue écart 0,015 et survol 0,08.

Le scénario navigateur vérifie enfoncement → respawn → bille active sur le bord
sûr, sans sauvegarder le fond comme nouveau point de retour. Les bulles autour
de la bille utilisent le déclenchement 0x415550 : une chance sur 15/update,
direction XZ aléatoire normalisée, rayon de bille ±0..9 unités source,
constructeur 0x45c130 puis même cycle de diminution/pop. Leur hauteur est celle
de la surface décorative Tarry afin qu'elles soient visibles au-dessus du fond
physique ; leur géométrie demeure procédurale.

### Panneau original

0x412af3 associe SIGN-TARPIT à sa texture. PopupSign.MESHWORLD est chargé localement
avec Sign-BewareTheTar.png sur la face dédiée (0x450430). La routine 0x450140
active le panneau quand un joueur est à moins de 600 unités source en XZ et
moins de 200 en hauteur. Décalage initial de 300 unités source sous le marqueur,
retour ×0,85/update, zéro sous 1 unité source ; popup.ogg (slot 0x458 chargé à
0x4303f2) joué une seule fois. Le panneau est décoratif dans le Remaster : pas de
proxy de collision mobile ajouté. Image réelle inspectée : AVOID TAR lisible,
panneau levé, bille en cours d'enfoncement et bulles.

### Disque tournant

L'ancienne matière de tous les props utilisait une restitution de 0,55 ; un
collider maillé en rotation ajoutait aussi l'entraînement Havok au transport
explicite de Swirl. Adaptation : support circulaire fixe, sans friction ni rebond,
pendant que la géométrie visible et la règle native de transport continuent de
tourner. MULTIPLY impose la restitution nulle malgré le mode MAXIMUM par défaut
de la bille. La marge de contact de 0,03 s'applique aussi aux contacts de props.

La régression d'entrée commande la bille vers le centre, vérifie qu'elle franchit
le bord (distance au centre <3 pour un rayon de 5,14), sans vitesse verticale
supérieure à 1 ni événement dizzy, à 30/60/120 Hz. Un essai initial poursuivait
la direction X jusqu'à une rambarde : il ne permettait pas d'isoler l'entrée et
a été corrigé pour viser le centre. Cette adaptation ne prouve pas l'identité du
solveur Windows ; elle évite les impulsions parasites de cette représentation.

## Roue et fin — retour suivant du 30 novembre

La roue n'ajoute plus de vitesse angulaire via setTargetTransform : pose de collider
TELEPORT, vitesse nulle et restitution zéro, transport explicite natif conservé.
Régression réelle à30/60/120Hz : pas de rebond parasite ni dizzy sur une pale pendant
la descente. Un scénario de pale ne certifie pas toutes les trajectoires Windows.
Le BADBALL du chemin inférieur conserve home101,5342/−137,0180/−101,0984 et son IA,
mais utilise le mesh8Ball original (rayon25 mis à l'échelle35/25). Mâts et tissus
des drapeaux participent maintenant aux ombres, avec leur animation existante.
Dizzy s'affiche désormais en quatrième position car Cascade Race a été rétabli
entre Beginner et Intermediate ; la clé technique de Dizzy reste3.
