import { create } from "zustand";
import { supabase, isSupabaseConfigured } from "../lib/supabase";
import type { Profile } from "../types";

const DEMO_USER = { id: "demo-user" };
const DEMO_PROFILE: Profile = {
  id: "demo-user", username: "FoodExplorer",
  avatar_url: null, xp: 450, level: 3,
  created_at: new Date().toISOString(),
};

interface AuthState {
  user: any | null;
  profile: Profile | null;
  loading: boolean;
  demoMode: boolean;
  init: () => Promise<void>;
  login: (email: string, password: string) => Promise<string | null>;
  register: (email: string, password: string, username: string) => Promise<string | null>;
  logout: () => void;
  refreshProfile: () => Promise<void>;
  updateXP: (amount: number) => void;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null, profile: null, loading: true, demoMode: false,

  init: async () => {
    if (!isSupabaseConfigured) {
      set({ user: DEMO_USER, profile: DEMO_PROFILE, loading: false, demoMode: true });
      return;
    }
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.user) {
        const { data: profile } = await supabase.from("profiles").select("*").eq("id", session.user.id).single();
        set({ user: session.user, profile, loading: false });
      } else {
        set({ loading: false });
      }
    } catch {
      set({ user: DEMO_USER, profile: DEMO_PROFILE, loading: false, demoMode: true });
    }
  },

  login: async (email, password) => {
    if (!isSupabaseConfigured) {
      set({ user: DEMO_USER, profile: DEMO_PROFILE, demoMode: true });
      return null;
    }
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return error ? error.message : null;
  },

  register: async (email, password, username) => {
    if (!isSupabaseConfigured) return "Supabase non configuré";
    const { data, error } = await supabase.auth.signUp({ email, password });
    if (error) return error.message;
    if (data.user) {
      await supabase.from("profiles").insert({ id: data.user.id, username, xp: 0, level: 1 });
    }
    return null;
  },

  logout: () => {
    if (isSupabaseConfigured) supabase.auth.signOut();
    set({ user: null, profile: null, demoMode: false });
  },

  refreshProfile: async () => {
    const { user, demoMode } = get();
    if (!user || demoMode) return;
    const { data } = await supabase.from("profiles").select("*").eq("id", user.id).single();
    if (data) set({ profile: data });
  },

  updateXP: (amount) => {
    const { profile } = get();
    if (!profile) return;
    set({ profile: { ...profile, xp: profile.xp + amount } });
  },
}));
