# Suite du portage : Tower Arena et Up Race

Première analyse locale du programme original, 1er décembre 2026. Travail
préparatoire initial ; Tower Arena est désormais jouable localement
(2 décembre), Up Race reste en préparation.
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
