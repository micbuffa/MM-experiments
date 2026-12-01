# Durées des cinq premiers parcours — audit du 1er décembre 2026

Valeurs vérifiées dans `Hamsterball/RaceData.xml` et le désassemblage local de
l'exécutable original. Les fichiers originaux et le dump restent locaux.

| Parcours          | TIME XML | Pipsqueak | Normal | Frenzied |
| ----------------- | -------: | --------: | -----: | -------: |
| Beginner Race     |       60 |        70 |     65 |       60 |
| Cascade Race      |       50 |        60 |     55 |       50 |
| Intermediate Race |       45 |        55 |     50 |       45 |
| Dizzy Race        |       40 |        50 |     45 |       40 |
| Tower Race        |       35 |        45 |     40 |       35 |

Il s'agit des secondes du compteur, avant ajout d'une réserve de campagne.
Tower est audité et sélectionnable séparément comme aperçu en cours ; il ne fait
pas encore partie de la campagne.

## Origine de la correction

- Le chargeur XML (`0x413ebe`) convertit TIME en centièmes dans le champ2998.
- `0x42d4c5..0x42d4f5` ajoute1000centièmes en difficulté0 (Pipsqueak),
  500 en difficulté1 (Normal), zéro en difficulté2 (Frenzied).
- L'ancien portage appliquait +5/0/−5 au XML. Cela retirait5secondes dans
  **les quinze combinaisons**. Les indications +5/−5 sont relatives au mode
  Normal, pas à TIME brut. Cette lecture remplace l'interprétation précédente.
- `PAR` et les seuils de médailles sont des données distinctes de TIME ; ils
  ne servent pas à initialiser le compte à rebours.

## Cadence et réserve

La boucle du parcours retire un centième entier par update logique natif
(`0x40ffcb`, compteur de joueur+1c de la liste+3628). Un update dure11ms :
100updates retirent1seconde affichée en1,1seconde de simulation. Le portage
retirait auparavant directement le temps écoulé ; il utilise désormais les
updates natifs et des centièmes entiers pour éviter la dérive numérique.
Le chrono de l'arène reste distinct.

`0x42d542..0x42d5b2` réinitialise la réserve des deux premiers parcours,
puis place la nouvelle allocation dans le bonus à ajouter. Le temps restant de
Cascade est donc conservé pour Intermediate, puis pour Dizzy et Tower.
Une sélection directe au menu démarre sans réserve. Chaque joueur conserve
sa propre réserve ; un redémarrage du parcours retrouve sa réserve d'entrée.
Le portage additionne les valeurs dès le chargement : l'animation originale de
transfert vers TIME POOL n'est pas reproduite dans cette livraison.

Traces de travail locales : `/tmp/hb-race-time-assignment.txt`,
`/tmp/hb-time-course-loop.txt`. Il s'agit d'une vérification des données et du
code natif, pas d'un chronométrage vidéo d'une nouvelle partie Windows.

## Vérification du portage

`hamsterballTimer.test.ts` contrôle les quinze allocations, la cadence en
centièmes, l'absence de dérive et le report. Le test de simulation vérifie les
réserves distinctes des joueurs et le reset. Les campagnes Chrome1P/2P
contrôlent les allocations initiales puis le cumul ; le test Pipsqueak contrôle
l'affichage50s et le chargement du Dizzy facile.
