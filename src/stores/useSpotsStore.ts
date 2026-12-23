import { create } from "zustand";
import { supabase, isSupabaseConfigured } from "../lib/supabase";
import type { Spot, CuisineType } from "../types";

const DEMO_SPOTS: Spot[] = [
  { id: "d1", user_id: "demo-user", restaurant_name: "Chez Loutcha", dish_name: "Thiéboudienne", description: "Le meilleur thieb de Dakar!", photo_url: null, score: 9.5, lat: 14.6937, lng: -17.4441, cuisine_type: "senegalese", created_at: new Date().toISOString(), profiles: { id: "demo-user", username: "FoodExplorer", avatar_url: null, xp: 450, level: 3, created_at: "" }, likes: [{ count: 24 }] },
  { id: "d2", user_id: "u2", restaurant_name: "Le Lagon", dish_name: "Yassa Poulet", description: "Vue mer incroyable", photo_url: null, score: 8.0, lat: 14.7230, lng: -17.4590, cuisine_type: "senegalese", created_at: new Date().toISOString(), profiles: { id: "u2", username: "DakarFoodie", avatar_url: null, xp: 800, level: 4, created_at: "" }, likes: [{ count: 12 }] },
  { id: "d3", user_id: "u3", restaurant_name: "Pho Dakar", dish_name: "Pho Bo", description: "Bouillon parfumé, bœuf fondant", photo_url: null, score: 9.0, lat: 14.7300, lng: -17.4500, cuisine_type: "asian", created_at: new Date().toISOString(), profiles: { id: "u3", username: "GourmetKing", avatar_url: null, xp: 1200, level: 4, created_at: "" }, likes: [{ count: 19 }] },
  { id: "d4", user_id: "demo-user", restaurant_name: "Café de Rome", dish_name: "Burger Wagyu", description: null, photo_url: null, score: 8.5, lat: 14.6850, lng: -17.4380, cuisine_type: "fast-food", created_at: new Date().toISOString(), profiles: { id: "demo-user", username: "FoodExplorer", avatar_url: null, xp: 450, level: 3, created_at: "" }, likes: [{ count: 31 }] },
  { id: "d5", user_id: "u2", restaurant_name: "La Brasserie", dish_name: "Entrecôte Béarnaise", description: "Cuisson parfaite", photo_url: null, score: 8.0, lat: 14.6980, lng: -17.4550, cuisine_type: "french", created_at: new Date().toISOString(), profiles: { id: "u2", username: "DakarFoodie", avatar_url: null, xp: 800, level: 4, created_at: "" }, likes: [{ count: 15 }] },
];

interface SpotsState {
  spots: Spot[];
  loading: boolean;
  selectedSpot: Spot | null;
  filter: "all" | "top" | "recent";
  fetchSpots: () => Promise<void>;
  addSpot: (spot: Spot) => void;
  setSelectedSpot: (s: Spot | null) => void;
  setFilter: (f: "all" | "top" | "recent") => void;
}

export const useSpotsStore = create<SpotsState>((set, get) => ({
  spots: [], loading: false, selectedSpot: null, filter: "all",

  fetchSpots: async () => {
    if (!isSupabaseConfigured) { set({ spots: DEMO_SPOTS }); return; }
    set({ loading: true });
    try {
      const { data } = await supabase
        .from("spots")
        .select("*, profiles(id,username,avatar_url,level), likes(count)")
        .order("created_at", { ascending: false });
      set({ spots: (data as Spot[]) || DEMO_SPOTS });
    } catch { set({ spots: DEMO_SPOTS }); }
    finally { set({ loading: false }); }
  },

  addSpot: (spot) => set((s) => ({ spots: [spot, ...s.spots] })),
  setSelectedSpot: (s) => set({ selectedSpot: s }),
  setFilter: (f) => set({ filter: f }),
}));
