export type CuisineType = "senegalese" | "french" | "asian" | "african" | "fast-food" | "other";

export const cuisineEmoji: Record<CuisineType, string> = {
  senegalese: "🍲", french: "🥐", asian: "🍜",
  african: "🥘", "fast-food": "🍔", other: "🍽️",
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

export const BADGE_INFO: Record<string, { label: string; emoji: string; desc: string }> = {
  first_spot:  { label: "Premier Pas",   emoji: "🌟", desc: "Ajouté ton premier spot" },
  pioneer:     { label: "Pionnier",      emoji: "🏴", desc: "Premier à noter un restaurant" },
  carnivore:   { label: "Carnivore",     emoji: "🥩", desc: "5 plats de viande notés" },
  night_owl:   { label: "Noctambule",    emoji: "🦉", desc: "Spot ajouté après 22h" },
  loyal:       { label: "Fidèle",        emoji: "💎", desc: "3+ notes au même restaurant" },
  top10:       { label: "Top 10",        emoji: "🏆", desc: "Atteint le top 10" },
};

// Design tokens
export const COLORS = {
  primary: "#FF5C00",
  bg: "#0D0D0D",
  card: "#1A1A1A",
  cardLight: "#262626",
  border: "#333333",
  textPrimary: "#F5F5F5",
  textSecondary: "#999999",
  textMuted: "#666666",
  success: "#22C55E",
  danger: "#EF4444",
};
