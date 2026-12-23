import type { IconName } from "../components/ui";

export type CuisineType = "senegalese" | "french" | "asian" | "african" | "fast-food" | "other";

export const cuisineIcon: Record<CuisineType, IconName> = {
  senegalese: "rice", french: "baguette", asian: "noodles",
  african: "pot-steam-outline", "fast-food": "hamburger", other: "silverware-fork-knife",
};

export const cuisineLabels: Record<CuisineType, string> = {
  senegalese: "Sénégalais", french: "Français", asian: "Asiatique",
  african: "Africain", "fast-food": "Fast-food", other: "Autre",
};

export interface Profile {
  id: string;
  username: string;
  avatar_url: string | null;
  xp: number;
  level: number;
  created_at: string;
}

export interface Spot {
  id: string;
  user_id: string;
  restaurant_name: string;
  dish_name: string;
  description: string | null;
  photo_url: string | null;
  score: number;
  lat: number;
  lng: number;
  cuisine_type: CuisineType;
  created_at: string;
  profiles?: Profile;
  likes?: { count: number }[];
}

export interface Badge {
  id: string;
  user_id: string;
  badge_key: string;
  unlocked_at: string;
}

export const LEVEL_THRESHOLDS = [0, 200, 500, 1000, 2000, 4000, 8000];
export const LEVEL_TITLES = ["Curieux","Gourmand","Gourmet Explorer","Critique","Chef","Légende","Dieu de la fourchette"];

export type BadgeTone = "banana" | "cobalt" | "tomato" | "leaf";

export const BADGE_INFO: Record<string, { label: string; icon: IconName; tone: BadgeTone; desc: string }> = {
  first_spot:  { label: "Premier pas", icon: "star-four-points", tone: "banana", desc: "Ajouter ton premier spot" },
  pioneer:     { label: "Pionnier",    icon: "flag-variant",     tone: "cobalt", desc: "Être le premier à noter un restaurant" },
  carnivore:   { label: "Carnivore",   icon: "food-steak",       tone: "tomato", desc: "Noter 5 plats de viande" },
  night_owl:   { label: "Noctambule",  icon: "owl",              tone: "cobalt", desc: "Ajouter un spot après 22 h" },
  loyal:       { label: "Fidèle",      icon: "diamond-stone",    tone: "leaf",   desc: "Noter 3 plats au même restaurant" },
  top10:       { label: "Top 10",      icon: "trophy",           tone: "banana", desc: "Entrer dans le top 10" },
};
