# Neon Arena et Expert Race — 4 décembre 2026

## Référence et périmètre

Même installation PC V3.10 locale que Neon Race. Binaire SHA256
`f1199122e65c954da81dd61212ed0c8eea914fdc04a600df2a100f8cff189eb6`.
Les géométries `.MESHWORLD` et `.MESH` sont importées directement, sans
reconstruction du terrain. Aucun second binaire Gold3.0 n’a été comparé.
Les exécutables, dumps et vidéos restent locaux et ignorés.

Les relevés numériques, hachages et inventaires sont dans
`third_party/hamsterball-expert-evidence.json`. Unicorn2.1.4 exécute les blocs
arithmétiques sur des objets synthétiques ; les appels graphiques, audio et
listes du jeu ne sont pas exécutés par cet oracle. Les adresses ci-dessous
permettent de distinguer cette preuve de l’audit statique et du port Havok.

## Neon Arena

- Chargement0x429e60 : Arena-Neon, LevelDark-FlickRing, cinq plateformes et
  un BadBall. `FLICKRING` appelle0x44c060, le
  même plancher cyclique que Neon Race. Ce n’est pas le rotateur0x44c470.
- Anneau :420 triangles N:BUMP ; phase initiale aléatoire0..99, phases75
  mises à jour, clignotement toutes5, collisions retirées seulement en phase2.
- Contact0x42a445 : vitesse source horizontale×5, minimum5/maximum8,
  Y annulé. Vitesse nulle conservée nulle. Six entrées vérifiées par exécution.
- Acteurs jaunes autoéclairés. La fin du chargeur0x42a117..0x42a1b8 crée
  **une** lumière ponctuelle jaune10,10,0, portée400.0x42a2b0 la place à la
  moyenne des X/Z des joueurs, Y30 fixe. Ce n’est pas la caméra et ce ne sont
  pas les deux lumières de Neon Race. Le premier relevé incomplet du chargeur
  avait omis cette allocation ; le code et les tests retiennent la version complète.
- Catalogue104, musique7, secret7 ; duel2P indépendant, durée60 secondes.

## Expert : règles et modèles

Terrain Level5 :27277 sommets,14737 triangles et80 points sûrs.
TIME30/PAR20, médailles61,2/48/39,5/34 ; bonus de difficulté+10/+5/+0.
Musique Fight! : ordre08, reprise09, introduction6,664s, fin51,108s.

| Élément           | Chaîne native et comportement porté                                                                                                                                                                                                                          |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Marteau Bonk      | 0x418e10→0x43eca0 ; CALLHAMMER, HAMMERCHASE. Zone HAMMERAREA1..4, cible proche, anticipation35 mises à jour bornée à la zone et repli HAMMERSAFESMACK. Montée, angle×1,15, impact à90°, attente25, retour−10°. Modèle Level5-Bonk.                           |
| Six ventilateurs  | 0x43fe90/0x4404c0 ; réveil à550 unités, apparition par profondeur×0,9, vitesse+0,2, cycle61→31 ; SLOW borne8, SUPER gain1,9. Région orientée et distance à l’axe, atténuation60..200. Variantes UP et Frenzied conservées. FanBody et Fanblades séparés.     |
| Deux scies        | 0x4413d0/0x4415c0 ; ALERT et ACTIVATE distincts. Émergence×0,95, rotation+0,1 bornée25. Déplacement−Z pour1, +X pour2, accélération0,3 ; suppression après5000 unités. Sawblade tourne, SawFace/SawFace2 restent droits avec leur oscillation et échelle0,7. |
| Quatre demi-ponts | Franchissement SAW1-BREAK/SAW2-BREAK : une moitié aléatoire du groupe tombe.0x441200 puis0x441040 : déplacement initial−6, attente50, vitesse×1,08 bornée50, roulis signé ; suppression sous−20000. Aucun retour périodique.                                 |
| Cinq juges        | ALERTJUDGES les fait émerger avec délai100..149, profondeur400×0,8. Zones SCORE1/5/7/9 : notes aléatoires bornées0..10, sans ajouter ces notes au score de course. HammyJudge à1,5 et panneaux de notes propres à la scène.                                  |
| Cloche            | E:BELL : oscillation native, Bell.ogg, réserve500 centisecondes.0x419749 et0x458e20 réutilisent le transfert+5 centisecondes/mise à jour après100 mises à jour, et la notification+5 déjà utilisée par Up.                                                   |

Pipsqueak omet BONK/FAN/SAWBLADE et secrets, comme les gardes du chargeur.
Les groupes SAFESWITCH(A..E), JUMP, NODIZZY et les passages de tube passent
par les gestionnaires communs. Le secret Expert persiste séparément ; aucune
Expert Arena factice n’est ajoutée au menu.

## Grand saut final : vérification demandée par Michel

Le callback natif E:JUMP0x4195a4 ne donne aucune impulsion. Il protège les
commandes10 mises à jour et les vertiges200. Le lancement vient de la descente.
Le premier essai Havok plafonné à11,2 échouait avant la rive opposée.
Expert utilise maintenant l’inertie/gravité native déjà auditée dans Up
(0x406181..0x40642d) et conserve la vitesse produite par la pente ; le plafond
artificiel horizontal et Y ne suppriment plus cette énergie dans Expert.
Les sept autres courses gardent leur comportement. Les collisions rapides
restent subdivisées selon la distance parcourue ; aucune impulsion de saut
ni téléportation au-dessus du vide n’est ajoutée.

Le test Chrome utilise les vrais triangles et la simulation complète, part à
l’arrêt à X120/Z−100 sur la descente, puis applique une commande vers−Z et une
correction latérale bornée pour rester sur la rampe, sans boost. À30/60/120Hz,
il exige un vol au-dessus du vide, E:JUMP/Fwing, puis un contact au sol après
Z−148 avec un joueur actif, sans événement fall/shatter. Le point de départ
est un fixture de test ; il ne constitue pas une traversée humaine du niveau
entier. Les trajectoires JSON et captures restent dans les résultats locaux.

## Architecture et limites de présentation

`hamsterballExpertMechanics` porte les états purs ; `createExpertMechanisms`
possède leurs instances et fournit les mêmes poses à Babylon et Havok.
La simulation cadence les mises à jour à11ms, y compris le survol ; aucun
obstacle n’utilise la cadence de dessin. Réinitialisation des phases, contacts,
poses, collisions et bonus à chaque nouvelle partie.

Havok et les avatars ChaChaBall restent une adaptation du solveur et des
personnages originaux. Les cartes des juges utilisent du texte Canvas, et
l’atténuation/mix des boucles fan-blow/saw adapte les sons locaux à WebAudio ;
ce n’est pas une reproduction du raster, des polices ou du mix DirectSound.
La scène possède meshes/matériaux/textures, le backend ses corps/formes et
l’audio ses sources ; ils sont libérés au changement de course. Aucun nouvel
observer, moteur, timer ou moteur physique n’est introduit.

Les résultats de la livraison et la validation humaine restant à effectuer
sont consignés dans HANDOFF.md et docs/VALIDATION.md.
