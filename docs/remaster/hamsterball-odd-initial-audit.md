# Odd Race : inventaire initial — 4 décembre 2026

Statut : audit commencé, aucun ajout au catalogue jouable ni annonce de
portage terminé. Expert reste la dernière course de la campagne à ce stade.

Référence : installation PC V3.10 et même SHA256 de binaire que les audits
Expert. Level6.MESHWORLD contient20614sommets/10628triangles,140points sûrs,
deux petits BadBalls et aucun piège. Level6-Lifter contient234sommets et
160triangles, dont une limite embarquée. Hachages et inventaire conservés dans
`third_party/hamsterball-odd-inventory.json` ; fichiers natifs ignorés.

RaceData : TIME30/PAR20, médailles80,7/61,8/48/44,6, CAM1,28. Musique
Ninja Hamster, ordre38/reprise3A. Aucun rendu WAV ni paquet Odd n’est encore livré.

Entrées natives repérées : constructeur419810, chargement419900, marqueurs
419ab0, contacts419b80 et update41a320. L’entrée41a720 délègue à4106b0 ;
son rôle exact reste à confirmer, elle ne prouve pas une caméra particulière. LIFTER crée443070,
**pas** le mécanisme Up44a0e8 : ne pas substituer un cycle existant sans preuve.

Le callback de contact reconnaît :

- GRAVITY avec TYPE NORMAL/X/Z ; des points sûrs portent aussi [X]/[Z].
- JUMPFIRST/JUMPSECOND, JUMPPIPE1/2 et limites de tubes distinctes.
- SHRINK/SHRINKCENTER, GROWSOUND/GROW et petits drapeaux.
- DROPLIFT, PIPERANDOM/PIPERANDOM1/2 et SWALLOW.
- LIMIT, LIMITX, LIMITZ, LIMITPIPE1 et LIMITPIPE2.

La prochaine étape est de suivre l’écriture **et la consommation** des états
NORMAL/X/Z, avant de toucher au backend. Il faut vérifier les axes de gravité,
les contacts/supports et limites, les repères de commande/caméra en1P/2P,
puis le rétrécissement, les passages de tubes et le lifter. Les petites tailles
BadBall18 et SPINDISTANCE doivent être décodées ; les paramètres actuellement
portés pour les adversaires ordinaires ne suffisent pas à certifier ce niveau.

Prévoir des tests purs comparés aux instructions natives, puis des scènes
Chrome pour chaque changement d’axe et pour les deux trajectoires de tubes.
Importer la géométrie seule ne constituerait pas le portage de ce parcours.

## Première preuve de gravité exécutée

Les blocs de contact419c42/419c91/419ce4 écrivent player+748 (0/1/2) et
le vecteur du corps player+1a4→+c8c : NORMAL=(0,−1,0), X=(−1,0,0),
Z=(0,0,+1). Le callback invalide ensuite l’état associé et copie le mode en+f8.
Le corps de calcul462f40..462ff8 consomme les trois composantes, pas seulementY.

L’oracle Unicorn exécute les écritures et ce bloc consommateur avec corps
synthétique, grandeur10 et pas1 : vecteurs obtenus(0,−15,0), (−15,0,0),
(0,0,15). Le coefficient secondaire chargé à4f91ec vaut0,5.
Ces nombres isolés ne définissent pas à eux seuls l’intégration complète ;
aucun coefficient15 n’est ajouté au backend sur cette seule base.
Preuves numériques : `third_party/hamsterball-odd-gravity-evidence.json`.
Restent à tracer le pas réel, les chemins de support/contact et la caméra,
notamment les callbacks406267..406289,409e43 et41a720.

Côté port actuel, `createHamsterballPhysics.ts` utilise encore `normal.y` pour
orienter et choisir le support et un facteur de gravité scalaire par corps.
Le premier incrément jouable Odd devra donc définir le support par rapport
au vecteur de gravité individuel et vérifier deux joueurs sous axes distincts.
Changer uniquement la gravité mondiale casserait ce cas ; aucune modification
sur cette base n’est incluse dans la livraison Expert Arena.
