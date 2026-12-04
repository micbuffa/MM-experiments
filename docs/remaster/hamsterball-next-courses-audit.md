# Suite du portage : Tower Arena et Up Race

Première analyse locale du programme original, 1er décembre 2026. Travail
préparatoire initial. État au 3 décembre : Tower Arena est publiée et Up Race
est intégrée à la campagne, en sixième position après Tower. Les sections
ci-dessous conservent la chronologie des preuves et corrections. Le premier
raccord local d’Up Arena et la préparation Neon sont maintenant décrits dans
[l’audit dédié](hamsterball-up-arena-neon-audit.md). Ils ne sont pas encore déployés.
Exécutable SHA256 f1199122e65c954da81dd61212ed0c8eea914fdc04a600df2a100f8cff189eb6.
Les adresses ci-dessous désignent ce binaire ; aucun binaire/dump publié ici.

## Tower Arena

- Chargeur `0x424e30`, fichier `levels\\arena-tower` à `0x424e72`,
  vtable `0x4f85b0`, contact `0x424ef0`, marqueurs `0x425010`.
- `Arena-Tower.MESHWORLD` : quatre MACE, une CATAPULT, cinq TURRET,
  quatre PLATFORM et quatre départs. Musique Happy Rush.
- Constructeur des masses `0x43e410`, partagé avec Tower Race. À `0x4250d6`,
  activation immédiate ; deuxième masse prépositionnée à 80°, état1,
  attente50updates (`0x4250ce..0x4250fe`). Réutiliser les états purs existants
  avec activation immédiate ; ne pas attendre MACETRIGGER comme dans la course.
- Catapulte constructeur `0x43d340`, capture50updates. Vitesse arena20 à
  `0x4251a4`, contre17 dans Tower Race. Ne pas réutiliser aveuglément la valeur
  de la course. Vérifier orientation et transport avant branchement.
- Le déblocage Tower est déjà persisté séparément de Dizzy. Prochain incrément :
  états initiaux des mécanismes + tests, géométrie native et quatre plateformes,
  puis entrée d'arène conditionnée au déblocage réel.

## Up Race — sixième course

- Fichier **LevelUp.MESHWORLD**, pas Level5. Constructeur `0x41e309`,
  nom UP RACE à `0x41e357`, clé UPRACE à `0x41e372`, vtable `0x4f8648`.
  Chargeur `0x41e630`, contact `0x41ead0`, marqueurs `0x41e8c0`.
- Terrain local :14562sommets,8080triangles. Trois LIFTER, deux SPEEDCYLINDER,
  TIMEBUTTON, SECRETUNLOCK, deux triplets VAC-IN/OUT/VEC. Zones HELPINERTIA,
  UNHELPINERTIA, VACPOPOUT, NODIZZY100, SPEEDARROW, GOAL et LIMIT.
- RaceData UPRACE : TIME30, donc40/35/30s Pipsqueak/Normal/Frenzy ; PAR25,
  médailles40,8/35,1/32/29,7s. Jukebox MusicUpRace : ordre0x8B.
- LIFTER225 signifie course de225unités source ; LIFTER sans suffixe utilise150,
  constructeur `0x449ef0`, défaut à `0x449f59`. Attente initiale60updates.
  Machine à quatre états à `0x44a0e8`, table `0x44a500` :
  attente basse `0x44a0fe`, montée `0x44a12d`, attente haute même bloc0x44a0fe,
  descente `0x44a30a`. Montée1unité jusqu'à3fois/update, descente jusqu'à6fois ;
  attente haute50updates, basse60. Une unité source vaut0,025unité monde.
- Étape suivante : oracle numérique des ascenseurs, tests du cycle complet et
  du transport des passagers, puis rendu/collision des cylindres et aspirateurs.
  Garder les cinq courses publiées stables pendant ce travail.

### Première préparation Up Race réalisée

Le script accepte désormais `--song level6`. Exécution locale :
`python3 scripts/prepare-hamsterball-music.py --song level6`.
Jukebox.xml confirme8B pour l'intro et la boucle ; WAV stéréo44100Hz,
50,015625s, boucle0→50,015625. Métadonnées et nombre d'échantillons vérifiés,
SHA256 des dix fichiers WAV/JSON des cinq autres pistes inchangés.
Les deux fichiers générés restent dans Hamsterball/Music, ignorés par Git ;
aucune nouvelle musique ajoutée au paquet publié ni entrée de menu incomplète.

## Réalisation du 2 décembre 2026

Tower Arena est raccordée au menu et au sélecteur après son propre secret,
indépendamment du déblocage Dizzy. Musique5/Happy Rush, caméra commune,
quatre masses auto-actives (la deuxième décalée), catapulte20unités/update,
cinq tours, quatre plateformes de réapparition. La campagne reste à cinq courses.

Précision issue de l'analyse du code des masses :0x43e520 calcule BREAKER par
rotationY seule ;0x43e6a8..0x43ea66 traite les joueurs lorsque la descente atteint
80°.0x40bf70 calcule la distance euclidienne, seuil strict80unités source.
Contrairement au callback de course0x41815e, celui de l'arène0x424ef0 ne traite
pas N:MACE pendant la descente. Le port conserve donc le contact de Tower Race
et ajoute pour Tower Arena uniquement la frappe autour de BREAKER à l'impact.
Les débris secondaires natifs du sol ne sont pas encore reproduits.

Oracle local Up Race : /tmp/up-lifter-native-oracle.py et .json. Exécution
Unicorn du bloc0x44a0e8..0x44a4e9 sur états synthétiques ; seules les branches
appareil audio0x44a145 et0x44a498 sont sautées. Liste de passagers vide : cette
preuve vérifie les poses et compteurs, pas encore leur transport ni les sons.
150unités : montée à l'update60, haut110, descente160, bas185 ;225unités :
montée60, haut135, descente185, bas223. Cycles2,035s et2,453s. Les tests de
hamsterballUpLifter vérifient trois cycles, le dernier pas partiel et le défaut
150du constructeur (suffixe vide/0). Prochaine action : raccorder les plateformes
à Havok/rendu et porter le transport des passagers, puis SPEEDCYLINDER et VAC.

Pour le prochain incrément passagers : la constante double à0x4f93e8 vaut50,
soit1,25unité monde, et les bornes X/Z sont strictement±75source units
(1,875monde). La condition est testée après chaque mouvement unitaire, jusqu'à
3fois en montée et6en descente ; préserver ces sous-pas pour qu'un passager
entrant dans la fenêtre en cours d'update soit transporté correctement.
Cette condition a été lue dans le code ; le test d'exécution avec passagers
reste à faire avant intégration.

## Transport et intégration des ascenseurs — 2 décembre 2026

Exécution réalisée avec passagers : /tmp/up-lifter-passengers-oracle.py et .json.
Le bloc0x44a0e8..0x44a4e9 et sa fonction fabs0x4caa94/0x4ced6c s'exécutent ;
seuls les appareils audio sont sautés. Entrées synthétiques aux bornes X/Z±75
et hauteur±50. Un passager à hauteur51part de51et finit53en montée0→3 :
il entre au deuxième sous-pas. Aux bornes X/Z exactes, aucun transport.
Descente150→144 : passagers150→144,199→199,198→192,100→94 ; dernier pas3→0
correct. Le calcul TypeScript reproduit ces cas, y compris les float32.

Sources des sons vérifiées : GearClank = Game+0x474, enregistrement0x4304a1 ;
BridgeSlam = Game+0x478,0x4304ba. Montée : son avant chaque mouvement dont le
compteur restant est multiple40 ; descente : son au bas. Gain0,25 et position
mobile, pas de nouveau fichier son commercial requis.

Trois ascenseurs natifs raccordés aux poses de scène et aux coques Havok,
transport simultané de joueurs indépendants, contrôle horizontal préservé,
aucune impulsion verticale ajoutée. Coques statiques téléportées pour éviter
l'éjection par un collider animé. Reset vérifié sur scène, coques et passagers.
Oracle intégré aux tests purs ; Chrome30/60/120Hz sur le terrain original,
2P en split screen, plusieurs cycles, capture inspectée.

Prochaine étape : SPEEDCYLINDER (constructeur0x44a510, contact0x44abd0),
TIMEBUTTON (0x44ac80, activation0x44ae60 et callback0x41ebe2), puis VAC-IN/OUT/VEC.
E:HELPINERTIA écrit2,5 dans Player+0x2a4, UNHELPINERTIA écrit5 ; analyser l'usage
de ce champ avant de l'assimiler à l'amortissement Havok. Auditer aussi les
LIMIT locaux des sous-meshes. La définition Up reste volontairement hors menu
et hors paquet public ; ces essais ne valident pas encore sa traversée entière.

## Cible rouge «5», cylindres et aspirateurs — 2 décembre 2026

La capture fournie par Michel montre **TIMEBUTTON**, au centre des deux groupes
`T:BULLSEYE(NOCOLLIDE)` ; ces anneaux sont des décals du terrain, distincts du
bouton `LevelUp-Button.MESHWORLD`. Aucun gestionnaire BULLSEYE n'a été trouvé.
Ne pas assimiler cette cible à un bumper ni inventer un interrupteur de porte.

### TIMEBUTTON — implémenté et mesuré

- Contact `N:EXTRATIME`, callback `0x41ebcc..0x41ec81`. Le premier joueur
  active le bouton ; le verrou appartient au bouton, donc partagé en2P.
- `0x44ae60` enlève20unités source à son altitude, soit0,5monde. Aucun retour
  élastique : il reste abaissé jusqu'au reset du niveau. Le modèle complet et
  sa coque de collision se déplacent ensemble ; seuls ses triangles
  `N:EXTRATIME` déclenchent le bonus.
- Son `Game+0x50c`, enregistré à `0x430857`, fichier original
  `Sounds/buzzbonus.ogg`. Gain spatial du joueur le plus proche, une seule fois.
- Le callback réserve500centisecondes au joueur, initialise le compteur du
  label à100 et active le crédit lent. `0x458e20` commence le transfert quand
  ce compteur dépasse200 :100updates sans crédit, puis100updates à5centisecondes.
  Avec11ms/update, délai1,1s et transfert1,1s. Le compte à rebours continue
  simultanément ; il ne s'agit pas d'un ajout immédiat de5s.
- `0x40ffcb` diffère le timeout tant que le pool en attente reste positif.
  Conserver le compteur signé pendant ce délai, afficher zéro si négatif.
- Oracle exécuté `/tmp/up-button-oracle.py`, résultat `.json` : hauteur100→80,
  second appui80→80 ; compteur initial3000, updates100/101/150/199/200 donnent
  3000/3005/3250/3495/3500, sans soustraction du compte à rebours dans cet oracle.
  Les instructions de mutation et de crédit sont exécutées réellement ;
  arrêt avant les appareils audio, qui ne sont pas exécutés par cet oracle.
- Port : `hamsterballTimeButton.ts`, motion `upTimeButton`, snapshot des hauteurs,
  backend statique téléporté, notice `+5 SEC` appartenant à la scène. Ressources
  détruites par les propriétaires existants ; aucune boucle/timer supplémentaire.
  Le style de la notice réutilise celui du projet, pas le sprite natif EXTRA TIME.

### SPEEDCYLINDER — analyse, port encore à faire

- Constructeur `0x44a510`, contact `0x44abd0`, update `0x44a690`.
  Deux marqueurs SPEEDCYLINDER ; modèle `LevelUp-SpeedCylinder.MESHWORLD`,
  axe localX, longueur3,625monde, rayon~0,75.
- Au premier contact : son `SpeedCylinder` (`Game+0x504`, registre `0x430825`),
  inscription unique du joueur, noControl10updates rafraîchi par contact.
  L'inscription reste après la perte de contact jusqu'à la libération.
- Vitesse visuelle initiale0,25°/update. Occupé :+0,25 jusqu'à20 ; vide :−0,1,
  minimum0,25. Angle du cylindre décrémenté de cette vitesse à chaque update.
  La coque de la bille tourne de deux fois cette vitesse, autour deX si
  heading%360=0, sinonZ. `Player+0x31e` inhibe le roulement visuel ordinaire :
  aucun ancrage ni blocage de position ne doit être déduit de ce seul champ.
- Après176updates occupés (1,936s), vitesse physique source remplacée par
  (0,0,65) ou(−65,0,0) selon ce même test de heading ; composanteY nulle.
  Pas d'impulsion verticale inventée. noDizzy100updates, liste vidée et son
  `explode.ogg` (`Game+0x4fc`, registre `0x4307f3`). La vitesse visuelle reste20
  au moment de la libération puis décélère lorsque le cylindre est vide.
- Le chargeur calcule un entier depuis360−rotationY ; une rotation native
  90,0000076 produit269 plutôt que270 : oracle du helper x86 exécuté,
  `/tmp/up-cylinder-heading-oracle.py` et `.json`, résultats360/270/269 pour
  rotations0/90/90,0000076. Mesurer ensuite la trajectoire dans Chrome.
  Les autres constantes sont lues dans le désassemblage ; l'oracle complet avec
  joueurs et le passage réel sur les deux cylindres restent à faire.

### VAC-IN/OUT/VEC — trajet piloté confirmé, port encore à faire

- Chargeur `0x41e630`, association des suffixes à `0x41e790..0x41e848`,
  constructeur `0x449b00`, update `0x449be0` ; deux appareils indépendants.
- Le constructeur normalise VAC-VEC−VAC-OUT. Activation près de VAC-IN,
  son `Vac-o-sux.ogg` (`Game+0x500`, registre `0x43080c`), noControl1000updates.
  La proximité XZ est un calcul entier approché, pas une simple sphère Havok ;
  la fenêtre verticale est issue de la constante double50source.
- Phase initiale116updates : les72premières n'ajoutent pas de hauteur ;
  les44suivantes cachent la bille et ajoutent0,25source àY par update.
  Puis15updates avecXZfixés àVAC-IN etY+6source ; à la dernière, position
  remplacée parVAC-OUT, visibilité rétablie et vitesse physique égale au vecteur
  normalisé multiplié par10source/update. L'appareil libère alors le joueur.
  Total131updates=1,441s après capture. Ce comportement piloté inclut donc une
  relocalisation cachée vers la sortie, plutôt qu'une force ascensionnelle
  continue sur toute la hauteur du tuyau.
- Oracle `/tmp/up-vac-oracle.py` et `.json`, exécution réelle des phases occupées
  `0x449d9a..0x449edc`, sans audio, collision ni gravité :Y100 jusqu'àl'update72,
  100,25au73,111au116,117au117,195au130 ; sortie synthétiqueY500au131.
  Vitesse finale(0,0,10), visibilité rétablie et propriétaire effacé.
- **Attention àPlayer+0x284 : c'est une dimension/rayon de collision, pas une
  vitesse verticale.** Son usage dans `0x405ad7..0x405b7f` forme des distances
  de recherche de collision depuis la normale. L'aspirateur le réduit à20 ;
  `E:VACPOPOUT` le rétablit à26, avec le son Popout. Ne pas convertir ces valeurs
  en impulsions verticales ! Le backend actuel ne reproduit pas encore ce
  changement temporaire de taille physique ni les phases VAC.

Prochaine action concrète : oracle des cylindres avec joueurs, port de leur
rotation/vitesse ; ensuite trajet VAC et taille temporaire de collision, avec
passage réel bas→haut sur les deux tuyaux à30/60/120Hz. Analyser HELPINERTIA et
les LIMIT locaux avant de mettre Up Race dans le menu/campagne/paquet public.

## Cylindres et aspiration raccordés — suite du 2 décembre 2026

### Cylindres

`hamsterballSpeedCylinder.ts` possède les cycles et inscriptions, en updates11ms.
Le chargeur conserve le heading entier natif269/360, la scène tourne le modèle
surX puisY, et la simulation tourne les coques des billes de2fois la vitesse.
Le roulement ordinaire est suspendu pour ces coques pendant l'inscription,
pas leur déplacement physique ; les taches de goudron suivent la même rotation.
Coque Havok du cylindre stationnaire, adaptation analogue au Swirl pour éviter
les impulsions parasites des arêtes polygonales. La vitesse native est appliquée
explicitement au lancement ; aucune impulsionY ajoutée.

Oracle `/tmp/up-cylinder-oracle.py` et `.json`, exécuté sur les instructions
originales de calcul : occupé, updates1/2/78/79/175/176 donnent les angles
−0,5/−1,25/−789,75/−809,75/−2729,75/−2749,75degrés. Après libération, vitesse
19,8999996185au premier update vide, puis0,25au198e. Angle−4740,19873046875
au200e update vide. Les écritures de lancement sont vérifiées pour269/360,
avec noDizzy100 et effacement du flag31e. L'oracle n'exécute pas la méthode
virtuelle Player+0x10 appelée après l'écriture : la collision/gravité complète
originale, les matrices et les appareils audio ne sont pas certifiés par cet oracle.
Sons identifiés et raccordés : `SpeedCylinder.ogg`, puis `explode.ogg`.

Essais Chrome : les deux billes montent les rampes originales après un lancement
horizontal dans les directions attendues. Un pas physique large produisait une
forte variation à cette vitesse : à2,9s, l'écart de hauteur du premier lancement
entre30et120Hz atteignait24unités. `hamsterballFastMotionSubsteps` subdivise les
mouvements>40unités/s pour limiter le déplacement àun tiers du rayon par sous-pas.
Même vecteur initial, aucune nouvelle boucle de rendu. L'écart mesuré descend
sous1unité, pour des échantillons pris après les pas de chaque cadence. Le pas
ordinaire reste inchangé. Ce sont des trajectoires Havok adaptées ; les tests
couvrent le lancement et les premières rampes sur3s, pas une traversée native
complète ni la réception finale du premier lancement.

### Aspirateurs

`hamsterballUpVacuum.ts` associe les suffixes VAC-IN/OUT/VEC, refuse les paires
incomplètes et conserve le vecteur de sortie normalisé. États indépendants et
propriétaire unique par appareil. Premières72updates : physique ordinaire et
contrôle suspendu. Puis bille masquée et transport piloté avec les positions de
l'oracle ; elle redevient dynamique au131eupdate àVAC-OUT. Le son original est
`Vac-o-sux.ogg`, avec gain spatial ; le trigger E:VACPOPOUT rétablit la collision
normale et émet Popout une fois lors de cette restauration.

Le backend possède au plus une sphère de collision réduite par joueur, créée
àla demande (20source=0,5monde), réutilisée et détruite après les corps. La
sphère normale existante reste0,675monde ; elle est restaurée àla sortie ou au
reset/respawn, en conservant le centre. La variable rayon sert aux conversions
centre/pieds ; elle ne devient pas une vitesse. L'absence de rayon natif exact26
sur la sphère normale est l'adaptation préexistante du prototype, conservée ici.

Le flag visuel2d4 est aussi lu : `0x401e66..0x402037` produit trois décalages
signés0..4unités source. Le port publie `hamsterballSuctionShake`, alimenté par
l'aléatoire injecté aux updates natifs. Le modèle tremble jusqu'àl'aspiration,
sans déplacer le centre physique ni la caméra. Le générateur natif complet
n'est pas repris ; les amplitudes et la quantification le sont.

Chrome30/60/120Hz vérifie les deux appareils simultanément en2P, modèles cachés
pendant le transport, tremblement avant disparition, sorties effectives en
1,43..1,47s selon le pas d'observation, restauration de collision/Popout avant
reset, billes actives sur les sols de sortie à2,5s, reset et destruction.
Captures `/tmp/up-race-native-cylinders.png` et `/tmp/up-race-native-vacuums.png`.
Les enregistrements JSON des trajectoires sont joints aux résultats Playwright.
L'écoute humaine et la fidélité physique complète au jeu original restent àvalider.

Prochaine tâche : HELPINERTIA/UNHELPINERTIA, LIMIT des plateformes mobiles,
secret Up, puis traversée complète et réception des lancements avant menu et
paquet public. Le champ World+0x4344=50 ne doit pas être interprété comme une
gravité sur la seule foi de sa valeur ; son usage ajoute un décalage àune pose.

## Up Race accessible en aperçu — 2 décembre 2026

HELPINERTIA/UNHELPINERTIA portent Player+2a4 à2,5/5. Les blocs0x406390..0x40642d
et0x462e81..0x46307a appliquent une accélération, avec masse25, conversion3,28*12,
division par25/4,25 puis pas solveur0,01 et demi-pas. Oracle exécuté :
/tmp/up-inertia-oracle.py/.json, delta vertical source−0,501839995 pour5 et
−0,250919998 pour2,5. Conversion monde par0,025/(0,011²), soit environ103,7/51,8.
Ce réglage est limité au backend Up. Les franchissements sont triés sur le
segment : un pas rapide peut traverser les deux plans dans un ordre opposé
à celui des meshes. Reset et respawn restaurent5.

La limite de vitesse horizontale absorbait l'élan dans la partie verticale du
looping. Pour Up, conserver le budget selon la norme3D corrige la réception.
Chrome30/60/120Hz vérifie les deux réceptions actives sur−52,33/−73,47, dans une
fenêtre3,75s après inscription. Ce résultat valide Havok, pas une égalité complète
avec les trajectoires du solveur natif.

Le LIMIT local de chaque LIFTER suit sa hauteur et son yaw. SECRETUNLOCK charge
Secret-Unlock et sauvegarde upArenaUnlocked ; l'arène Up elle-même reste absente.
Michel souhaite tester maintenant : Up entre au menu/sélecteur en aperçu 1P/2P,
et au paquet public, indépendamment de la campagne. La traversée automatisée
complète n'est pas encore validée ; ses essais pilotés nécessitent de suivre
les rampes et de contourner les trous plutôt que de viser les points en ligne droite.

### Correctif des premières rampes après essai de Michel

Direction de gravité confirmée dans le constructeur physique0x463146..0x46314f :
(0,−1,0), exécuté dans /tmp/up-gravity-direction-oracle.py. Up ne la retourne pas ;
les contacts HELP/UNHELP changent uniquement le scalaire. Le backend appliquait
~103,7de gravité avec l'ancienne force18,5 : rééquilibrage par le rapport103,7/30.
Plafond de vitesse et lancements inchangés. Application de la demande en force*dt,
car applyForce de Babylon9.33.2 utilise le pas1/60du plugin indépendamment de dt.

Régression Chrome sur les deux pentes natives, une bille par pente en2P :
commande normalisée0,4, sensibilité1,15, aucun boost. Avant correction, pente
gauche bloquée aux cadences30/60Hz ; après correction les deux billes rejoignent
le plateauY−98,4149 à30/60/120Hz. Les deux réceptions de cylindre restent actives.
Il s'agit de commandes analogiques synthétiques ; le confort d'un geste réel
sur le trackpad reste à confirmer par Michel.

### Retours de Michel : commandes douces, looping et survol

Le gain général3,456 est abandonné : il perturbait les commandes hors pente.
Module pur hamsterballUpControls, base18,5, aide montante conditionnelle depuis
les normales, seuil de saturation0,08. Plafond ordinaire8,4 pour Up seulement.
Une nouvelle vérification part du départ réel, traverse VAC1, rejoint le pied de
la rampe photographiée puis son sommet avec une commande plafonnée0,12, sans
boost ni téléportation. La plateformeY−98,4149 est atteinte en environ25s.

La réception n'est plus vérifiée par un seul contact bref : neuf approches du
cylindre (positions localesX0,6/1,7/2,8 etZ−0,5/0/0,5), commandeZ0,3 maintenue
jusqu'à la réception puis relâchée, bilan à5s, à30/60/120Hz. Les27cas atteignent
la plateforme et restent actifs àY−73,4732. Matériau de piste continu friction0,02,
restitution0, plafondY normal retiré pendant le lancement ; charge protégée des
commandes. Vecteur/compteur de lancement natifs conservés, adaptations Havok
explicitement distinctes du solveur original.

Survol Up : hauteur minimale courseBounds.maxY+8 et40au-dessus du point visé,
cap retourné de180°, puis alignement avec le gameplay avant gros plan. Captures
/tmp/up-opening-fixed-0.3.png et /tmp/up-opening-fixed-0.85.png inspectées.

## Up Race : pesanteur au contact et commande ordinaire — 2 décembre 2026

La lecture précédente de0x406390..0x40642d ne couvrait que la branche libre.
Appliquer en permanence son plafond5 (~103,686unités monde/s²), puis compenser
avec un gain, une poussée de pente ou un couple, était incorrect. Ces aides sont
retirées. Aucun gain d'accélération propre à Up n'a été identifié dans son
constructeur0x41e309..0x41e499, son chargement0x41e630..0x41e8b3 et son contact
0x41ead0..0x41ef40. Les commandes passent par le Player commun.

### Paramètres et preuves natives

Même exécutable local, SHA256
`f1199122e65c954da81dd61212ed0c8eea914fdc04a600df2a100f8cff189eb6`.
Exécution locale Unicorn : `/tmp/up-ground-inertia-oracle.py` et son résultat
`.txt`, depuis le dump déjà décrit. Les entrées de commande sont réinitialisées
à chaque tick de l'oracle : le bloc réutilise ses variables temporaires.
Aucun binaire ni dump ajouté au dépôt.

| Élément vérifié                 | Comportement natif                                                                | Port Up                                                                           |
| ------------------------------- | --------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| Direction                       | Constructeur physique : (0,−1,0), aucune inversion Up                             | Descendante                                                                       |
| Commande au sol                 | 0x404876..0x4049f8 : projection sur le plan, sans augmenter la norme              | Projection de la commande de base18,5 ; couple et compensation supprimés          |
| Diminution au contact           | 0x40629a..0x40638b : coefficient×0,5, minimum0,25 avec commande,1,25 au repos     | Même récurrence, ticks11ms, état propre à chaque bille                            |
| Reprise hors contact            | 0x406181..0x406289 : coefficient×1,5, plafond Player+2a4                          | Même récurrence et plafond                                                        |
| HELP/UNHELP                     | 0x41eafe/0x41eb23 : plafond2,5/5, sans changer directement le coefficient courant | Déjà raccordé aux plans près de GOAL ; modifie désormais le plafond seulement     |
| Paramètres communs              | Masse25, amortissement linéaire natif0,556 ; aucune surcharge Up trouvée          | Paramètres Havok communs conservés ; ce n'est pas le solveur natif                |
| Plafond ordinaire               | Aucun plafond spécifique Up trouvé                                                | Retrait du8,4 ajouté précédemment ;11,2 commun aux courses ChaChaBall             |
| Cylindres                       | 176updates occupés, vitesse source65, pas d'impulsion verticale supplémentaire    | Règles existantes conservées ; état de passager transmis explicitement au backend |
| Aspirateurs, ascenseurs, bouton | Timings, sorties, hauteurs et bonus des audits précédents                         | Inchangés, régressions navigateur conservées                                      |
| Temps de course                 | 40/35/30s selon difficulté, par25s                                                | Inchangé                                                                          |

Séquences mesurées depuis5 : avec commande,
`2,5 → 1,25 → 0,625 → 0,3125 → 0,25`, puis0,25.
Au repos : `2,5 → 1,25`, puis1,25. Reprise depuis0,25 :
`0,375 → 0,5625 → 0,84375 → 1,265625 → 1,8984375 → 2,84765625 → 4,271484375 → 5`.
Les résultats float32 de l'oracle diffèrent des valeurs décimales de quelques ULP.
Le test natif de repos est exactement la somme des deux composantes horizontales,
y compris leur annulation diagonale ; conservé et testé.

### Limites de la traduction Havok

Le choix de branche natif exploite ses propres records de collision :
0x405eee..0x405f00 combine leur type, un flag de contact et le flag0x5b.
Ce dernier est calculé par projection de la commande sur le contact, normalisation,
puis produit avec la direction de pesanteur (seuil−0,01) à0x405cfd..0x405e28.
Havok ne fournit pas ces records. Le port emploie le support observé pour le
roulement ordinaire et conserve la branche libre pour les lancements rapides.
Pendant l'inscription native au cylindre, sa coque Havok stationnaire conserve
également cette branche ; un simple contact physique n'inscrit pas le passager.
Cette correspondance est une adaptation, pas une exécution intégrale du Player natif.

Autre écart mesuré : avec le même produit gravité×facteur, référence103,686 et
facteur0,05, Havok annule les faibles vitesses au contact ; référence5,1843 et
facteur1 permet leur accumulation. Le backend utilise donc le minimum de contact
comme référence, et des facteurs1..20 par bille. Aucune augmentation de commande,
aucun couple, aucune traction automatique. Les huit familles de pentes régressent
si l'ancienne référence maximale est réintroduite. Désactiver le sommeil et
supprimer les frottements n'avaient pas suffi ; ces essais ont été retirés.

Les premières rampes, leurs raccords et les familles de pentes restent testées.
Nouveau parcours navigateur : départ au repos au pied de chacun des deux accès
finaux, commande plafonnée0,2, aucun boost, montée puis contournement de la paroi
latérale du rectangle GOAL, entrée par son extrémité et événement GOAL effectif.
La réception du looping vérifie désormais un freinage piloté après réception :
l'ancien arrêt automatique dépendait de l'excès de pesanteur/frottement. Ne pas
confondre une réception contrôlable et une bille qui s'immobiliserait sans commande.
Le confort d'un geste réel et une traversée complète restent à valider par Michel.

Les neuf approches du looping sont isolées dans neuf mondes physiques : à30Hz,
un cas lancé seul passe mais sa réutilisation après plusieurs téléportations
dans un même monde donne un contact de coque différent et manque l'inscription.
L'isolation conserve les neuf positions et les assertions de réception/freinage ;
elle ne certifie pas ces téléportations successives. Ce cas de reset Havok reste
à investiguer séparément, sans le masquer par une augmentation des commandes.

## Tower → Up, barre du second cylindre et contacts fugitifs — 3 décembre 2026

Up entre à la suite de Tower dans la campagne : indices natifs1/4/2/3/5/6,
numéros humains1..6. Suppression du marqueur aperçu ; aucun doublon au menu.
Scores et réserve de temps sont conservés par joueur ; Up reste le dernier
parcours disponible, puis retour au titre.

### Reproduction et source native

Approches au sol du second cylindre : positionX=origineX+1,2,
Z=origineZ+0,6/1,7/2,8, Y=origineY−0,5 avant la marge de spawn ; commandeX−0,25,
sensibilité1,15, aucun boost. Avant correction : le vecteur natif−65source est
transformé en forte vitesse verticale au premier contact de la barre violette,
puis retour au plateau de départ. Le test ancien avec spawn au centre du cylindre
ne traversait pas cette barre et ne couvrait donc pas ce cas.

Collision enregistrée dans /tmp/up-second-impact.mjs/.log : hb-wall-collider,
point proche(−68,3529,−67,49094,44,98345). Géométrie source identifiée dans le
batch74 anonyme non texturé : barreX−68,60809..−68,35809,
Y−67,86871..−67,49371, Z43,08314..47,08314.

0x44a979..0x44a983 ne se contente pas d'affecter la vitesse : appel virtuel
Player+0x10. La vtable0x4f9134 pointe vers0x403b10, la mise à jour du Player,
dont l'appel physique est à0x404b80. Oracle du corps0x462e81..0x46307a :
vitesse65 amortie en64,63860321044922, déplacement immédiat identique en unités
source, soit1,6159650802612306monde. Pas de déplacement vertical initial.
Le port avait omis ce premier déplacement avant de remettre la vitesse à Havok.

### Traduction retenue, limitée à la barre traversée

Les capots horizontaux des barres fines proches du cylindre sont repérés une
fois depuis les triangles anonymes non texturés. Au lancement uniquement, si
le premier déplacement natif traverse une de ces barres depuis son côté d'entrée,
le port remet la sphère au point d'arrivée de ce pas, avec le dégagement minimal
nécessaire au rayon Havok au-delà de cette seule barre (marge0,01monde).
Cela évite qu'un chevauchement de l'extrémité soit résolu vers le haut par les
contacts bilatéraux Havok. Aucun gain de vitesse, aucune impulsion verticale,
aucune suppression de collision de la barre, aucun repositionnement des billes
qui sont déjà au-delà. Les autres murs restent solides. Le premier looping
conserve son intégration Havok lorsque ce premier déplacement ne traverse pas
de barre. Cette résolution d'extrémité est une adaptation, pas une prétention
d'exécuter tout le Player natif dans Havok.

Un essai de matériau spécifique à la seconde piste a été retiré : il ne corrigeait
pas la réception. Les matériaux de terrain de la livraison précédente sont conservés.

### Réception : conserver les collisions à l'intérieur d'une image

Après la correction de la barre, un cas30Hz arrivait réellement sur la piste mais
mourait : un contact puis un Ended dans les sous-pas laissait hasContact=false
au relevé de fin d'image. Le compteur aérien natif continuait donc jusqu'à1s.
Le backend mémorise désormais les contacts de l'image pour Up, indépendamment
de leur présence finale. Le compteur se réinitialise à ce contact fugitif,
comme celui du corps natif au contact. Les chutes ordinaires sans contact,
les surfaces LIMIT/BREAK et les autres courses ne changent pas.

Neuf approches au sol (3positions×30/60/120Hz) vérifient un lancement unique,
une réception au-dessus deY−52,6, une bille active et au sol à8s, X<−95 ; le
plateau comprend aussi les rampes vers GOAL, donc un seulY horizontal ne le décrit
pas. Le test du premier looping reste distinct et conserve ses neuf approches.

Attention à l'annotation historique du champ320 : le bloc0x403bdc..0x403e26
construit un effet visuel lorsque ce compteur est non nul. Le nom « noDizzy100 »
du port n'est donc pas une preuve que320 soit une protection native. Ne pas
réutiliser cette ancienne interprétation pour désactiver les règles de chute.
