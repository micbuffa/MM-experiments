# Expert Arena et consommation du vent — 4 décembre 2026

## Source locale

Même binaire PC V3.10 que le port Expert. Relevés et hachages dans
`third_party/hamsterball-expert-arena-evidence.json`. Le fichier original
Arena-Expert contient1121sommets/723triangles, quatre marqueurs FAN,
quatre plateformes, cinq points sûrs, STANDS et aucun BadBall. Le modèle
Arena-Stands et les deux modèles FanBody/Fanblades sont ceux déjà chargés.
Les bornes/limites du fichier dépassent largement le disque principal ; ne pas
reconstruire son terrain à partir d’un simple cercle ni supprimer ces données.

## Cycle natif porté

Constructeur0x425c10, chargeur0x425d00, marqueurs0x425dc0.
Chaque FAN appelle le même constructeur0x43fe90 que la course. Le chargeur
pose fan+10f5=1 : cela interdit le réveil par proximité. SUPER reste reconnu,
mais aucun des quatre marqueurs de ce fichier ne porte cette variante.

Le scheduler0x425ee0..0x4260ac appelle la base d’arène puis consulte
le drapeau3a48. Il reste suspendu pendant la présentation. Après le départ :

1. Compteur initial1000, diminué une fois par mise à jour native11ms.
2. À500 : sélection aléatoire d’un ventilateur et appel440310(0). Celui-ci
   réveille l’objet, démarre son apparition et ses sons.
3. À0 : tous les ventilateurs reçoivent stopped=true, puis nouveau compteur
   `1000 + randomMasked512 % 500`, donc1000..1499. Leur décélération et leur
   descente se poursuivent dans le contrôleur existant ; ce n’est pas une
   disparition instantanée au changement du compteur.

Unicorn exécute le scheduler réel avec une liste synthétique de quatre fans,
la base d’arène interceptée et une table aléatoire explicitement initialisée.
Cent mises à jour d’ouverture ne changent pas1000. Activations observées aux
mises à jour500/1873/3228, arrêts1000/2373/3728, délais1373/1355/1338.
L’activation audio est interceptée ; les choix, compteurs et stores d’arrêt
sont exécutés dans le code original. Le test pur reproduit ces checkpoints.

## Correction du vent pour Expert Race et Arena

Le premier lot2c96291 appliquait le vecteur calculé par les fans comme une
augmentation de vitesse. La lecture du consommateur Player0x4065e7..0x40662e
montre que player+2c0 est un **tampon de déplacement**, ajouté à la position
puis effacé ; la vitesse du corps n’est pas changée.

L’oracle exécuté conserve la vitesse3/4/5, transforme la position100/200/300
en103,25/200/300 pour un offset3,25/0/0, puis remet les trois composantes du
tampon à0. Le port applique désormais offset×0,025 par mise à jour native via
setMarblePosition, sans division supplémentaire par11ms ni modification de
velocity. Une valeur nulle ne réécrit pas inutilement la position.
Le test de régression échouerait avec l’ancienne accumulation de vitesse ou
une conversion de taux erronée. Ce correctif concerne aussi la course Expert.

## Intégration

Catalogue105, secret8, musique Fight!8,60secondes, duel2P indépendant de la
campagne. Le contrôleur Expert partage les états Fan et les poses, avec un
mode d’arène qui possède le scheduler et refuse les réveils par proximité.
Le snapshot reste purement descriptif. Le passage playing est injecté depuis
la simulation ; le gel du compteur de match ne suspend pas les obstacles.

Le cinquième bouton a révélé un débordement du menu hors du viewport. La
fenêtre des courses reçoit une hauteur bornée et un défilement interne,
vérifiés en360×500 et dans le lancement normal de l’arène.

Le test Chrome utilise les vrais modèles et Havok : quatre fans/paires de
pales, aucune activation durant l’ouverture, un seul fan qui émerge à la fois,
décélération après arrêt, compteur réinitialisé et caméra commune2P.
Sur une position praticable X0,064/Z4, le vent déplace la bille dans le sens
attendu sans créer de vitesse horizontale ; la bille reste active. La capture
locale est/tmp/mm-expert-arena.png. Les fixtures ne sont pas une partie humaine.

Les cartes, avatars, mix WebAudio et solveur Havok restent les adaptations
expliquées dans l’audit Expert Race. Résultats de livraison dans HANDOFF.md et
VALIDATION.md ; aucune nouvelle archive/exécutable commercial n’est ajouté.

Le test natif `0x464e70` exclut les bords du triangle local
`(420,0),(-550,750),(-550,-750)` (pointe100 en Frenzied).
Vingt-deux échantillons exécutés dans Unicorn confirment notamment que
`(300,150)` est hors du souffle malgré son appartenance à la boîte englobante.
Le contrôleur utilise maintenant ce triangle strict ; régression unitaire
comparée aux résultats numériques conservés dans les preuves de l’arène.
