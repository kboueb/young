import type { PlaceKind, Restaurant } from "../types";
import { searchAround, searchNearby, type OsmPlace } from "./osm";

/** Rayons balayés, en mètres. Le dernier est la portée maximale du radar. */
export const RADAR_RADII = [600, 1500];
const MAX_RADIUS = RADAR_RADII[RADAR_RADII.length - 1];
/** Solution de secours : en dessous de ce nombre de lieux, le rayon suivant est essayé. */
const ENOUGH = 20;
/** Lieux gardés au plus, les plus proches d'abord : au-delà, la carte et la liste deviennent illisibles. */
const KEEP = 50;

export interface RadarScan {
  /** Rayon réellement couvert par `places`, en mètres. */
  radius: number;
  places: OsmPlace[];
}

/**
 * Les lieux d'OpenStreetMap autour d'un point. Dans une ville dense, les 50 plus proches tiennent dans quelques
 * centaines de mètres : le rayon annoncé est alors celui du plus lointain, pas la portée maximale.
 */
export async function scanAround(kind: PlaceKind, lat: number, lng: number, signal?: AbortSignal): Promise<RadarScan> {
  try {
    // Le service ne renvoie jamais plus de 50 lieux, et ceux sans nom sont écartés à la lecture.
    const places = await searchAround(kind, lat, lng, MAX_RADIUS, KEEP, signal);
    // Une réponse presque pleine veut dire qu'il en reste au-delà : le cercle s'arrête au dernier lieu reçu.
    const full = places.length >= KEEP * 0.8;
    return { radius: full ? Math.min(MAX_RADIUS, Math.max(100, Math.ceil(places[places.length - 1].distance / 100) * 100)) : MAX_RADIUS, places };
  } catch (e) {
    if (signal?.aborted) throw e;
  }
  // Le premier service ne répond pas : on interroge l'autre, qui ne trie pas par distance, d'où les rayons successifs.
  let scan: RadarScan = { radius: RADAR_RADII[0], places: [] };
  for (const radius of RADAR_RADII) {
    scan = { radius, places: (await searchNearby(kind, lat, lng, radius, signal, 250)).slice(0, KEEP) };
    if (scan.places.length >= ENOUGH) break;
  }
  return scan;
}

/** Un lieu d'OpenStreetMap que l'app ne connaît pas encore, sous la forme d'un lieu de l'app : il n'est enregistré qu'à sa première note. */
export function placeFromOsm(kind: PlaceKind, p: OsmPlace): Restaurant {
  return {
    id: `osm:${p.osm_type}:${p.osm_id}`, kind, name: p.name, lat: p.lat, lng: p.lng, address: p.address,
    cuisine_type: p.cuisine, styles: p.styles, category: p.category,
    osm_type: p.osm_type, osm_id: p.osm_id, created_by: null, created_at: "",
  };
}

/** Vrai pour un lieu fabriqué par `placeFromOsm`, pas encore enregistré. */
export function isUnsaved(place: Restaurant): boolean {
  return place.id.startsWith("osm:");
}

/** Le chemin inverse, pour noter un lieu trouvé par le radar. */
export function osmFromPlace(place: Restaurant): OsmPlace | null {
  if (!isUnsaved(place) || place.osm_type == null || place.osm_id == null) return null;
  return {
    osm_type: place.osm_type, osm_id: place.osm_id, name: place.name, lat: place.lat, lng: place.lng, address: place.address,
    cuisine: place.cuisine_type ?? null, styles: place.styles ?? [], category: place.category ?? null, distance: 0,
  };
}
