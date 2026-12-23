import type { CuisineType, OsmType, PlaceCategory, PlaceKind, RestoStyle } from "../types";
import { distanceMeters } from "./geo";

/** Un lieu trouvé dans OpenStreetMap (pas encore enregistré dans l'app). */
export interface OsmPlace {
  osm_type: OsmType;
  osm_id: number;
  name: string;
  lat: number;
  lng: number;
  address: string | null;
  /** La cuisine déduite des balises OpenStreetMap, ou null si elles ne disent rien. */
  cuisine: CuisineType | null;
  /** Les formules déduites des balises OpenStreetMap (souvent aucune). */
  styles: RestoStyle[];
  /** Le type du club ou de l'activité déduit des balises OpenStreetMap, ou null. */
  category: PlaceCategory | null;
  /** Distance au point de recherche, en mètres. */
  distance: number;
}

export const OSM_ATTRIBUTION = "Données © les contributeurs OpenStreetMap";

// Les balises OpenStreetMap qui rangent un lieu dans chaque univers.
const OSM_TAGS: Record<PlaceKind, Record<string, string[]>> = {
  resto: { amenity: ["restaurant", "fast_food", "cafe", "food_court"] },
  club: { amenity: ["nightclub", "bar", "pub", "hookah_lounge"] },
  activity: {
    leisure: [
      "park", "sports_centre", "fitness_centre", "water_park", "bowling_alley", "amusement_arcade",
      "escape_game", "miniature_golf", "swimming_pool", "beach_resort", "golf_course", "horse_riding",
      "trampoline_park", "dance", "stadium", "nature_reserve",
    ],
    tourism: ["attraction", "museum", "gallery", "zoo", "theme_park", "aquarium", "viewpoint"],
    amenity: ["cinema", "theatre", "arts_centre"],
  },
};

// Les valeurs de la balise `cuisine` d'OpenStreetMap que l'on sait ranger dans nos types.
const OSM_CUISINES: Record<string, CuisineType> = {
  senegalese: "senegalese",
  ivorian: "ivorian",
  west_african: "west_african", malian: "west_african", guinean: "west_african", ghanaian: "west_african", nigerian: "west_african",
  togolese: "west_african", beninese: "west_african", burkinabe: "west_african", cape_verdean: "west_african",
  cameroonian: "central_african", congolese: "central_african", gabonese: "central_african",
  moroccan: "maghreb", tunisian: "maghreb", algerian: "maghreb", couscous: "maghreb",
  ethiopian: "ethiopian", eritrean: "ethiopian",
  african: "african",
  lebanese: "lebanese", middle_eastern: "lebanese", arab: "lebanese", syrian: "lebanese", turkish: "lebanese", falafel: "lebanese", shawarma: "lebanese",
  french: "french", crepe: "french", bistro: "french",
  italian: "italian", pizza: "italian", pasta: "italian",
  mediterranean: "mediterranean", spanish: "mediterranean", tapas: "mediterranean", greek: "mediterranean", portuguese: "mediterranean",
  chinese: "chinese", dumpling: "chinese",
  japanese: "japanese", sushi: "japanese", ramen: "japanese",
  korean: "korean",
  thai: "thai_viet", vietnamese: "thai_viet", pho: "thai_viet",
  indian: "indian", pakistani: "indian", curry: "indian",
  asian: "asian", noodle: "asian",
  american: "american", diner: "american", tex_mex: "latin",
  mexican: "latin", latin_american: "latin", brazilian: "latin", peruvian: "latin", argentinian: "latin",
  grill: "grill", barbecue: "grill", bbq: "grill", steak_house: "grill", steak: "grill",
  burger: "fast-food", kebab: "fast-food", sandwich: "fast-food",
  fried_chicken: "fast-food", chicken: "fast-food", hot_dog: "fast-food", fast_food: "fast-food",
};

/**
 * `cuisine` peut lister plusieurs valeurs (« senegalese;french ») : la première reconnue l'emporte.
 * Une cuisine renseignée mais inconnue de nos types donne "other" ; sans balise, on ne devine pas.
 */
function cuisineFromOsm(cuisineTag: string | undefined, amenity: string | undefined): CuisineType | null {
  const values = (cuisineTag ?? "").toLowerCase().split(/[;,]/).map((v) => v.trim()).filter(Boolean);
  for (const v of values) {
    if (OSM_CUISINES[v]) return OSM_CUISINES[v];
  }
  if (amenity === "fast_food") return "fast-food";
  return values.length ? "other" : null;
}

// La balise OpenStreetMap (clé:valeur) qui a fait remonter un club ou une activité donne son type.
const OSM_CATEGORIES: Record<string, PlaceCategory> = {
  "amenity:nightclub": "nightclub", "amenity:bar": "bar", "amenity:pub": "pub", "amenity:hookah_lounge": "chicha",
  "leisure:beach_resort": "beach",
  "leisure:sports_centre": "sport", "leisure:fitness_centre": "sport", "leisure:swimming_pool": "sport",
  "leisure:golf_course": "sport", "leisure:horse_riding": "sport", "leisure:stadium": "sport", "leisure:dance": "sport",
  "leisure:park": "nature", "leisure:nature_reserve": "nature", "tourism:zoo": "nature", "tourism:aquarium": "nature", "tourism:viewpoint": "nature",
  "leisure:bowling_alley": "games", "leisure:amusement_arcade": "games", "leisure:escape_game": "games",
  "leisure:miniature_golf": "games", "leisure:trampoline_park": "games", "leisure:water_park": "games", "tourism:theme_park": "games",
  "tourism:museum": "culture", "tourism:gallery": "culture", "tourism:attraction": "culture", "amenity:arts_centre": "culture",
  "amenity:cinema": "show", "amenity:theatre": "show",
};

function categoryFromOsm(kind: PlaceKind, tags: Record<string, string | undefined>): PlaceCategory | null {
  if (kind === "resto") return null;
  for (const key of Object.keys(OSM_TAGS[kind])) {
    const found = tags[key] ? OSM_CATEGORIES[`${key}:${tags[key]}`] : undefined;
    if (found) return found;
  }
  return null;
}

const OSM_STYLES: Record<string, RestoStyle> = {
  seafood: "seafood", fish: "seafood", fish_and_chips: "seafood",
  fine_dining: "gastro",
  buffet: "buffet",
  brunch: "brunch", breakfast: "brunch",
  hookah: "bar_chicha", shisha: "bar_chicha",
};

function stylesFromOsm(cuisineTag: string | undefined): RestoStyle[] {
  const values = (cuisineTag ?? "").toLowerCase().split(/[;,]/).map((v) => v.trim());
  return [...new Set(values.map((v) => OSM_STYLES[v]).filter(Boolean))];
}

// Le serveur principal renvoie parfois une page d'erreur quand il est chargé : on bascule sur un miroir.
const OVERPASS_URLS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
];

const PHOTON_URL = "https://photon.komoot.io/api/";

async function fetchJson(url: string, init: RequestInit, timeoutMs: number, signal?: AbortSignal): Promise<any> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const onAbort = () => controller.abort();
  signal?.addEventListener("abort", onAbort);
  try {
    const res = await fetch(url, { ...init, signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", onAbort);
  }
}

function joinAddress(parts: (string | undefined)[]): string | null {
  const s = parts.filter(Boolean).join(" ").trim();
  return s || null;
}

/** Lieux nommés d'un univers dans un rayon donné autour d'un point, du plus proche au plus loin. */
export async function searchNearby(kind: PlaceKind, lat: number, lng: number, radius = 400, signal?: AbortSignal, limit = 40): Promise<OsmPlace[]> {
  const clauses = Object.entries(OSM_TAGS[kind])
    .map(([key, values]) => `nwr["${key}"~"^(${values.join("|")})$"]["name"](around:${radius},${lat},${lng});`)
    .join("");
  const query = `[out:json][timeout:15];(${clauses});out center ${limit};`;
  let lastError: unknown;
  for (const url of OVERPASS_URLS) {
    try {
      const data = await fetchJson(url, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: `data=${encodeURIComponent(query)}`,
      }, 15000, signal);
      const places: OsmPlace[] = (data.elements ?? [])
        .map((e: any) => {
          const pLat = e.lat ?? e.center?.lat;
          const pLng = e.lon ?? e.center?.lon;
          if (pLat == null || pLng == null || !e.tags?.name) return null;
          return {
            osm_type: e.type as OsmType,
            osm_id: e.id,
            name: e.tags.name,
            lat: pLat,
            lng: pLng,
            address: joinAddress([e.tags["addr:housenumber"], e.tags["addr:street"]]),
            cuisine: kind === "resto" ? cuisineFromOsm(e.tags.cuisine, e.tags.amenity) : null,
            styles: kind === "resto" ? stylesFromOsm(e.tags.cuisine) : [],
            category: categoryFromOsm(kind, e.tags),
            distance: distanceMeters(lat, lng, pLat, pLng),
          };
        })
        .filter(Boolean);
      return places.sort((a, b) => a.distance - b.distance);
    } catch (e) {
      if (signal?.aborted) throw e;
      lastError = e;
    }
  }
  throw lastError;
}

const PHOTON_TYPES: Record<string, OsmType> = { N: "node", W: "way", R: "relation" };

/** Recherche par nom dans une zone d'environ 25 km autour du point. */
export async function searchByName(kind: PlaceKind, q: string, lat: number, lng: number, signal?: AbortSignal): Promise<OsmPlace[]> {
  const d = 0.25;
  const params = new URLSearchParams({
    q,
    lat: String(lat),
    lon: String(lng),
    limit: "15",
    lang: "fr",
    bbox: [lng - d, lat - d, lng + d, lat + d].join(","),
  });
  const data = await fetchJson(`${PHOTON_URL}?${params}${photonTags(kind)}`, {}, 10000, signal);
  return photonPlaces(kind, data, lat, lng);
}

const PHOTON_REVERSE_URL = "https://photon.komoot.io/reverse";

/**
 * Les lieux d'un univers autour d'un point, du plus proche au plus loin, `limit` au plus.
 * Contrairement à `searchNearby`, la réponse est déjà triée par distance : dans un quartier dense, ce sont bien les plus proches qui reviennent.
 */
export async function searchAround(kind: PlaceKind, lat: number, lng: number, radius: number, limit: number, signal?: AbortSignal): Promise<OsmPlace[]> {
  const params = new URLSearchParams({ lat: String(lat), lon: String(lng), radius: String(radius / 1000), limit: String(limit), lang: "fr" });
  const data = await fetchJson(`${PHOTON_REVERSE_URL}?${params}${photonTags(kind)}`, {}, 10000, signal);
  return photonPlaces(kind, data, lat, lng).filter((p) => p.distance <= radius);
}

function photonTags(kind: PlaceKind): string {
  return Object.entries(OSM_TAGS[kind])
    .flatMap(([key, values]) => values.map((v) => `&osm_tag=${key}:${v}`))
    .join("");
}

function photonPlaces(kind: PlaceKind, data: any, lat: number, lng: number): OsmPlace[] {
  return (data.features ?? [])
    .map((f: any) => {
      const p = f.properties ?? {};
      const [pLng, pLat] = f.geometry?.coordinates ?? [];
      const type = PHOTON_TYPES[p.osm_type];
      if (!type || !p.name || pLat == null) return null;
      return {
        osm_type: type,
        osm_id: p.osm_id,
        name: p.name,
        lat: pLat,
        lng: pLng,
        address: joinAddress([p.housenumber, p.street, p.city ? `· ${p.city}` : undefined]),
        // La balise cuisine n'est renvoyée que par certains serveurs (champ `extra`).
        cuisine: kind === "resto" ? cuisineFromOsm(p.extra?.cuisine, p.osm_value) : null,
        styles: kind === "resto" ? stylesFromOsm(p.extra?.cuisine) : [],
        category: categoryFromOsm(kind, p.osm_key ? { [p.osm_key]: p.osm_value } : {}),
        distance: distanceMeters(lat, lng, pLat, pLng),
      };
    })
    .filter(Boolean)
    .sort((a: OsmPlace, b: OsmPlace) => a.distance - b.distance);
}

/** « 120 m », « 1,4 km ». */
export function formatDistance(m: number): string {
  if (m < 1000) return `${Math.max(10, Math.round(m / 10) * 10)} m`;
  return `${(m / 1000).toFixed(1).replace(".", ",")} km`;
}
