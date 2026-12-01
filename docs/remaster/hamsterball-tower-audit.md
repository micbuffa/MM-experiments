# Tower Race — début du portage, 1er décembre 2026

La version publiée conserve quatre parcours. Tower Race est le cinquième dans
RaceData.xml, après Dizzy, mais son terrain se nomme Level4.MESHWORLD. L'identifiant
interne4 appartient déjà à Cascade ; réserver5 au futur parcours et à sa musique.
Aucun ajout au menu avant le portage des mécanismes.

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

## Premier mécanisme porté : cycle isolé de la catapulte

`hamsterballTowerCatapult.ts` reproduit le cycle d'angle, sans intégration runtime :

- E:CATAPULTBOTTOM arme une attente50updates (0x417e33..417e40).
- À l'update suivant l'attente, angle0→−0,25 puis×1,5, donc premier angle−0,375.
- Multiplicationfloat32×1,5 par update et limite−45° (0x43d4ee..43d51e).
- À−45°, événement de lancement unique ; l'original déplace la bille autour du
  pivot puis applique sa trajectoire. Cette partie n'est **pas encore portée**.
- Compteur de maintien50, décrémenté dès l'update de lancement, puis retour
  +1°/update vers0 (0x43d6ca..43d739).

Tests déterministes : début du mouvement à l'update51, lancement63 (693ms),
premier retour112, repos156. Aucun timer réel, BabylonJS ou physique inventée.
La sortie `snap` désigne le début du mouvement ; son SFX reste à identifier via
la ressource native+0x490 avant raccordement au moteur audio.

## Prochaine action concrète

1. Relier la catapulte au contact E:CATAPULTBOTTOM et à la pose de la bille,
   décoder le champ1104 (impulsion), la variante1100 et le son+0x490.
2. Tester maintien/rotation/libération avec Havok ; ne pas relancer la bille par
   collision impulsive du mesh animé. Comparer les timings avec l'original.
3. Porter ensuite les deux trappes, le pont-levis, les masses, le moulin,
   Chomper et les tourelles ; associer leurs triggers/SFX et le secret.
4. Ajouter Tower au catalogue/menu et au paquet publié seulement quand le parcours
   devient testable. Les quatre parcours existants reviennent au titre en attendant.

Sources : installation locale, désassemblage du dump déjà préparé ; traces
`/tmp/hb-tower-setup.txt`, `/tmp/hb-tower-loader.txt`,
`/tmp/hb-tower-catapult-motion.txt`, `/tmp/hb-tower-catapult-trigger.txt`.
Aucun dump ni mesh original supplémentaire ajouté au dépôt. Pas de nouvelle
partie Windows observée pour Tower ; cette étape établit le début du portage.
