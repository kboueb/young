import { Linking, Platform, Share } from "react-native";
import type { LatLng } from "./location";

/** Un lieu vers lequel on veut aller. */
export interface Destination extends LatLng {
  name: string;
  address?: string | null;
}

/** Un trajet en voiture, prêt à être tracé sur la carte. */
export interface Route {
  coords: { latitude: number; longitude: number }[];
  /** En mètres. */
  distance: number;
  /** En secondes, sans tenir compte du trafic. */
  duration: number;
}

const at = (p: LatLng) => `${p.lat},${p.lng}`;

/** Le trajet vers le lieu dans Google Maps : l'app si elle est installée, le site sinon. */
export const googleMapsUrl = (to: LatLng) => `https://www.google.com/maps/dir/?api=1&destination=${at(to)}`;

/** Le lieu lui-même, pour quelqu'un à qui on envoie l'adresse. */
export const placeUrl = (to: LatLng) => `https://www.google.com/maps/search/?api=1&query=${at(to)}`;

/** Une course Yango avec le lieu en destination : le lien ouvre l'app, ou sa page de téléchargement. */
export function yangoUrl(to: LatLng, from?: LatLng | null): string {
  const start = from ? `start-lat=${from.lat}&start-lon=${from.lng}&` : "";
  return `https://yango.go.link/route?${start}end-lat=${to.lat}&end-lon=${to.lng}&adj_t=vokme8e_nd9s9z9&lang=fr`;
}

/** Ouvre un lien hors de l'app. Sur le web, dans un autre onglet : l'app installée reste en place. */
export async function openExternal(url: string): Promise<boolean> {
  try {
    if (Platform.OS === "web") {
      window.open(url, "_blank", "noopener");
      return true;
    }
    await Linking.openURL(url);
    return true;
  } catch {
    return false;
  }
}

export type ShareResult = "shared" | "copied" | "dismissed" | "failed";

/** Ouvre le menu de partage du téléphone. Sans menu de partage (ordinateur), copie le texte et le lien. */
async function shareText(title: string, lines: string, url: string): Promise<ShareResult> {
  try {
    if (Platform.OS === "web") {
      if (typeof navigator.share === "function") {
        await navigator.share({ title, text: lines, url });
        return "shared";
      }
      await navigator.clipboard.writeText(`${lines}\n${url}`);
      return "copied";
    }
    const result = await Share.share({ title, message: `${lines}\n${url}` });
    return result.action === Share.dismissedAction ? "dismissed" : "shared";
  } catch (e) {
    // Refermer le menu de partage n'est pas un échec.
    return (e as { name?: string })?.name === "AbortError" ? "dismissed" : "failed";
  }
}

/** Partage le nom, l'adresse et un lien vers le lieu. */
export function shareDestination(to: Destination): Promise<ShareResult> {
  return shareText(to.name, [to.name, to.address].filter(Boolean).join("\n"), placeUrl(to));
}

/**
 * Partage une course Yango vers le lieu. Le lien n'a pas de point de départ :
 * la course partira de là où se trouve la personne qui le reçoit.
 */
export function shareYango(to: Destination): Promise<ShareResult> {
  return shareText(`Yango vers ${to.name}`, [`Commande un Yango pour ${to.name}`, to.address].filter(Boolean).join("\n"), yangoUrl(to));
}

/** Le trajet en voiture entre deux points, calculé sur les routes d'OpenStreetMap. Null si le service ne répond pas. */
export async function fetchRoute(from: LatLng, to: LatLng, signal?: AbortSignal): Promise<Route | null> {
  try {
    const res = await fetch(
      `https://router.project-osrm.org/route/v1/driving/${from.lng},${from.lat};${to.lng},${to.lat}?overview=full&geometries=geojson`,
      { signal },
    );
    if (!res.ok) return null;
    const data = await res.json();
    const route = data?.routes?.[0];
    const points: [number, number][] | undefined = route?.geometry?.coordinates;
    if (data?.code !== "Ok" || !points?.length) return null;
    return {
      coords: points.map(([longitude, latitude]) => ({ latitude, longitude })),
      distance: route.distance,
      duration: route.duration,
    };
  } catch {
    return null;
  }
}

/** « 12 min », « 1 h 05 ». */
export function formatDuration(seconds: number): string {
  const minutes = Math.max(1, Math.round(seconds / 60));
  if (minutes < 60) return `${minutes} min`;
  return `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, "0")}`;
}
