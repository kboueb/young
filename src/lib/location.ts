import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Location from "expo-location";

export interface LatLng { lat: number; lng: number }

const LAST_KEY = "youtag:last-position";

/** La dernière position connue de la personne, gardée d'un lancement à l'autre pour rouvrir la carte au bon endroit. */
export async function storedPosition(): Promise<LatLng | null> {
  try {
    const raw = await AsyncStorage.getItem(LAST_KEY);
    const p = raw ? JSON.parse(raw) : null;
    return p && typeof p.lat === "number" && typeof p.lng === "number" ? p : null;
  } catch { return null; }
}

/**
 * La position actuelle, ou null si la localisation est refusée ou introuvable.
 * La demande d'autorisation s'affiche la première fois ; ensuite le système répond sans rien montrer.
 */
export async function currentPosition(): Promise<LatLng | null> {
  try {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== "granted") return null;
    const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
    const pos = { lat: loc.coords.latitude, lng: loc.coords.longitude };
    AsyncStorage.setItem(LAST_KEY, JSON.stringify(pos)).catch(() => {});
    return pos;
  } catch { return null; }
}
