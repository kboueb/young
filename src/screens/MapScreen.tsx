import React, { useEffect, useMemo, useRef, useState } from "react";
import { Image, Platform, ScrollView, StyleSheet, Text, View } from "react-native";
import MapView, { Marker, Polyline, PROVIDER_DEFAULT, type Region } from "../components/Map";
import Animated, { FadeOut } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { groupByRestaurant, restaurantKeyOf, trendingKeys, useSpotsStore, type RestaurantGroup } from "../stores/useSpotsStore";
import { useAuthStore } from "../stores/useAuthStore";
import { RESTO_STYLES, styleIcon, styleLabels, type PlaceKind, type Restaurant, type RestoStyle, type Spot } from "../types";
import type { IconName } from "../components/ui";
import { cuisineOf, iconOfPlace, KINDS, kindOf, placeIcon, typeLabelOfPlace } from "../lib/kinds";
import { distanceMeters } from "../lib/geo";
import { formatDistance } from "../lib/osm";
import { fetchRoute, formatDuration, googleMapsUrl, openExternal, shareDestination, shareYango, yangoUrl, type Destination, type Route } from "../lib/directions";
import { currentPosition, storedPosition, type LatLng } from "../lib/location";
import { placeFromOsm, RADAR_RADII, scanAround } from "../lib/radar";
import { colors, fonts, formatScore, shadow, text, tiltFor } from "../theme";
import { Avatar, Button, Icon, IconButton, PressableScale, Segmented, StickIn, useWide } from "../components/ui";
import { RoundSticker, ScoreSticker } from "../components/Sticker";
import SpotBottomSheet from "../components/SpotBottomSheet";
import RestaurantSheet from "../components/RestaurantSheet";
import PlaceSheet from "../components/PlaceSheet";
import Wordmark from "../components/Wordmark";
import AddSpotModal from "../components/AddSpotModal";
import RadarSweep from "../components/RadarSweep";
import DirectionsSheet, { type DirectionsChoice } from "../components/DirectionsSheet";
import NearbySheet, { type NearbyItem } from "../components/NearbySheet";
import RestaurantStylesModal from "../components/RestaurantStylesModal";

// Point de départ quand on ne sait encore rien de la personne : l'app est née à Dakar.
const DAKAR = { latitude: 14.7167, longitude: -17.4677, latitudeDelta: 0.08, longitudeDelta: 0.08 };

/** La région de carte qui contient un cercle de `radius` mètres autour d'un point, avec un peu de marge. */
function regionAround(p: LatLng, radius: number): Region {
  const latitudeDelta = (2 * radius / 111320) * 1.3;
  return { latitude: p.lat, longitude: p.lng, latitudeDelta, longitudeDelta: latitudeDelta / Math.cos((p.lat * Math.PI) / 180) };
}
/** Rayon montré à l'ouverture autour de la personne. */
const HOME_RADIUS = 3000;
/** Durée minimale du balayage : assez pour le voir, même quand la réponse arrive tout de suite. */
const RADAR_MIN_MS = 2200;

/** Le radar : en cours (position encore inconnue ou non), ou terminé avec ce qu'il a trouvé. */
type Radar =
  | { phase: "scanning"; center: LatLng | null }
  | { phase: "done"; center: LatLng; radius: number; found: Restaurant[]; partial: boolean };

const FILTERS = [
  { key: "all", label: "Tous" },
  { key: "top", label: "8 et plus" },
  { key: "recent", label: "Récents" },
  { key: "trend", label: "Tendance" },
] as const;
type Filter = (typeof FILTERS)[number]["key"];

// Filtre par formule, propre aux restos. « Fast-food » vient de la cuisine du resto, les autres de ses formules.
type StyleFilter = "fast-food" | RestoStyle;
const STYLE_FILTERS: { key: StyleFilter; label: string; icon: IconName }[] = [
  { key: "fast-food", label: "Fast-food", icon: "hamburger" },
  ...RESTO_STYLES.map((key) => ({ key, label: styleLabels[key], icon: styleIcon[key] })),
];

function matchesStyle(spot: Spot, style: StyleFilter): boolean {
  if (style === "fast-food") return cuisineOf(spot) === "fast-food";
  return !!spot.restaurants?.styles?.includes(style);
}

// Google Maps (Android): a quiet, pale-green base so the stickers carry the colour.
const MAP_STYLE = [
  { elementType: "geometry", stylers: [{ color: "#E9EFE4" }] },
  { elementType: "labels.icon", stylers: [{ visibility: "off" }] },
  { elementType: "labels.text.fill", stylers: [{ color: "#56685D" }] },
  { elementType: "labels.text.stroke", stylers: [{ color: "#F6F9F3" }] },
  { featureType: "poi", stylers: [{ visibility: "off" }] },
  { featureType: "transit", stylers: [{ visibility: "off" }] },
  { featureType: "road", elementType: "geometry", stylers: [{ color: "#FFFFFF" }] },
  { featureType: "road.highway", elementType: "geometry", stylers: [{ color: "#F7F2D6" }] },
  { featureType: "water", elementType: "geometry", stylers: [{ color: "#BCD0F4" }] },
];

// Un lieu sur la carte : l'icône de son univers, et sa note en badge (meilleur plat d'un resto, moyenne des avis sinon).
function RestaurantPin({ group, selected, trending, onPress }: { group: RestaurantGroup; selected: boolean; trending: boolean; onPress: () => void }) {
  const { best, restaurant } = group;
  const count = group.spots.length;
  const kind = kindOf(best);
  const score = group.score;

  // Android snapshots a custom marker into a bitmap: track the view only while it changes.
  const [tracks, setTracks] = useState(true);
  useEffect(() => {
    setTracks(true);
    const t = setTimeout(() => setTracks(false), 600);
    return () => clearTimeout(t);
  }, [selected, score, count, trending]);

  return (
    <Marker
      coordinate={{ latitude: restaurant.lat, longitude: restaurant.lng }}
      anchor={{ x: 0.5, y: 0.5 }}
      zIndex={selected ? 999 : Math.round(score * 10) + (trending ? 100 : 0)}
      tracksViewChanges={tracks}
      onPress={onPress}
      accessibilityLabel={(trending ? "Tendance. " : "") + (kind !== "resto"
        ? `${restaurant.name}, ${formatScore(score)} sur 10, ${KINDS[kind].count(count)}`
        : count > 1
          ? `${restaurant.name}, ${count} plats notés, meilleur : ${best.dish_name} ${formatScore(score)} sur 10`
          : `${restaurant.name}, ${best.dish_name} ${formatScore(score)} sur 10`)}
    >
      <View style={styles.pin}>
        <RoundSticker
          // Un resto porte l'icône de sa cuisine ; un club ou une activité, celle de son type.
          icon={placeIcon(best)}
          fill={selected ? colors.leaf : colors.ink}
          ink={colors.white}
          size={selected ? 52 : 46}
          // Le lieu sélectionné se détache par un bord sombre, sa note pouvant être du même vert que lui.
          edge={selected ? colors.ink : colors.white}
        />
        <ScoreSticker score={score} width={44} tilt={tiltFor(group.key)} style={styles.pinScore} />
        {trending ? (
          <View style={[styles.pinTrend, shadow]}>
            <Icon name="fire" size={14} color={colors.banana} />
          </View>
        ) : null}
        {count > 1 ? (
          <View style={[styles.pinCount, shadow]}>
            <Text allowFontScaling={false} style={styles.pinCountText}>{count > 99 ? "99+" : count}</Text>
          </View>
        ) : null}
      </View>
    </Marker>
  );
}

// Un lieu que personne n'a encore noté : un petit disque clair, sans badge, qui laisse la vedette aux lieux notés.
function PlacePin({ place, selected, onPress }: { place: Restaurant; selected: boolean; onPress: () => void }) {
  const [tracks, setTracks] = useState(true);
  useEffect(() => {
    setTracks(true);
    const t = setTimeout(() => setTracks(false), 600);
    return () => clearTimeout(t);
  }, [selected]);

  return (
    <Marker
      coordinate={{ latitude: place.lat, longitude: place.lng }}
      anchor={{ x: 0.5, y: 0.5 }}
      zIndex={selected ? 999 : 1}
      tracksViewChanges={tracks}
      onPress={onPress}
      accessibilityLabel={`${place.name}, pas encore noté`}
    >
      <View style={styles.placePad}>
        <RoundSticker
          icon={iconOfPlace(place)}
          fill={selected ? colors.leaf : colors.white}
          ink={selected ? colors.white : colors.ink}
          size={selected ? 44 : 34}
          edge={selected ? colors.ink : colors.inkMuted}
        />
      </View>
    </Marker>
  );
}

// ---------- Regroupement des lieux trop proches à l'écran ----------

/** Ce que la carte pose : un lieu noté (avec ses notes) ou un lieu qui attend sa première note. */
interface MapItem {
  key: string;
  lat: number;
  lng: number;
  /** -1 tant que le lieu n'a pas de note : les lieux notés servent d'ancre en premier. */
  score: number;
  group?: RestaurantGroup;
  place?: Restaurant;
}

interface Cluster {
  key: string;
  lat: number;
  lng: number;
  items: MapItem[];
}

/** Distance à l'écran, en points, sous laquelle deux lieux se fondent en un seul marqueur. */
const CLUSTER_RADIUS = 68;
/** Les lieux pas encore notés n'apparaissent qu'à l'échelle d'un quartier : de plus loin, la carte reste celle des bons plans. */
const UNRATED_MAX_DELTA = 0.012;
/** En dessous de cette largeur de carte (en degrés), on ne regroupe plus : chaque lieu reste touchable. */
const CLUSTER_MIN_DELTA = 0.006;

/**
 * Fond les lieux qui se chevaucheraient au zoom courant. Les mieux notés servent d'ancre,
 * et le lieu ouvert (`keepKey`) reste toujours seul pour ne pas disparaître sous sa fiche.
 */
function clusterItems(all: MapItem[], region: Region, size: { width: number; height: number }, keepKey: string | null): Cluster[] {
  // Hors de l'écran (avec une marge), rien n'est posé : la carte reste fluide avec un millier de lieux.
  const padLat = region.latitudeDelta * 0.75;
  const padLng = region.longitudeDelta * 0.75;
  const items = all.filter(i => i.key === keepKey
    || (Math.abs(i.lat - region.latitude) < padLat && Math.abs(i.lng - region.longitude) < padLng));

  const single = (i: MapItem): Cluster => ({ key: i.key, lat: i.lat, lng: i.lng, items: [i] });
  if (!size.width || !size.height || region.longitudeDelta < CLUSTER_MIN_DELTA) return items.map(single);

  const perLng = size.width / region.longitudeDelta;
  const perLat = size.height / region.latitudeDelta;
  const anchors: { x: number; y: number; locked: boolean; items: MapItem[] }[] = [];
  for (const i of [...items].sort((a, b) => b.score - a.score)) {
    const x = i.lng * perLng;
    const y = i.lat * perLat;
    const locked = i.key === keepKey;
    const near = locked ? undefined : anchors.find(a => !a.locked && Math.hypot(a.x - x, a.y - y) < CLUSTER_RADIUS);
    if (near) near.items.push(i); else anchors.push({ x, y, locked, items: [i] });
  }
  return anchors.map(a => a.items.length === 1 ? single(a.items[0]) : {
    key: `cluster:${a.items[0].key}:${a.items.length}`,
    lat: a.items.reduce((sum, i) => sum + i.lat, 0) / a.items.length,
    lng: a.items.reduce((sum, i) => sum + i.lng, 0) / a.items.length,
    items: a.items,
  });
}

// Plusieurs lieux trop proches pour être distingués : un seul marqueur clair avec leur nombre. Le toucher zoome dessus.
function ClusterPin({ cluster, kind, onPress }: { cluster: Cluster; kind: PlaceKind; onPress: () => void }) {
  const count = cluster.items.length;
  const [tracks, setTracks] = useState(true);
  useEffect(() => {
    const t = setTimeout(() => setTracks(false), 600);
    return () => clearTimeout(t);
  }, []);

  return (
    <Marker
      coordinate={{ latitude: cluster.lat, longitude: cluster.lng }}
      anchor={{ x: 0.5, y: 0.5 }}
      zIndex={500}
      tracksViewChanges={tracks}
      onPress={onPress}
      accessibilityLabel={`${count} lieux proches. Toucher pour zoomer.`}
    >
      <View style={styles.clusterPad}>
        <View style={[styles.cluster, shadow]}>
          <Icon name={KINDS[kind].icon} size={18} color={colors.ink} />
          <Text allowFontScaling={false} style={styles.clusterText}>{count > 99 ? "99+" : count}</Text>
        </View>
      </View>
    </Marker>
  );
}

interface Props {
  /** L'univers affiché : la carte reste en place, seuls les autocollants changent. */
  kind: PlaceKind;
  onOpenProfile: () => void;
}

/**
 * Installée sur iPhone, l'app web reçoit sous la barre d'état un voile fondu dessiné par le système :
 * il délave ce qui se trouve juste en dessous. On descend les commandes pour les en sortir.
 * `navigator.standalone` n'existe que sur iOS et ne vaut true que lancé depuis l'écran d'accueil.
 */
const STATUS_FADE = Platform.OS === "web" && typeof navigator !== "undefined" && (navigator as { standalone?: boolean }).standalone === true ? 18 : 0;

export default function MapScreen({ kind, onOpenProfile }: Props) {
  const { spots, places, loading, fetchSpots } = useSpotsStore();
  const { profile } = useAuthStore();
  const info = KINDS[kind];
  const [pickedSpot, setSelectedSpot] = useState<Spot | null>(null);
  // Relu dans le store : la fiche ouverte suit les modifications du lieu (formules).
  const selectedSpot = pickedSpot ? spots.find(s => s.id === pickedSpot.id) ?? pickedSpot : null;
  const [editingId, setEditingId] = useState<string | null>(null);
  const editing = editingId ? spots.find(s => s.restaurants?.id === editingId)?.restaurants ?? places.find(p => p.id === editingId) ?? null : null;
  const editStyles = (restaurant: Restaurant) => setEditingId(restaurant.id);
  const [selectedRestaurantKey, setSelectedRestaurantKey] = useState<string | null>(null);
  const [selectedPlaceId, setSelectedPlaceId] = useState<string | null>(null);
  // Le lieu que l'on s'apprête à noter depuis sa fiche.
  const [ratePlace, setRatePlace] = useState<Restaurant | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [styleFilter, setStyleFilter] = useState<StyleFilter | null>(null);
  const activeStyle = kind === "resto" ? styleFilter : null;
  const insets = useSafeAreaInsets();
  const wide = useWide();
  const [addOpen, setAddOpen] = useState(false);
  const [pendingLatLng, setPendingLatLng] = useState<{ latitude: number; longitude: number } | null>(null);
  const [toast, setToast] = useState<{ key: number; amount: number; leveledUp: boolean } | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mapRef = useRef<MapView>(null);
  const [region, setRegion] = useState<Region>(DAKAR);
  const [mapSize, setMapSize] = useState({ width: 0, height: 0 });
  // Où la carte s'ouvre : la dernière position connue, sinon Dakar. Null le temps de la relire.
  const [start, setStart] = useState<Region | null>(null);
  const [me, setMe] = useState<LatLng | null>(null);
  const [radar, setRadar] = useState<Radar | null>(null);
  const [listOpen, setListOpen] = useState(false);
  // Un message bref à la place de la notice (localisation refusée…).
  const [flash, setFlash] = useState<string | null>(null);
  // Le lieu pour lequel on choisit comment y aller, puis le trajet tracé sur la carte.
  const [goTo, setGoTo] = useState<Destination | null>(null);
  const [trip, setTrip] = useState<{ to: Destination; route: Route } | null>(null);
  const [routing, setRouting] = useState(false);
  const routeRun = useRef(0);
  const flashTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Chaque balayage a son numéro : une réponse arrivée après un arrêt ou un nouveau balayage est ignorée.
  const radarRun = useRef(0);
  const centered = useRef(false);

  useEffect(() => { fetchSpots(); }, []);
  // La carte s'ouvre là où se trouve la personne, où qu'elle soit dans le monde.
  useEffect(() => {
    let alive = true;
    storedPosition().then((p) => {
      if (!alive) return;
      const r = p ? regionAround(p, HOME_RADIUS) : DAKAR;
      setStart(r);
      setRegion(r);
    });
    currentPosition().then((p) => { if (alive && p) setMe(p); });
    return () => { alive = false; };
  }, []);
  // Première position obtenue : la carte s'y rend, sauf si elle y est déjà.
  useEffect(() => {
    if (!me || !start || centered.current) return;
    centered.current = true;
    if (distanceMeters(me.lat, me.lng, start.latitude, start.longitude) < 500) return;
    const t = setTimeout(() => mapRef.current?.animateToRegion(regionAround(me, HOME_RADIUS), 600), 300);
    return () => clearTimeout(t);
  }, [me, start]);
  // Changer d'univers referme la fiche ouverte et arrête le radar : ils appartenaient à l'autre.
  useEffect(() => {
    setSelectedSpot(null); setSelectedRestaurantKey(null); setSelectedPlaceId(null);
    radarRun.current++; setRadar(null); setListOpen(false);
  }, [kind]);
  useEffect(() => () => { radarRun.current++; if (flashTimer.current) clearTimeout(flashTimer.current); }, []);

  const say = (message: string) => {
    if (flashTimer.current) clearTimeout(flashTimer.current);
    setFlash(message);
    flashTimer.current = setTimeout(() => setFlash(null), 4500);
  };

  /** Le choix fait dans « Y aller » : tracer ici, ou passer la main à Yango, Google Maps ou au partage. */
  const chooseDirections = async (choice: DirectionsChoice) => {
    const to = goTo;
    if (!to) return;
    if (choice === "google") { setGoTo(null); void openExternal(googleMapsUrl(to)); return; }
    if (choice === "yango") { setGoTo(null); void openExternal(yangoUrl(to, me)); return; }
    if (choice === "share" || choice === "share-yango") {
      const yango = choice === "share-yango";
      const result = await (yango ? shareYango(to) : shareDestination(to));
      if (result === "dismissed") return;
      setGoTo(null);
      if (result === "copied") say(yango ? "Lien Yango copié. Colle-le où tu veux." : "Adresse copiée. Colle-la où tu veux.");
      if (result === "failed") say("Le partage n'a pas marché. Réessaie.");
      return;
    }
    void startRoute(to);
  };
  /** Trace le trajet vers le lieu sur la carte. S'il ne peut pas être tracé, propose les autres façons d'y aller. */
  const startRoute = async (to: Destination) => {
    closeAll();
    const run = ++routeRun.current;
    setTrip(null);
    setRouting(true);
    const from = (await currentPosition()) ?? me;
    if (run !== routeRun.current) return;
    if (!from) {
      setRouting(false);
      say("Position introuvable. Autorise la localisation pour tracer le trajet.");
      setGoTo(to);
      return;
    }
    setMe(from);
    const route = await fetchRoute(from, to);
    if (run !== routeRun.current) return;
    setRouting(false);
    if (!route) { say("Trajet introuvable pour l'instant. Essaie Google Maps."); setGoTo(to); return; }
    setTrip({ to, route });
    // La carte cadre tout le trajet, avec de la marge pour le bandeau du bas et les commandes du haut.
    const lats = route.coords.map(c => c.latitude), lngs = route.coords.map(c => c.longitude);
    const south = Math.min(...lats), north = Math.max(...lats), west = Math.min(...lngs), east = Math.max(...lngs);
    mapRef.current?.animateToRegion({
      latitude: (south + north) / 2, longitude: (west + east) / 2,
      latitudeDelta: Math.max((north - south) * 1.9, 0.004), longitudeDelta: Math.max((east - west) * 1.5, 0.004),
    }, 500);
  };
  const stopTrip = () => { routeRun.current++; setRouting(false); setTrip(null); };

  const stopRadar = () => { radarRun.current++; setRadar(null); setListOpen(false); };

  // « Autour de moi » : se localiser, balayer les alentours, puis montrer tout ce qui s'y trouve, noté ou non.
  const runRadar = async () => {
    const run = ++radarRun.current;
    setSelectedSpot(null); setSelectedRestaurantKey(null); setSelectedPlaceId(null); setListOpen(false);
    // Les lieux sans note n'existent que sous « Tous » : le radar y revient.
    setFilter("all"); setStyleFilter(null);
    setRadar({ phase: "scanning", center: null });
    const pos = await currentPosition();
    if (run !== radarRun.current) return;
    if (!pos) {
      setRadar(null);
      say("Position introuvable. Autorise la localisation pour chercher autour de toi.");
      return;
    }
    setMe(pos);
    setRadar({ phase: "scanning", center: pos });
    mapRef.current?.animateToRegion(regionAround(pos, RADAR_RADII[RADAR_RADII.length - 1]), 500);
    const [scan] = await Promise.all([
      scanAround(kind, pos.lat, pos.lng).catch(() => null),
      new Promise((resolve) => setTimeout(resolve, RADAR_MIN_MS)),
    ]);
    if (run !== radarRun.current) return;
    const radius = scan?.radius ?? RADAR_RADII[RADAR_RADII.length - 1];
    setRadar({ phase: "done", center: pos, radius, found: (scan?.places ?? []).map((p) => placeFromOsm(kind, p)), partial: !scan });
    mapRef.current?.animateToRegion(regionAround(pos, radius), 500);
    setListOpen(true);
  };
  useEffect(() => () => { if (toastTimer.current) clearTimeout(toastTimer.current); }, []);

  const showXPToast = (amount: number, leveledUp: boolean) => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast({ key: Date.now(), amount, leveledUp });
    toastTimer.current = setTimeout(() => setToast(null), 2800);
  };

  const inKind = spots.filter(s => kindOf(s) === kind);
  const trending = useMemo(() => trendingKeys(inKind), [spots, kind]);
  const filtered = inKind.filter(s => {
    if (activeStyle && !matchesStyle(s, activeStyle)) return false;
    if (filter === "top") return s.score >= 8;
    if (filter === "trend") return trending.has(restaurantKeyOf(s));
    if (filter === "recent") return Date.now() - new Date(s.created_at).getTime() < 7 * 86400000;
    return true;
  });
  const groups = groupByRestaurant(filtered);
  const openGroup = selectedRestaurantKey ? groups.find(g => g.key === selectedRestaurantKey) : undefined;
  const radarDone = radar?.phase === "done" ? radar : null;
  // Les lieux sans note ne passent ni « 8 et plus » ni « Récents » : ils n'apparaissent que sous « Tous », de près ou dans le cercle du radar.
  const zoomedIn = region.longitudeDelta < UNRATED_MAX_DELTA;
  const showUnrated = filter === "all" && (zoomedIn || !!radarDone);
  const unrated = useMemo(() => {
    if (!showUnrated) return [];
    const rated = new Set(spots.map(s => s.restaurant_id).filter(Boolean));
    const ofKind = places.filter(p => (p.kind ?? "resto") === kind);
    const known = ofKind.filter(p => !rated.has(p.id) && (!activeStyle
      || (activeStyle === "fast-food" ? p.cuisine_type === "fast-food" : !!p.styles?.includes(activeStyle))));
    if (!radarDone) return known;
    const { center, radius, found } = radarDone;
    const inCircle = (p: Restaurant) => distanceMeters(center.lat, center.lng, p.lat, p.lng) <= radius;
    // Ce que le radar a trouvé et que l'app ne connaît pas encore : ni par son identifiant, ni sous le même nom au même endroit.
    const savedOsm = new Set(ofKind.filter(p => p.osm_id != null).map(p => `${p.osm_type}:${p.osm_id}`));
    const fresh = activeStyle ? [] : found.filter(f => !savedOsm.has(`${f.osm_type}:${f.osm_id}`)
      && !ofKind.some(p => p.name.trim().toLowerCase() === f.name.trim().toLowerCase() && distanceMeters(p.lat, p.lng, f.lat, f.lng) < 60));
    return [...known.filter(p => zoomedIn || inCircle(p)), ...fresh];
  }, [spots, places, kind, showUnrated, activeStyle, radarDone, zoomedIn]);
  // La liste du radar : notés et non notés du cercle, du plus proche au plus loin.
  const nearby = useMemo<NearbyItem[]>(() => {
    if (!radarDone) return [];
    const { center, radius } = radarDone;
    const from = (lat: number, lng: number) => distanceMeters(center.lat, center.lng, lat, lng);
    const join = (...parts: (string | null | undefined)[]) => parts.filter(Boolean).join(" · ");
    return [
      ...groups.map((g): NearbyItem => ({
        key: g.key, name: g.restaurant.name, icon: placeIcon(g.best),
        detail: join(g.best.restaurants ? typeLabelOfPlace(g.best.restaurants) : null, g.restaurant.address),
        distance: from(g.restaurant.lat, g.restaurant.lng), score: g.score, count: g.spots.length,
      })),
      ...unrated.map((p): NearbyItem => ({
        key: p.id, name: p.name, icon: iconOfPlace(p), detail: join(typeLabelOfPlace(p), p.address),
        distance: from(p.lat, p.lng), score: null, count: 0,
      })),
    ].filter(i => i.distance <= radius).sort((a, b) => a.distance - b.distance);
  }, [spots, unrated, kind, filter, activeStyle, radarDone]);
  const selectedPlace = selectedPlaceId ? unrated.find(p => p.id === selectedPlaceId) ?? null : null;
  const activeKey = selectedSpot ? restaurantKeyOf(selectedSpot) : selectedRestaurantKey ?? selectedPlace?.id ?? null;
  const showList = listOpen && !!radarDone && !selectedSpot && !openGroup && !selectedPlace;
  const sheetOpen = !!goTo || !!selectedSpot || !!openGroup || !!selectedPlace || showList;
  const clusters = useMemo(() => clusterItems([
    ...groups.map((g): MapItem => ({ key: g.key, lat: g.restaurant.lat, lng: g.restaurant.lng, score: g.score, group: g })),
    ...unrated.map((p): MapItem => ({ key: p.id, lat: p.lat, lng: p.lng, score: -1, place: p })),
  ], region, mapSize, activeKey), [spots, unrated, kind, filter, activeStyle, region, mapSize, activeKey]);

  // Zoome pour séparer les lieux d'un regroupement, avec de la marge autour.
  const openCluster = (cluster: Cluster) => {
    const lats = cluster.items.map(i => i.lat);
    const lngs = cluster.items.map(i => i.lng);
    const span = Math.max(Math.max(...lats) - Math.min(...lats), Math.max(...lngs) - Math.min(...lngs));
    const delta = Math.max(span * 2.4, CLUSTER_MIN_DELTA * 0.8);
    mapRef.current?.animateToRegion({
      latitude: (Math.max(...lats) + Math.min(...lats)) / 2,
      longitude: (Math.max(...lngs) + Math.min(...lngs)) / 2,
      latitudeDelta: delta,
      longitudeDelta: delta,
    }, 350);
  };

  const closeAll = () => { setGoTo(null); setSelectedSpot(null); setSelectedRestaurantKey(null); setSelectedPlaceId(null); setListOpen(false); };

  // Depuis la liste du radar : la carte se rend sur le lieu et ouvre sa fiche.
  const openNearby = (item: NearbyItem) => {
    setListOpen(false);
    const group = groups.find(g => g.key === item.key);
    const place = group ? null : unrated.find(p => p.id === item.key);
    const at = group ? group.restaurant : place;
    if (!at) return;
    if (group) openRestaurant(group); else { setSelectedSpot(null); setSelectedRestaurantKey(null); setSelectedPlaceId(item.key); }
    mapRef.current?.animateToRegion({ latitude: at.lat, longitude: at.lng, latitudeDelta: CLUSTER_MIN_DELTA, longitudeDelta: CLUSTER_MIN_DELTA }, 400);
  };

  const openRestaurant = (group: RestaurantGroup) => {
    setSelectedPlaceId(null);
    if (group.spots.length === 1) {
      setSelectedRestaurantKey(null);
      setSelectedSpot(group.best);
    } else {
      setSelectedSpot(null);
      setSelectedRestaurantKey(group.key);
    }
  };

  const hasPlaces = places.some(p => (p.kind ?? "resto") === kind);
  const scanning = radar?.phase === "scanning";
  // Sous 390 points de large, deux boutons à libellé ne tiennent pas côte à côte : le radar garde son icône seule.
  const compact = mapSize.width > 0 && mapSize.width < 390;
  const notice = flash ? flash : routing ? "Calcul du trajet…" : scanning ? (radar.center ? "Recherche des lieux autour de toi…" : "Localisation…") : loading && inKind.length === 0
    ? info.map.loading
    : filtered.length === 0 && !showUnrated
      // Rien de noté, mais des lieux attendent leur première note : on dit comment les faire apparaître.
      ? (filter === "all" && !activeStyle ? (hasPlaces ? "Zoome sur un quartier pour voir les lieux à noter." : info.map.empty) : info.map.emptyFilter)
      : null;

  return (
    <View style={styles.container} onLayout={(e) => setMapSize({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })}>
      {start ? <MapView
        ref={mapRef}
        onRegionChangeComplete={setRegion}
        style={StyleSheet.absoluteFill}
        provider={PROVIDER_DEFAULT}
        initialRegion={start}
        userInterfaceStyle="light"
        mapType={Platform.OS === "ios" ? "mutedStandard" : "standard"}
        customMapStyle={MAP_STYLE}
        showsPointsOfInterests={false}
        showsCompass={false}
        toolbarEnabled={false}
        showsUserLocation
        onPress={(e) => {
          if (e.nativeEvent.action === "marker-press") return;
          if (sheetOpen) closeAll();
        }}
        onLongPress={(e) => {
          setPendingLatLng(e.nativeEvent.coordinate);
          setAddOpen(true);
        }}
      >
        {clusters.map(cluster => {
          if (cluster.items.length > 1) {
            return <ClusterPin key={cluster.key} cluster={cluster} kind={kind} onPress={() => openCluster(cluster)} />;
          }
          const { group, place } = cluster.items[0];
          if (!group) {
            if (!place) return null;
            return (
              <PlacePin
                key={place.id}
                place={place}
                selected={activeKey === place.id}
                onPress={() => { setSelectedSpot(null); setSelectedRestaurantKey(null); setSelectedPlaceId(place.id); }}
              />
            );
          }
          return (
            <RestaurantPin
              key={group.key}
              group={group}
              selected={activeKey === group.key}
              trending={trending.has(group.key)}
              onPress={() => openRestaurant(group)}
            />
          );
        })}
        {trip ? <Polyline coordinates={trip.route.coords} strokeColor={colors.leaf} strokeWidth={5} lineCap="round" lineJoin="round" /> : null}
        {trip ? (
          <Marker coordinate={{ latitude: trip.to.lat, longitude: trip.to.lng }} anchor={{ x: 0.5, y: 0.5 }} zIndex={3} accessibilityLabel={`Arrivée : ${trip.to.name}`}>
            <View style={styles.arrival}>
              <Icon name="flag-variant" size={16} color={colors.white} />
            </View>
          </Marker>
        ) : null}
        {/* La carte du web ne sait pas montrer la position : on la pose nous-mêmes. */}
        {Platform.OS === "web" && me ? (
          <Marker coordinate={{ latitude: me.lat, longitude: me.lng }} anchor={{ x: 0.5, y: 0.5 }} zIndex={2} accessibilityLabel="Ta position">
            <View style={styles.meDot} />
          </Marker>
        ) : null}
      </MapView> : null}

      {scanning ? (
        <View style={styles.radar} pointerEvents="none">
          <RadarSweep size={Math.max(160, Math.min(mapSize.width, mapSize.height) * 0.82)} />
        </View>
      ) : null}

      <View style={[styles.top, wide && styles.topWide, { paddingTop: insets.top + STATUS_FADE + (wide ? 16 : 8) }]} pointerEvents="box-none">
        <View style={styles.topRow} pointerEvents="box-none">
          <Wordmark size={34} />
          {profile ? (
            <PressableScale
              onPress={onOpenProfile}
              accessibilityLabel={`Mon profil et le classement, ${profile.xp} points d'expérience`}
              style={styles.me}
            >
              <View style={[styles.xpChip, shadow]}>
                <Icon name="lightning-bolt" size={16} color={colors.bananaInk} />
                <Text style={styles.xpChipText}>{profile.xp} XP</Text>
              </View>
              <View style={[styles.meAvatar, shadow]}>
                <Avatar name={profile.username} size={40} />
              </View>
            </PressableScale>
          ) : null}
        </View>
        <Segmented options={FILTERS} value={filter} onChange={setFilter} floating />
        {kind === "resto" ? (
          <ScrollView
            // À la souris, une rangée qui défile ne se devine pas : sur grand écran, les filtres passent à la ligne.
            horizontal={!wide}
            scrollEnabled={!wide}
            showsHorizontalScrollIndicator={false}
            style={styles.styleScroll}
            contentContainerStyle={[styles.styleRow, wide && styles.styleRowWide]}
            accessibilityLabel="Filtrer par formule"
          >
            {/* « Tout » enlève le filtre de formule : il est actif tant qu'aucune formule n'est choisie. */}
            <PressableScale
              onPress={() => setStyleFilter(null)}
              accessibilityLabel={activeStyle ? "Tout : enlever le filtre de formule" : "Tout, toutes les formules affichées"}
              selected={!activeStyle}
              style={[styles.styleChip, shadow, !activeStyle && styles.styleChipActive]}
            >
              <Icon name="silverware-fork-knife" size={18} color={!activeStyle ? colors.white : colors.ink} />
              <Text style={[styles.styleLabel, !activeStyle && { color: colors.white }]}>Tout</Text>
            </PressableScale>
            {STYLE_FILTERS.map((f) => {
              const active = activeStyle === f.key;
              return (
                <PressableScale
                  key={f.key}
                  onPress={() => setStyleFilter(active ? null : f.key)}
                  accessibilityLabel={active ? `${f.label}, filtre actif. Toucher pour l'enlever.` : `Filtrer : ${f.label}`}
                  selected={active}
                  style={[styles.styleChip, shadow, active && styles.styleChipActive]}
                >
                  <Icon name={f.icon} size={18} color={active ? colors.white : colors.ink} />
                  <Text style={[styles.styleLabel, active && { color: colors.white }]}>{f.label}</Text>
                </PressableScale>
              );
            })}
          </ScrollView>
        ) : null}
        {notice ? (
          <View style={[styles.notice, shadow]}>
            <Text style={styles.noticeText}>{notice}</Text>
          </View>
        ) : null}
      </View>

      {!sheetOpen && trip ? (
        <View style={styles.cta} pointerEvents="box-none">
          <View style={[styles.trip, shadow]} accessible accessibilityLabel={`Trajet vers ${trip.to.name} : ${formatDuration(trip.route.duration)} en voiture, ${formatDistance(trip.route.distance)}`}>
            <View style={styles.tripIcon}>
              <Icon name="car" size={20} color={colors.white} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.tripTime}>{formatDuration(trip.route.duration)} · {formatDistance(trip.route.distance)}</Text>
              <Text style={text.small} numberOfLines={1}>vers {trip.to.name}</Text>
            </View>
            <IconButton name="dots-horizontal" label="Yango, Google Maps ou partager" onPress={() => setGoTo(trip.to)} />
            <IconButton name="close" label="Effacer le trajet" onPress={stopTrip} />
          </View>
        </View>
      ) : null}

      {!sheetOpen && !trip && (
        <View style={styles.cta} pointerEvents="box-none">
          {compact ? (
            <PressableScale
              onPress={radarDone ? () => setListOpen(true) : runRadar}
              disabled={scanning}
              accessibilityRole="button"
              accessibilityLabel={radarDone ? `Voir les ${nearby.length} lieux autour de moi` : "Chercher autour de moi"}
              style={[styles.radarRound, shadow, radarDone && styles.radarOn]}
            >
              <Icon name="radar" size={24} color={radarDone ? colors.white : colors.ink} />
            </PressableScale>
          ) : (
            <Button
              label={radarDone ? `Liste (${nearby.length})` : "Autour de moi"}
              icon="radar"
              variant="secondary"
              loading={scanning}
              onPress={radarDone ? () => setListOpen(true) : runRadar}
              style={shadow}
            />
          )}
          <Button
            label={info.cta}
            icon="plus"
            onPress={() => { setPendingLatLng(null); setAddOpen(true); }}
            style={shadow}
          />
        </View>
      )}

      {goTo ? (
        <DirectionsSheet to={goTo} shown={trip?.to === goTo} onChoose={chooseDirections} onClose={() => setGoTo(null)} />
      ) : selectedSpot ? (
        <SpotBottomSheet
          key={selectedSpot.id}
          spot={selectedSpot}
          onClose={closeAll}
          onBack={openGroup ? () => setSelectedSpot(null) : undefined}
          onEditStyles={editStyles}
          onDirections={startRoute}
          trending={trending.has(restaurantKeyOf(selectedSpot))}
        />
      ) : openGroup ? (
        <RestaurantSheet group={openGroup} onSelectSpot={setSelectedSpot} onEditStyles={editStyles} onDirections={startRoute} trending={trending.has(openGroup.key)} onClose={closeAll} />
      ) : selectedPlace ? (
        <PlaceSheet
          key={selectedPlace.id}
          place={selectedPlace}
          onDirections={startRoute}
          onRate={(place) => { setSelectedPlaceId(null); setRatePlace(place); setPendingLatLng(null); setAddOpen(true); }}
          onClose={closeAll}
        />
      ) : showList && radarDone ? (
        <NearbySheet
          kind={kind}
          items={nearby}
          radius={radarDone.radius}
          partial={radarDone.partial}
          onSelect={openNearby}
          onClose={() => setListOpen(false)}
          onDone={stopRadar}
        />
      ) : null}

      <AddSpotModal
        kind={kind}
        visible={addOpen}
        onClose={() => { setAddOpen(false); setRatePlace(null); }}
        initialCoord={pendingLatLng}
        initialPlace={ratePlace}
        onXPGain={showXPToast}
      />

      <RestaurantStylesModal restaurant={editing} onClose={() => setEditingId(null)} />

      {toast && (
        <Animated.View
          key={toast.key}
          exiting={FadeOut.duration(180)}
          style={[styles.toastWrap, { top: insets.top + STATUS_FADE + (kind === "resto" ? 184 : 124) }]}
          pointerEvents="none"
          accessibilityLiveRegion="polite"
        >
          <StickIn>
            <View style={[styles.toast, shadow]}>
              <View style={styles.toastInner}>
                <Text style={styles.toastAmount}>+{toast.amount} XP</Text>
                {toast.leveledUp ? <Text style={styles.toastLevel}>Niveau supérieur</Text> : null}
              </View>
            </View>
          </StickIn>
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.ground },
  // De la place autour pour que le badge, son inclinaison et les ombres ne soient pas coupés par le bitmap du marqueur.
  pin: { paddingTop: 6, paddingLeft: 6, paddingRight: 26, paddingBottom: 18 },
  // Le badge de note mord sur le bas droit de l'icône, comme une étiquette collée dessus.
  pinScore: { position: "absolute", right: 2, bottom: 2 },
  pinTrend: { position: "absolute", top: 0, left: 0, width: 24, height: 24, borderRadius: 12, backgroundColor: colors.ink, borderWidth: 2, borderColor: colors.white, alignItems: "center", justifyContent: "center" },
  // Le compteur de notes, en haut à droite de l'icône : blanc pour se détacher de la pastille sombre.
  pinCount: { position: "absolute", top: 0, left: 38, minWidth: 22, height: 22, paddingHorizontal: 5, borderRadius: 11, backgroundColor: colors.white, alignItems: "center", justifyContent: "center" },
  pinCountText: { fontFamily: fonts.displayBold, fontSize: 14, lineHeight: 16, color: colors.ink, fontVariant: ["tabular-nums"] },
  // La rangée déborde jusqu'aux bords de l'écran pour défiler sous le pouce ; le padding vertical laisse vivre les ombres.
  styleScroll: { marginHorizontal: -16, marginVertical: -6, flexGrow: 0 },
  styleRow: { paddingHorizontal: 16, paddingVertical: 6, gap: 8 },
  styleRowWide: { flexDirection: "row", flexWrap: "wrap" },
  styleChip: { flexDirection: "row", alignItems: "center", gap: 6, minHeight: 44, paddingHorizontal: 14, borderRadius: 22, backgroundColor: colors.surface },
  styleChipActive: { backgroundColor: colors.ink },
  styleLabel: { fontFamily: fonts.bodyBold, fontSize: 15, color: colors.ink },
  clusterPad: { padding: 8 },
  placePad: { padding: 6 },
  cluster: { flexDirection: "row", alignItems: "center", gap: 5, height: 44, minWidth: 64, paddingHorizontal: 12, borderRadius: 22, backgroundColor: colors.white, borderWidth: 2, borderColor: colors.ink, justifyContent: "center" },
  clusterText: { fontFamily: fonts.display, fontSize: 22, lineHeight: 24, color: colors.ink, fontVariant: ["tabular-nums"] },
  top: { position: "absolute", top: 0, left: 0, right: 0, paddingHorizontal: 16, gap: 12 },
  // Écran large : les commandes tiennent dans une colonne à gauche au lieu de s'étirer sur toute la carte.
  topWide: { right: undefined, width: 452 },
  topRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  me: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 44 },
  meAvatar: { borderRadius: 22, borderWidth: 2, borderColor: colors.white },
  xpChip: { flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: colors.banana, borderRadius: 18, paddingHorizontal: 12, minHeight: 36, borderWidth: 2, borderColor: colors.white },
  xpChipText: { fontFamily: fonts.displayBold, fontSize: 18, color: colors.bananaInk, fontVariant: ["tabular-nums"] },
  notice: { alignSelf: "center", backgroundColor: colors.surface, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 10 },
  noticeText: { ...text.small, color: colors.ink },
  cta: { position: "absolute", left: 0, right: 0, bottom: 20, flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 10, paddingHorizontal: 16 },
  trip: { flex: 1, maxWidth: 460, flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: colors.surface, borderRadius: 24, paddingVertical: 10, paddingLeft: 12, paddingRight: 8 },
  tripIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.leaf, alignItems: "center", justifyContent: "center" },
  tripTime: { fontFamily: fonts.display, fontSize: 24, lineHeight: 26, color: colors.ink, fontVariant: ["tabular-nums"] },
  arrival: { width: 30, height: 30, borderRadius: 15, backgroundColor: colors.ink, borderWidth: 2, borderColor: colors.white, alignItems: "center", justifyContent: "center" },
  radar: { ...StyleSheet.absoluteFill, alignItems: "center", justifyContent: "center" },
  radarRound: { width: 52, height: 52, borderRadius: 26, backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.ink, alignItems: "center", justifyContent: "center" },
  radarOn: { backgroundColor: colors.ink },
  meDot: { width: 18, height: 18, borderRadius: 9, backgroundColor: colors.leaf, borderWidth: 3, borderColor: colors.white, boxShadow: "0 0 0 6px rgba(18,130,71,0.18)" },
  toastWrap: { position: "absolute", left: 0, right: 0, alignItems: "center" },
  toast: { backgroundColor: colors.white, borderRadius: 40, padding: 4, transform: [{ rotate: "-3deg" }] },
  toastInner: { backgroundColor: colors.banana, borderRadius: 36, paddingHorizontal: 28, paddingVertical: 10, alignItems: "center" },
  toastAmount: { fontFamily: fonts.display, fontSize: 34, lineHeight: 36, color: colors.bananaInk },
  toastLevel: { fontFamily: fonts.bodyBold, fontSize: 14, color: colors.bananaInk },
});
