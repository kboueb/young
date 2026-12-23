# Design : YouTag, « Autocollants »

La note d'un plat est un autocollant qu'on colle sur la carte. Tout le système vient des étiquettes de fruits : ovales découpés à liseré blanc, couleurs franches, chiffres très gras, pose légèrement de travers.

Les tokens vivent dans `src/theme/index.ts`, les primitives dans `src/components/ui.tsx` et `src/components/Sticker.tsx`. Aucun écran ne déclare de couleur ou de police en dur.

## Couleur

Thème clair, choisi pour un usage dehors, en plein jour, téléphone en main.

| Rôle | Token | Valeur |
| --- | --- | --- |
| Fond | `ground` | `#EEF3EA` |
| Surface | `surface` | `#FFFFFF` |
| Surface en creux | `sunk` | `#E1E9DC` |
| Filet | `line` | `#CBD6C6` |
| Texte | `ink` / `inkSoft` / `inkMuted` | `#10231A` / `#3D5146` / `#56685D` |
| Action, sélection, progression | `leaf` | `#128247` |
| Note 8 et plus | `leaf` | `#128247` |
| Note de 6 à 8, XP, premier du classement | `banana` (texte `bananaInk`) | `#FFD426` |
| Note sous 6, déconnexion, j'aime | `tomato` | `#D8361F` |

Il n'y a plus de bleu : le vert feuille du logo porte aussi les actions, la sélection et la progression. Vert, jaune et rouge restent les couleurs des notes ; `scoreTone(score)` est la seule source de cette correspondance. Le texte secondaire est teinté de vert, jamais gris neutre.

## Typographie

- Sofia Sans Condensed 900 et 800 : titres d'écran en capitales, chiffres (notes, XP, rangs), toujours en chiffres tabulaires.
- Sofia Sans 400, 600, 700 : texte, libellés, boutons.
- Les polices portent leur graisse : ne jamais ajouter `fontWeight`.
- Taille minimale 13. Pas de petites capitales espacées en guise de libellé.
- Les notes s'écrivent à la française : `9,5`, via `formatScore`.

## L'autocollant

`ScoreSticker` est la signature. Règles :

- ovale de ratio 0,7, liseré blanc, filet intérieur, ombre courte décalée vers le bas ;
- inclinaison stable entre -6° et 6°, dérivée de l'identifiant (`tiltFor`) : un autocollant ne bouge jamais d'un rendu à l'autre ;
- sur la carte, la largeur grandit avec la note (`pinWidth`, de 44 à 64) ;
- sélectionné : liseré vert feuille, redressé à 0°, légèrement plus grand.

Variante : `RoundSticker` (badges, sur une planche blanche).

## Logo

« Le 10 » : un autocollant de note vert marqué 10, coin décollé. Il s'affiche comme une image (`assets/logo/sticker.png`) en haut de la carte et sur l'écran de chargement ; sur fond jaune banane pour l'icône d'app. Sources vectorielles dans `assets/logo/`.

## Composants

- `Button` : pilule de 52 de haut. `primary` vert feuille (celui du logo et des meilleures notes), `secondary` blanc à contour encre, `danger` teinte tomate.
- `Segmented` : contrôle segmenté, segment actif encre.
- `Field` : libellé au-dessus du champ, contour vert feuille au focus.
- Listes : lignes séparées par des filets, pas de cartes bordées identiques.
- Icônes : Material Community Icons uniquement. Aucun emoji.
- Cibles tactiles de 44 minimum.

## Mouvement

- Appui : échelle 0,97 et légère baisse d'opacité, 110 ms (`PressableScale`).
- `StickIn` : un autocollant se pose depuis une échelle 1,14, 280 ms. Réservé aux moments rares : écran de connexion, gain d'XP.
- Fiche spot : entrée 320 ms sur la courbe de feuille iOS, glisser pour fermer (distance ou vitesse), retour en ressort.
- Les onglets ne s'animent pas.
- Mouvement réduit : les opacités restent, les échelles et translations disparaissent.
- Haptique : une sélection par changement de note, un succès à la publication.

## Ton

Tutoiement, phrases courtes, les boutons nomment leur action (« Noter un plat », « Coller ma note »). Les erreurs disent ce qui s'est passé et quoi faire.
