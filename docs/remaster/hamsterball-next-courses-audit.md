# Suite du portage : Tower Arena et Up Race

Première analyse locale du programme original, 1er décembre 2026. Travail
préparatoire ; ni l'arène ni Up Race ne sont encore annoncés jouables.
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
