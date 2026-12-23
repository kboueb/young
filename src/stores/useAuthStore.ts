import { Platform } from "react-native";
import { create } from "zustand";
import * as Linking from "expo-linking";
import * as WebBrowser from "expo-web-browser";
import { supabase, isSupabaseConfigured, supabaseKey, supabaseUrl } from "../lib/supabase";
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
  /** Ouvre la page Google puis revient dans l'app. Renvoie un message d'erreur, ou null (réussite ou abandon). */
  loginWithGoogle: () => Promise<string | null>;
  logout: () => void;
  refreshProfile: () => Promise<void>;
  updateXP: (amount: number) => void;
}

let listening = false;

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null, profile: null, loading: true, demoMode: false,

  init: async () => {
    if (!isSupabaseConfigured) {
      set({ user: DEMO_USER, profile: DEMO_PROFILE, loading: false, demoMode: true });
      return;
    }
    // Connexion, inscription, déconnexion, session expirée : l'app suit l'état du compte au lieu de l'attendre au prochain lancement.
    if (!listening) {
      listening = true;
      supabase.auth.onAuthStateChange((_event, session) => {
        // Hors du rappel : y appeler Supabase directement peut le bloquer.
        setTimeout(async () => {
          if (!session?.user) {
            if (!get().demoMode) set({ user: null, profile: null });
            return;
          }
          if (get().user?.id === session.user.id && get().profile) return;
          const { data: profile } = await supabase.from("profiles").select("*").eq("id", session.user.id).maybeSingle();
          set({ user: session.user, profile, loading: false });
        }, 0);
      });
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
    // Le profil est créé côté base à la naissance du compte, à partir de ce pseudo :
    // il existe donc même quand l'e-mail reste à confirmer et qu'il n'y a pas encore de session.
    const { error } = await supabase.auth.signUp({ email, password, options: { data: { username: username.trim() } } });
    return error ? error.message : null;
  },

  loginWithGoogle: async () => {
    if (!isSupabaseConfigured) {
      set({ user: DEMO_USER, profile: DEMO_PROFILE, demoMode: true });
      return null;
    }
    try {
      // Tant que Google n'est pas activé côté Supabase, mieux vaut le dire ici que d'ouvrir une page d'erreur.
      const settings = await fetch(`${supabaseUrl}/auth/v1/settings`, { headers: { apikey: supabaseKey } }).then((r) => r.json());
      if (!settings?.external?.google) return "La connexion Google n'est pas encore activée.";

      // Dans un navigateur, pas de fenêtre à part : la page part chez Google et revient sur l'app, où la session s'ouvre.
      if (Platform.OS === "web") {
        const { error } = await supabase.auth.signInWithOAuth({ provider: "google", options: { redirectTo: window.location.origin } });
        return error ? error.message : null;
      }

      const redirectTo = Linking.createURL("auth-callback");
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo, skipBrowserRedirect: true },
      });
      if (error || !data?.url) return error?.message ?? "La page Google n'a pas pu s'ouvrir.";

      const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
      if (result.type !== "success") return null; // fenêtre fermée : rien à signaler

      const { queryParams } = Linking.parse(result.url);
      const failure = queryParams?.error_description ?? queryParams?.error;
      if (failure) return String(failure);
      const code = queryParams?.code;
      if (typeof code !== "string") return "Google n'a pas renvoyé de quoi te connecter. Réessaie.";

      // La session ouverte ici est reprise par l'écoute de l'état du compte, qui charge le profil.
      const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
      return exchangeError ? exchangeError.message : null;
    } catch {
      return "Connexion Google impossible. Vérifie ta connexion et réessaie.";
    }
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
