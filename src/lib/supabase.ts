import AsyncStorage from "@react-native-async-storage/async-storage";
import { createClient } from "@supabase/supabase-js";

const url = process.env.EXPO_PUBLIC_SUPABASE_URL || "";
const key = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || "";

export const isSupabaseConfigured = !!(url && key);
export const supabaseUrl = url;
export const supabaseKey = key;

export const supabase = createClient(
  url || "https://placeholder.supabase.co",
  key || "placeholder",
  {
    auth: {
      // La session est gardée sur le téléphone : on reste connecté d'un lancement à l'autre.
      storage: AsyncStorage,
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false,
      // Connexion externe (Google) : l'app reçoit un code à échanger, pas les jetons dans l'adresse de retour.
      flowType: "pkce",
    },
  },
);
