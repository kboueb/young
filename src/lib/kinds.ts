import type { IconName } from "../components/ui";
import { categoryIcon, categoryLabels, cuisineIcon, cuisineLabels, type CuisineType, type PlaceKind, type Restaurant, type Spot } from "../types";

export const KIND_ORDER: PlaceKind[] = ["resto", "club", "activity"];

interface KindInfo {
  /** Libellé de l'onglet. */
  tab: string;
  /** Icône de l'univers : son onglet, ses marqueurs, un lieu sans photo. */
  icon: IconName;
  /** Bouton principal de la carte. */
  cta: string;
  /** Titres des trois étapes de l'ajout. */
  steps: [string, string, string];
  /** Libellé du choix de type à la création d'un lieu (clubs et activités). */
  categoryLabel: string;
  /** Libellé du champ prix. */
  priceLabel: string;
  wordsPlaceholder: string;
  photoLabel: string;
  /** « 3 plats notés », « 1 avis ». */
  count: (n: number) => string;
  map: { loading: string; empty: string; emptyFilter: string };
  picker: {
    field: string;
    listLabel: string;
    searchingNearby: string;
    emptyNearby: string;
    emptyQuery: (q: string) => string;
    failedNearby: string;
    notListed: string;
    manualLabel: string;
    manualPlaceholder: string;
  };
  /** Rayon de la recherche « autour de moi », en mètres. */
  radius: number;
}

export const KINDS: Record<PlaceKind, KindInfo> = {
  resto: {
    tab: "Restos",
    icon: "silverware-fork-knife",
    cta: "Noter un plat",
    steps: ["Quel restaurant ?", "Quel plat ?", "Ta note"],
    categoryLabel: "",
    priceLabel: "Prix",
    wordsPlaceholder: "Ce qui rend ce plat mémorable, ou pas",
    photoLabel: "Photo du plat",
    count: (n) => `${n} ${n > 1 ? "plats notés" : "plat noté"}`,
    map: {
      loading: "Chargement des plats…",
      empty: "Aucun plat noté ici. Sois le premier.",
      emptyFilter: "Aucun plat pour ce filtre.",
    },
    picker: {
      field: "Restaurant",
      listLabel: "Restaurants",
      searchingNearby: "Recherche des restaurants autour…",
      emptyNearby: "Aucun restaurant référencé autour. Cherche-le par nom, ou ajoute-le.",
      emptyQuery: (q) => `Aucun restaurant « ${q} » dans le coin. Ajoute-le ci-dessous.`,
      failedNearby: "Les restaurants autour n'ont pas pu être chargés. Cherche-le par son nom, ou ajoute-le ci-dessous.",
      notListed: "Il n'est pas dans la liste",
      manualLabel: "Nom du restaurant",
      manualPlaceholder: "Chez Loutcha",
    },
    radius: 400,
  },
  club: {
    tab: "Clubs",
    icon: "glass-cocktail",
    cta: "Noter un club",
    steps: ["Quel club ?", "Ta soirée", "Ta note"],
    categoryLabel: "Type de lieu",
    priceLabel: "Entrée",
    wordsPlaceholder: "La musique, l'ambiance, l'accueil à la porte",
    photoLabel: "Photo du club",
    count: (n) => `${n} avis`,
    map: {
      loading: "Chargement des clubs…",
      empty: "Aucun club noté ici. Sois le premier.",
      emptyFilter: "Aucun club pour ce filtre.",
    },
    picker: {
      field: "Club ou bar",
      listLabel: "Clubs et bars",
      searchingNearby: "Recherche des clubs et bars autour…",
      emptyNearby: "Aucun club référencé autour. Cherche-le par nom, ou ajoute-le.",
      emptyQuery: (q) => `Aucun club « ${q} » dans le coin. Ajoute-le ci-dessous.`,
      failedNearby: "Les clubs autour n'ont pas pu être chargés. Cherche-le par son nom, ou ajoute-le ci-dessous.",
      notListed: "Il n'est pas dans la liste",
      manualLabel: "Nom du club",
      manualPlaceholder: "Le Rooftop",
    },
    radius: 1500,
  },
  activity: {
    tab: "Activités",
    icon: "kite",
    cta: "Noter une activité",
    steps: ["Quelle activité ?", "Ta sortie", "Ta note"],
    categoryLabel: "Type d'activité",
    priceLabel: "Tarif",
    wordsPlaceholder: "Ce qu'on y fait, pour qui, le bon moment pour y aller",
    photoLabel: "Photo de l'activité",
    count: (n) => `${n} avis`,
    map: {
      loading: "Chargement des activités…",
      empty: "Aucune activité notée ici. Sois le premier.",
      emptyFilter: "Aucune activité pour ce filtre.",
    },
    picker: {
      field: "Activité ou lieu",
      listLabel: "Activités",
      searchingNearby: "Recherche des activités autour…",
      emptyNearby: "Aucune activité référencée autour. Cherche-la par nom, ou ajoute-la.",
      emptyQuery: (q) => `Aucune activité « ${q} » dans le coin. Ajoute-la ci-dessous.`,
      failedNearby: "Les activités autour n'ont pas pu être chargées. Cherche-la par son nom, ou ajoute-la ci-dessous.",
      notListed: "Elle n'est pas dans la liste",
      manualLabel: "Nom de l'activité ou du lieu",
      manualPlaceholder: "École de surf de Ngor",
    },
    radius: 1500,
  },
};

export function kindOf(spot: Pick<Spot, "kind">): PlaceKind {
  return spot.kind ?? "resto";
}

/** La cuisine d'une note de resto : celle du restaurant, sinon celle saisie avec le plat (notes anciennes). */
export function cuisineOf(spot: Spot): CuisineType {
  return spot.restaurants?.cuisine_type ?? spot.cuisine_type;
}

/** L'icône du lieu d'une note : sa cuisine pour un resto, son type pour un club ou une activité, sinon celle de l'univers. */
export function placeIcon(spot: Spot): IconName {
  const kind = kindOf(spot);
  if (kind === "resto") return cuisineIcon[cuisineOf(spot)];
  const category = spot.restaurants?.category;
  return category ? categoryIcon[category] : KINDS[kind].icon;
}

/** L'icône d'un lieu pas encore noté : sa cuisine ou son type s'ils sont connus, sinon celle de l'univers. */
export function iconOfPlace(place: Restaurant): IconName {
  const kind = place.kind ?? "resto";
  if (kind === "resto") return place.cuisine_type ? cuisineIcon[place.cuisine_type] : KINDS.resto.icon;
  return place.category ? categoryIcon[place.category] : KINDS[kind].icon;
}

/** « Sénégalais », « Bar à chicha »… ou null si le lieu n'a ni cuisine ni type renseigné. */
export function typeLabelOfPlace(place: Restaurant): string | null {
  if ((place.kind ?? "resto") === "resto") return place.cuisine_type ? cuisineLabels[place.cuisine_type] : null;
  return place.category ? categoryLabels[place.category] : null;
}

/** Ce qu'une note désigne : le plat pour un resto, le lieu sinon. */
export function spotTitle(spot: Spot): string {
  return spot.dish_name || spot.restaurants?.name || spot.restaurant_name;
}
