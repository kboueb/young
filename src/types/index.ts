import type { IconName } from "../components/ui";

export type CuisineType =
  | "senegalese" | "ivorian" | "west_african" | "central_african" | "maghreb" | "ethiopian" | "african"
  | "lebanese" | "french" | "italian" | "mediterranean"
  | "chinese" | "japanese" | "korean" | "thai_viet" | "indian" | "asian"
  | "american" | "latin" | "grill" | "fast-food" | "other";

/** Toutes les cuisines, dans l'ordre où on les propose : par région, les choix « autre » en fin de région. */
export const CUISINES: CuisineType[] = [
  "senegalese", "ivorian", "west_african", "central_african", "maghreb", "ethiopian", "african",
  "lebanese", "french", "italian", "mediterranean",
  "chinese", "japanese", "korean", "thai_viet", "indian", "asian",
  "american", "latin", "grill", "fast-food", "other",
];

/** Celles qu'on montre d'emblée ; les autres sont derrière « Plus de cuisines ». */
export const COMMON_CUISINES: CuisineType[] = ["senegalese", "fast-food", "grill", "lebanese", "french", "italian"];

export const cuisineIcon: Record<CuisineType, IconName> = {
  senegalese: "rice", ivorian: "pot-steam", west_african: "pot-steam-outline", central_african: "pot-mix",
  maghreb: "pot", ethiopian: "bowl", african: "pot-steam-outline",
  lebanese: "bowl-mix", french: "baguette", italian: "pizza", mediterranean: "fruit-grapes",
  chinese: "food-takeout-box", japanese: "fish", korean: "bowl-mix-outline", thai_viet: "noodles", indian: "chili-hot", asian: "noodles",
  american: "food-steak", latin: "taco", grill: "grill", "fast-food": "hamburger", other: "silverware-fork-knife",
};

export const cuisineLabels: Record<CuisineType, string> = {
  senegalese: "Sénégalais", ivorian: "Ivoirien", west_african: "Afrique de l'Ouest", central_african: "Afrique centrale",
  maghreb: "Maghreb", ethiopian: "Éthiopien", african: "Africain (autre)",
  lebanese: "Libanais", french: "Français", italian: "Italien & pizza", mediterranean: "Méditerranéen",
  chinese: "Chinois", japanese: "Japonais & sushi", korean: "Coréen", thai_viet: "Thaï & vietnamien", indian: "Indien", asian: "Asiatique (autre)",
  american: "Américain", latin: "Mexicain & latino", grill: "Grillades & dibiterie", "fast-food": "Fast-food", other: "Autre",
};

/** Ce qu'on vient chercher dans un resto, en plus de sa cuisine. Un resto peut en cumuler plusieurs. */
export type RestoStyle = "seafood" | "gastro" | "buffet" | "brunch" | "bar_chicha";

export const RESTO_STYLES: RestoStyle[] = ["seafood", "gastro", "buffet", "brunch", "bar_chicha"];

export const styleLabels: Record<RestoStyle, string> = {
  seafood: "Seafood", gastro: "Gastronomique", buffet: "Buffet à volonté", brunch: "Brunch", bar_chicha: "Bar & chicha",
};

export const styleIcon: Record<RestoStyle, IconName> = {
  seafood: "fish", gastro: "chef-hat", buffet: "food-variant", brunch: "egg-fried", bar_chicha: "hookah",
};

/** Le type d'un club ou d'une activité : l'équivalent de la cuisine pour un resto. */
export type ClubType = "nightclub" | "bar" | "lounge" | "chicha" | "live" | "pub";
export type ActivityType = "beach" | "sport" | "culture" | "nature" | "show" | "games";
export type PlaceCategory = ClubType | ActivityType;

export const CATEGORIES: { club: ClubType[]; activity: ActivityType[] } = {
  club: ["nightclub", "bar", "lounge", "chicha", "live", "pub"],
  activity: ["beach", "sport", "culture", "nature", "show", "games"],
};

export const categoryLabels: Record<PlaceCategory, string> = {
  nightclub: "Boîte de nuit", bar: "Bar", lounge: "Lounge & rooftop", chicha: "Bar à chicha", live: "Live & concert", pub: "Pub",
  beach: "Plage", sport: "Sport", culture: "Culture", nature: "Parc & nature", show: "Ciné & spectacle", games: "Jeux & loisirs",
};

export const categoryIcon: Record<PlaceCategory, IconName> = {
  nightclub: "music", bar: "glass-cocktail", lounge: "sofa", chicha: "hookah", live: "microphone-variant", pub: "glass-mug-variant",
  beach: "beach", sport: "basketball", culture: "bank", nature: "tree", show: "drama-masks", games: "bowling",
};

export interface Profile {
  id: string;
  username: string;
  avatar_url: string | null;
  xp: number;
  level: number;
  created_at: string;
}

export type OsmType = "node" | "way" | "relation";

/** Les trois univers de l'app : un lieu et ses notes n'appartiennent qu'à un seul. */
export type PlaceKind = "resto" | "club" | "activity";

/** Un lieu, quel que soit son univers (la table s'appelle encore `restaurants`). */
export interface Restaurant {
  id: string;
  /** Absent sur les lignes antérieures aux univers : à lire comme "resto". */
  kind?: PlaceKind;
  name: string;
  lat: number;
  lng: number;
  address: string | null;
  /** La cuisine d'un resto, choisie à sa création ou reprise d'OpenStreetMap. Null pour un club, une activité, ou un resto antérieur. */
  cuisine_type?: CuisineType | null;
  /** Les formules d'un resto (seafood, brunch…), choisies à sa création. Vide ou absent si aucune. */
  styles?: RestoStyle[] | null;
  /** Le type d'un club ou d'une activité, choisi à sa création ou repris d'OpenStreetMap. Null pour un resto ou si non renseigné. */
  category?: PlaceCategory | null;
  /** Renseignés quand le restaurant vient d'OpenStreetMap, null s'il a été créé à la main. */
  osm_type: OsmType | null;
  osm_id: number | null;
  created_by: string | null;
  created_at: string;
}

export interface Spot {
  id: string;
  user_id: string;
  /** Null seulement pour les notes antérieures à la table restaurants. */
  restaurant_id: string | null;
  /** Copie du nom au moment de la note, gardée pour les écrans qui l'affichent. */
  restaurant_name: string;
  /** Absent sur les notes antérieures aux univers : à lire comme "resto". */
  kind?: PlaceKind;
  /** Le plat noté pour un resto. Null pour un club ou une activité : la note porte sur le lieu. */
  dish_name: string | null;
  description: string | null;
  photo_url: string | null;
  /** Prix du plat, de l'entrée ou de l'activité dans `currency`, ou null si non renseigné. */
  price: number | null;
  /** Code ISO 4217 (XOF, EUR…), présent quand `price` l'est. */
  currency: string | null;
  score: number;
  lat: number;
  lng: number;
  /** Copie de la cuisine du restaurant au moment de la note. La référence est `restaurants.cuisine_type`. */
  cuisine_type: CuisineType;
  created_at: string;
  profiles?: Profile;
  restaurants?: Restaurant | null;
  likes?: { count: number }[];
}

export interface Badge {
  id: string;
  user_id: string;
  badge_key: string;
  unlocked_at: string;
}

export const LEVEL_THRESHOLDS = [0, 200, 500, 1000, 2000, 4000, 8000];
export const LEVEL_TITLES = ["Curieux","Habitué","Explorateur","Connaisseur","Guide","Référence","Légende"];

export type BadgeTone = "banana" | "ink" | "tomato" | "leaf";

export const BADGE_INFO: Record<string, { label: string; icon: IconName; tone: BadgeTone; desc: string }> = {
  first_spot:  { label: "Premier pas",   icon: "star-four-points",     tone: "banana", desc: "Publier ta première note" },
  pioneer:     { label: "Pionnier",      icon: "flag-variant",         tone: "ink",    desc: "Être le premier à noter un lieu" },
  foodie:      { label: "Fine bouche",   icon: "silverware-fork-knife", tone: "tomato", desc: "Noter 5 restos" },
  night_owl:   { label: "Noctambule",    icon: "owl",                  tone: "ink",    desc: "Noter 5 clubs ou bars" },
  adventurer:  { label: "Aventurier",    icon: "compass",              tone: "leaf",   desc: "Noter 5 activités" },
  all_rounder: { label: "Touche-à-tout", icon: "shape",                tone: "banana", desc: "Noter un resto, un club et une activité" },
  loyal:       { label: "Fidèle",        icon: "diamond-stone",        tone: "leaf",   desc: "Noter 3 fois le même lieu" },
  top10:       { label: "Top 10",        icon: "trophy",               tone: "banana", desc: "Entrer dans le top 10 du classement" },
};
