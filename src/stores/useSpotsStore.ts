import { create } from "zustand";
import { supabase, isSupabaseConfigured } from "../lib/supabase";
import type { OsmPlace } from "../lib/osm";
import type { CuisineType, PlaceCategory, PlaceKind, Profile, Restaurant, RestoStyle, Spot } from "../types";
import { kindOf } from "../lib/kinds";
import { streetAndArea } from "../lib/geo";

// ---------- Données de démonstration (sans Supabase) ----------

const now = new Date().toISOString();

function demoRestaurant(id: string, name: string, lat: number, lng: number, address: string | null, kind: PlaceKind = "resto", cuisine: CuisineType | null = null, styles: RestoStyle[] = [], category: PlaceCategory | null = null): Restaurant {
  return { id, kind, name, lat, lng, address, cuisine_type: cuisine, styles, category, osm_type: null, osm_id: null, created_by: null, created_at: now };
}

const DEMO_RESTAURANTS = {
  loutcha: demoRestaurant("r1", "Chez Loutcha", 14.6937, -17.4441, "101 rue Moussé Diop", "resto", "senegalese", ["buffet"]),
  lagon: demoRestaurant("r2", "Le Lagon", 14.7230, -17.4590, "Route de la Corniche Est", "resto", "senegalese", ["seafood", "bar_chicha"]),
  pho: demoRestaurant("r3", "Pho Dakar", 14.7300, -17.4500, null, "resto", "asian"),
  rome: demoRestaurant("r4", "Café de Rome", 14.6850, -17.4380, "30 boulevard de la République", "resto", "fast-food", ["brunch"]),
  brasserie: demoRestaurant("r5", "La Brasserie", 14.6980, -17.4550, null, "resto", "french", ["gastro"]),
};

const DEMO_CLUBS = {
  rooftop: demoRestaurant("c1", "Le Rooftop 221", 14.7050, -17.4700, "Avenue Cheikh Anta Diop", "club", null, [], "lounge"),
  calypso: demoRestaurant("c2", "Club Calypso", 14.7350, -17.4900, "Route de Ouakam", "club", null, [], "nightclub"),
  corniche: demoRestaurant("c3", "Bar de la Corniche", 14.6900, -17.4720, null, "club", null, [], "chicha"),
};

const DEMO_ACTIVITIES = {
  monument: demoRestaurant("a1", "Monument de la Renaissance", 14.7222, -17.4950, "Collines des Mamelles", "activity", null, [], "culture"),
  hann: demoRestaurant("a2", "Parc de Hann", 14.7280, -17.4300, "Route du Front de Terre", "activity", null, [], "nature"),
  piscine: demoRestaurant("a3", "Piscine olympique", 14.6935, -17.4630, "Point E", "activity", null, [], "sport"),
  arts: demoRestaurant("a4", "Village des Arts", 14.7400, -17.4800, "Route de l'Aéroport", "activity", null, [], "culture"),
};

const DEMO_PROFILES: Record<string, Profile> = {
  "demo-user": { id: "demo-user", username: "FoodExplorer", avatar_url: null, xp: 450, level: 3, created_at: "" },
  u2: { id: "u2", username: "DakarFoodie", avatar_url: null, xp: 800, level: 4, created_at: "" },
  u3: { id: "u3", username: "GourmetKing", avatar_url: null, xp: 1200, level: 4, created_at: "" },
};

function demoSpot(
  id: string, userId: string, restaurant: Restaurant, dish: string, description: string | null,
  price: number, score: number, cuisine: CuisineType, likes: number,
): Spot {
  return {
    id, user_id: userId, restaurant_id: restaurant.id, restaurant_name: restaurant.name,
    kind: "resto", dish_name: dish, description, photo_url: null, price, currency: "XOF", score,
    lat: restaurant.lat, lng: restaurant.lng, cuisine_type: cuisine, created_at: now,
    profiles: DEMO_PROFILES[userId], restaurants: restaurant, likes: [{ count: likes }],
  };
}

/** Une note sur un club ou une activité : elle porte sur le lieu, sans plat. */
function demoVisit(
  id: string, userId: string, place: Restaurant, description: string | null,
  price: number | null, score: number, likes: number,
): Spot {
  return {
    id, user_id: userId, restaurant_id: place.id, restaurant_name: place.name,
    kind: place.kind, dish_name: null, description, photo_url: null,
    price, currency: price === null ? null : "XOF", score,
    lat: place.lat, lng: place.lng, cuisine_type: "other", created_at: now,
    profiles: DEMO_PROFILES[userId], restaurants: place, likes: [{ count: likes }],
  };
}

const R = DEMO_RESTAURANTS;
const C = DEMO_CLUBS;
const A = DEMO_ACTIVITIES;
const DEMO_SPOTS: Spot[] = [
  demoSpot("d1", "demo-user", R.loutcha, "Thiéboudienne", "Le meilleur thieb de Dakar!", 3500, 9.5, "senegalese", 24),
  demoSpot("d6", "u3", R.loutcha, "Mafé", "Sauce arachide bien relevée", 3000, 7.5, "senegalese", 6),
  demoSpot("d2", "u2", R.lagon, "Yassa Poulet", "Vue mer incroyable", 4000, 8.0, "senegalese", 12),
  demoSpot("d3", "u3", R.pho, "Pho Bo", "Bouillon parfumé, bœuf fondant", 5500, 9.0, "asian", 19),
  demoSpot("d4", "demo-user", R.rome, "Burger Wagyu", null, 9000, 8.5, "fast-food", 31),
  demoSpot("d5", "u2", R.brasserie, "Entrecôte Béarnaise", "Cuisson parfaite", 12000, 8.0, "french", 15),
  demoVisit("v1", "u2", C.rooftop, "Vue sur toute la ville, DJ afrobeats le vendredi", 5000, 9.0, 22),
  demoVisit("v2", "demo-user", C.rooftop, "Bondé après minuit, arrive tôt", 5000, 7.5, 4),
  demoVisit("v3", "u3", C.calypso, "Bonne sono, piste trop petite", 3000, 6.5, 8),
  demoVisit("v4", "u2", C.corniche, "Parfait pour le coucher de soleil", null, 8.5, 17),
  demoVisit("v5", "u3", A.monument, "Monte au sommet en fin de journée", 6500, 8.0, 14),
  demoVisit("v6", "demo-user", A.hann, "Grand, ombragé, idéal avec des enfants", 1000, 7.0, 9),
  demoVisit("v7", "u2", A.piscine, "Bassin de 50 m, peu de monde en semaine", 2000, 8.5, 11),
  demoVisit("v8", "u3", A.arts, "Ateliers ouverts, on parle aux artistes", null, 9.5, 26),
  demoVisit("v9", "demo-user", A.arts, null, null, 8.5, 3),
];

const DEMO_PLACES: Restaurant[] = [...Object.values(DEMO_RESTAURANTS), ...Object.values(DEMO_CLUBS), ...Object.values(DEMO_ACTIVITIES)];
const PAGE = 1000;

// ---------- Regroupement par lieu ----------

/** Ce qu'on affiche d'un lieu sur la carte : lui et les notes qu'il a reçues. */
export interface RestaurantGroup {
  key: string;
  restaurant: { id: string | null; name: string; lat: number; lng: number; address: string | null };
  /** Du mieux noté au moins bien noté. */
  spots: Spot[];
  best: Spot;
  /** La note de l'autocollant : le meilleur plat d'un resto, la moyenne des avis d'un club ou d'une activité. */
  score: number;
}

function legacyKey(s: Spot): string {
  return `legacy:${s.restaurant_name.trim().toLowerCase()}:${s.lat.toFixed(3)}:${s.lng.toFixed(3)}`;
}

export function restaurantKeyOf(s: Spot): string {
  return s.restaurant_id ?? legacyKey(s);
}

/** Nombre de personnes différentes qui doivent avoir noté un lieu sur la période pour qu'il passe « Tendance ». */
export const TREND_PEOPLE = 5;
export const TREND_DAYS = 7;

/**
 * Les lieux dont on parle : notés par au moins TREND_PEOPLE personnes différentes ces TREND_DAYS derniers jours.
 * On compte les personnes et non les notes, pour qu'un seul habitué ne suffise pas, et le tag s'éteint de lui-même.
 */
export function trendingKeys(spots: Spot[], now = Date.now()): Set<string> {
  const since = now - TREND_DAYS * 86400000;
  const people = new Map<string, Set<string>>();
  for (const s of spots) {
    if (new Date(s.created_at).getTime() < since) continue;
    const key = restaurantKeyOf(s);
    const set = people.get(key);
    if (set) set.add(s.user_id); else people.set(key, new Set([s.user_id]));
  }
  return new Set([...people].filter(([, set]) => set.size >= TREND_PEOPLE).map(([key]) => key));
}

export function groupByRestaurant(spots: Spot[]): RestaurantGroup[] {
  const groups = new Map<string, Spot[]>();
  for (const s of spots) {
    const key = restaurantKeyOf(s);
    const list = groups.get(key);
    if (list) list.push(s); else groups.set(key, [s]);
  }
  return [...groups.entries()].map(([key, list]) => {
    const sorted = [...list].sort((a, b) => b.score - a.score);
    const first = sorted[0];
    const r = first.restaurants;
    return {
      key,
      restaurant: r
        ? { id: r.id, name: r.name, lat: r.lat, lng: r.lng, address: r.address }
        : { id: first.restaurant_id, name: first.restaurant_name, lat: first.lat, lng: first.lng, address: null },
      spots: sorted,
      best: first,
      score: kindOf(first) === "resto"
        ? first.score
        : Math.round((sorted.reduce((sum, s) => sum + s.score, 0) / sorted.length) * 10) / 10,
    };
  });
}

// ---------- Choix du restaurant au moment de noter ----------

export type RestaurantChoice =
  | { kind: "existing"; restaurant: Restaurant }
  | { kind: "osm"; place: OsmPlace }
  | { kind: "manual"; name: string; lat: number; lng: number; address: string | null };

/** Ce qui décrit un lieu à sa création : la cuisine et les formules d'un resto, le type d'un club ou d'une activité. */
export interface PlaceDetails {
  cuisine: CuisineType | null;
  styles: RestoStyle[];
  category: PlaceCategory | null;
}

// ---------- Store ----------

interface SpotsState {
  spots: Spot[];
  /** Tous les lieux enregistrés, notés ou pas encore : la carte montre aussi ceux qui attendent leur première note. */
  places: Restaurant[];
  loading: boolean;
  fetchSpots: () => Promise<void>;
  addSpot: (spot: Spot) => void;
  /** Retrouve ou crée le lieu choisi dans l'univers donné, et renvoie la ligne enregistrée. */
  /** Remplace les formules d'un resto déjà enregistré, en base puis sur les notes chargées. Lève une erreur si l'enregistrement échoue. */
  updateRestaurantStyles: (restaurantId: string, styles: RestoStyle[]) => Promise<void>;
  /** Corrige la cuisine et les formules d'un resto, de la même façon. */
  updateRestaurantDetails: (restaurantId: string, details: { cuisine: CuisineType | null; styles: RestoStyle[] }) => Promise<void>;
  /** `details` n'est enregistré qu'à la création du lieu : un lieu déjà connu garde les siens. */
  ensureRestaurant: (choice: RestaurantChoice, userId: string, placeKind: PlaceKind, details: PlaceDetails) => Promise<Restaurant>;
}

export const useSpotsStore = create<SpotsState>((set) => ({
  spots: [], places: [], loading: false,

  fetchSpots: async () => {
    if (!isSupabaseConfigured) { set({ spots: DEMO_SPOTS, places: DEMO_PLACES }); return; }
    set({ loading: true });
    try {
      const { data, error } = await supabase
        .from("spots")
        .select("*, profiles(id,username,avatar_url,level), restaurants(*), likes(count)")
        .order("created_at", { ascending: false });
      if (error) throw error;

      // L'API rend 1 000 lignes au plus par appel : on tourne les pages jusqu'à la dernière.
      const places: Restaurant[] = [];
      for (let from = 0; ; from += PAGE) {
        const page = await supabase.from("restaurants").select("*").order("id").range(from, from + PAGE - 1);
        if (page.error) throw page.error;
        places.push(...(page.data as Restaurant[]));
        if (page.data.length < PAGE) break;
      }
      set({ spots: (data as Spot[]) || DEMO_SPOTS, places });
    } catch { set({ spots: DEMO_SPOTS, places: DEMO_PLACES }); }
    finally { set({ loading: false }); }
  },

  addSpot: (spot) => set((s) => ({ spots: [spot, ...s.spots] })),

  updateRestaurantStyles: async (restaurantId, styles) => {
    if (isSupabaseConfigured) {
      // `select` renvoie les lignes modifiées : aucune ligne veut dire que la base a refusé (droits) ou que le lieu n'existe plus.
      const { data, error } = await supabase.from("restaurants").update({ styles }).eq("id", restaurantId).select("id");
      if (error) throw error;
      if (!data?.length) throw new Error("Aucun restaurant modifié");
    }
    set((state) => ({
      spots: state.spots.map((s) => s.restaurants?.id === restaurantId ? { ...s, restaurants: { ...s.restaurants, styles } } : s),
      places: state.places.map((p) => p.id === restaurantId ? { ...p, styles } : p),
    }));
  },

  updateRestaurantDetails: async (restaurantId, { cuisine, styles }) => {
    // La cuisine n'est envoyée que si elle est connue : on ne l'efface jamais.
    const changes = cuisine ? { styles, cuisine_type: cuisine } : { styles };
    if (isSupabaseConfigured) {
      const { data, error } = await supabase.from("restaurants").update(changes).eq("id", restaurantId).select("id");
      if (error) throw error;
      if (!data?.length) throw new Error("Aucun restaurant modifié");
    }
    set((state) => ({
      spots: state.spots.map((s) => s.restaurants?.id === restaurantId ? { ...s, restaurants: { ...s.restaurants, ...changes } } : s),
      places: state.places.map((p) => p.id === restaurantId ? { ...p, ...changes } : p),
    }));
  },

  ensureRestaurant: async (choice, userId, placeKind, details) => {
    const described = { kind: placeKind, cuisine_type: details.cuisine, styles: details.styles, category: details.category };
    if (choice.kind === "existing") return choice.restaurant;

    const row = choice.kind === "osm"
      ? { ...described, name: choice.place.name, lat: choice.place.lat, lng: choice.place.lng, address: choice.place.address, osm_type: choice.place.osm_type, osm_id: choice.place.osm_id }
      : { ...described, name: choice.name.trim(), lat: choice.lat, lng: choice.lng, address: choice.address, osm_type: null, osm_id: null };

    // OpenStreetMap donne rarement une adresse : sans elle, deux lieux du même nom sont indiscernables.
    if (!row.address && isSupabaseConfigured) row.address = await streetAndArea(row.lat, row.lng);

    const remember = (place: Restaurant) => {
      set((state) => state.places.some((p) => p.id === place.id) ? state : { places: [...state.places, place] });
      return place;
    };

    if (!isSupabaseConfigured) {
      return remember({ id: `local-r-${Date.now()}`, ...row, created_by: userId, created_at: new Date().toISOString() });
    }

    const findOsm = async () => {
      if (row.osm_id == null) return null;
      const { data } = await supabase.from("restaurants").select("*")
        .eq("osm_type", row.osm_type).eq("osm_id", row.osm_id).maybeSingle();
      return data as Restaurant | null;
    };

    const existing = await findOsm();
    if (existing) return remember(existing);

    const { data, error } = await supabase.from("restaurants")
      .insert({ ...row, created_by: userId }).select().single();
    if (!error) return remember(data as Restaurant);

    // Quelqu'un vient d'ajouter le même lieu OpenStreetMap : on reprend sa ligne.
    const raced = error.code === "23505" ? await findOsm() : null;
    if (raced) return remember(raced);
    throw error;
  },
}));
