# Product

<!-- impeccable:product-schema 1 -->

## Platform

adaptive

## Users

Des gens qui mangent dehors et veulent savoir quel plat commander, et où. Ils notent un plat précis (pas un restaurant en général) et consultent les notes des autres sur une carte. L'app n'est pas limitée à une ville : Dakar sert de jeu de données de démonstration, sans ancrage local imposé.

## Product Purpose

YouTag est une carte collaborative de plats notés. Chaque « spot » associe un restaurant, un plat, une note sur 10, une photo et un type de cuisine à une position. Publier des spots rapporte de l'XP, des niveaux et des badges, et alimente un classement.

## Univers

YouTag est un refuge de bons plans, rangés en trois univers qui partagent la même carte et la même note sur 10 :

- **Restos** : on note un plat précis, rattaché à un restaurant. L'autocollant du lieu affiche son meilleur plat.
- **Clubs** (clubs et bars) : on note le lieu lui-même. L'autocollant affiche la moyenne des avis.
- **Activités** (sorties, sport, culture, parcs) : on note le lieu lui-même, comme pour les clubs.

Les trois onglets du bas changent l'univers affiché sur la carte. Le profil et le classement s'ouvrent depuis l'avatar en haut de la carte.

## Positioning

La note porte sur le plat, pas sur l'établissement, et elle est posée sur une carte par quelqu'un dont on voit le niveau.

## Operating Context

Usage au téléphone, une main, souvent en déplacement ou à table. Trois gestes principaux : parcourir la carte, ouvrir un spot, publier un spot (position, plat, note).

## Capabilities and Constraints

- Expo SDK 54, React Native 0.81, New Architecture, react-native-maps, Supabase (mode démo sans configuration).
- Écrans : authentification, carte (filtres Tous / Top / Récents), fiche spot, ajout en trois étapes, classement, profil (XP, statistiques, badges, mes spots).
- Niveaux : Curieux, Gourmand, Gourmet Explorer, Critique, Chef, Légende, Dieu de la fourchette.
- Types de cuisine actuels : sénégalais, français, asiatique, africain, fast-food, autre.

## Brand Commitments

- Le nom est « YouTag » (choisi le 2026-12-23, en remplacement de ForkMap). Disponibilité de marque et de stores non vérifiée.
- Le logo est « Le 10 » : un autocollant de note vert marqué 10, coin décollé, sur fond jaune banane.
- Aucun élément visuel existant n'est à conserver (carte blanche confirmée le 2026-12-23).
- La refonte ne doit ni faire « généré par IA » (fond noir, accent néon, emojis, cartes génériques), ni ressembler à un concurrent (Google Maps, TripAdvisor, Uber Eats), ni être trop sage.

## Evidence on Hand

Cinq spots et cinq profils de démonstration dans le code. Pas de photos réelles, pas de logo dessiné, pas de témoignages.

## Product Principles

1. Le plat et sa note passent avant tout le reste.
2. La carte est l'écran principal ; tout y ramène.
3. Le jeu (XP, badges, classement) récompense la contribution sans décrédibiliser les notes.
4. Publier un spot doit tenir en moins d'une minute.
